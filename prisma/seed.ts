import bcrypt from 'bcryptjs';
import { getDb } from '../src/lib/db';

async function main() {
  const prisma = await getDb();

  const adminEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL || 'admin@careermatch.ai').toLowerCase();
  const adminPasswordHash = await bcrypt.hash('Admin@CareerMatch2026!', 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: 'ADMIN' },
    create: {
      email: adminEmail,
      name: 'Platform Administrator',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      emailVerifiedAt: new Date(),
      aiConsentAcceptedAt: new Date(),
      profile: {
        create: {
          headline: 'CareerMatch AI System Administrator',
          preferredCurrency: 'USD',
        },
      },
      subscription: {
        create: {
          planCode: 'PREMIUM_ANNUAL',
          tier: 'PREMIUM',
          status: 'ACTIVE',
          provider: 'SYSTEM',
        },
      },
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: 'ai_config' },
    update: {},
    create: {
      key: 'ai_config',
      description: 'Active LLM provider, model, and anti-hallucination prompt governance',
      valueJson: JSON.stringify({
        provider: process.env.AI_PROVIDER || 'openai',
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        temperature: 0.15,
        strictEvidenceValidation: true,
        promptVersion: 'v1.0-grounded',
      }),
    },
  });

  const templateCount = await prisma.resumeTemplate.count();
  console.log(`Seed complete. Admin=${admin.email} | Templates=${templateCount}`);
}

main().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
