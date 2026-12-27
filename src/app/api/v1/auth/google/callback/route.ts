import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { createUserSession } from '@/lib/auth';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  const cookieStore = await cookies();
  const expectedState = cookieStore.get('cm_oauth_state')?.value;
  cookieStore.delete('cm_oauth_state');

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL('/login?error=Invalid+Google+OAuth+state', appUrl));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI || `${appUrl}/api/v1/auth/google/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/login?error=Missing+Google+OAuth+credentials', appUrl));
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL('/login?error=Google+token+exchange+failed', appUrl));
    }

    const tokenJson = (await tokenRes.json()) as { access_token: string };
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileRes.ok) {
      return NextResponse.redirect(new URL('/login?error=Failed+to+load+Google+profile', appUrl));
    }

    const gUser = (await profileRes.json()) as {
      id: string;
      email: string;
      name?: string;
      verified_email?: boolean;
    };

    const email = gUser.email.toLowerCase();
    const prisma = await getDb();

    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId: gUser.id }, { email }],
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name: gUser.name || email.split('@')[0],
          googleId: gUser.id,
          emailVerifiedAt: gUser.verified_email ? new Date() : null,
          aiConsentAcceptedAt: new Date(),
          profile: { create: {} },
          subscription: {
            create: { planCode: 'FREE', tier: 'FREE', status: 'ACTIVE', provider: 'SYSTEM' },
          },
        },
      });
    } else if (!user.googleId) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: gUser.id,
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        },
      });
    }

    await createUserSession(user.id, {
      userAgent: req.headers.get('user-agent') || undefined,
    });

    return NextResponse.redirect(new URL('/dashboard', appUrl));
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return NextResponse.redirect(new URL('/login?error=Google+sign-in+error', appUrl));
  }
}
