import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json({
    ok: true,
    freePlatform: true,
    message: 'CareerMatch AI is 100% free — no payment or checkout is required.',
  });
}
