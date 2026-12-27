import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json({
    received: true,
    message: 'Payment webhooks disabled — platform operates as 100% free.',
  });
}
