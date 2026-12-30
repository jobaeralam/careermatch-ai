import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { PLAN_DEFINITIONS, type PlanCode } from '@/lib/plans';
import { getPrivateStorageRoot } from '@/services/storage-service';

async function requireAdmin() {
  const auth = await getCurrentAuth();
  if (!auth || auth.user.role !== 'ADMIN') return null;
  return auth;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden — Admin role required' }, { status: 403 });
  }

  const prisma = await getDb();

  // Privacy-safe admin queries: NEVER query Resume.rawText, parsedDataJson, or personal resume contents!
  const [
    totalUsers,
    totalResumesCount,
    totalAnalysesCount,
    storageAgg,
    aiAgg,
    recentAiRequests,
    errorAiRequests,
    users,
    templates,
    settings,
    subscriptions,
    auditLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.resume.count(),
    prisma.resumeAnalysis.count(),
    prisma.documentFile.aggregate({
      _sum: { sizeBytes: true },
      _count: { _all: true },
    }),
    prisma.aIRequest.aggregate({
      _sum: {
        promptTokens: true,
        completionTokens: true,
        estimatedCostUsd: true,
      },
      _avg: { latencyMs: true },
      _count: { _all: true },
    }),
    prisma.aIRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: {
        id: true,
        serviceName: true,
        provider: true,
        model: true,
        promptTokens: true,
        completionTokens: true,
        estimatedCostUsd: true,
        latencyMs: true,
        status: true,
        errorMessage: true,
        createdAt: true,
      },
    }),
    prisma.aIRequest.findMany({
      where: { status: 'ERROR' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        serviceName: true,
        provider: true,
        model: true,
        errorMessage: true,
        createdAt: true,
      },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isSuspended: true,
        createdAt: true,
        subscription: {
          select: {
            planCode: true,
            tier: true,
            status: true,
            provider: true,
            currency: true,
            amountPaid: true,
          },
        },
        _count: {
          select: { resumes: true, analyses: true },
        },
      },
    }),
    prisma.resumeTemplate.findMany({
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.systemSetting.findMany(),
    prisma.subscription.findMany({
      where: { amountPaid: { gt: 0 } },
      orderBy: { updatedAt: 'desc' },
      take: 20,
      select: {
        id: true,
        planCode: true,
        provider: true,
        currency: true,
        amountPaid: true,
        updatedAt: true,
        user: { select: { email: true } },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ]);

  await prisma.auditLog.create({
    data: {
      actorId: admin.user.id,
      action: 'ADMIN_DASHBOARD_VIEWED',
      targetType: 'AdminConsole',
    },
  });

  return NextResponse.json({
    kpis: {
      totalUsers,
      totalResumesCount,
      totalAnalysesCount,
      totalFilesStored: storageAgg._count._all,
      totalStorageBytes: storageAgg._sum.sizeBytes ?? 0,
      totalAiCalls: aiAgg._count._all,
      totalTokens: (aiAgg._sum.promptTokens ?? 0) + (aiAgg._sum.completionTokens ?? 0),
      totalEstimatedAiCostUsd: aiAgg._sum.estimatedCostUsd ?? 0,
      avgAiLatencyMs: Math.round(aiAgg._avg.latencyMs ?? 0),
    },
    currentAdminId: admin.user.id,
    users,
    templates,
    settings,
    recentAiRequests,
    errorAiRequests,
    payments: subscriptions,
    auditLogs,
  });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden — Admin role required' }, { status: 403 });
  }

  const body = await req.json();
  const prisma = await getDb();

  if (body.action === 'UPDATE_USER') {
    const targetUserId = String(body.userId);
    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        ...(body.role === 'ADMIN' || body.role === 'USER' ? { role: body.role } : {}),
        ...(typeof body.isSuspended === 'boolean' ? { isSuspended: body.isSuspended } : {}),
      },
    });

    if (body.planCode && body.planCode in PLAN_DEFINITIONS) {
      const plan = PLAN_DEFINITIONS[body.planCode as PlanCode];
      await prisma.subscription.upsert({
        where: { userId: targetUserId },
        update: { planCode: plan.code, tier: plan.tier, status: 'ACTIVE' },
        create: {
          userId: targetUserId,
          planCode: plan.code,
          tier: plan.tier,
          status: 'ACTIVE',
          provider: 'SYSTEM',
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        actorId: admin.user.id,
        action: 'ADMIN_UPDATED_USER',
        targetType: 'User',
        targetId: updated.id,
        metadata: JSON.stringify({
          role: body.role,
          isSuspended: body.isSuspended,
          planCode: body.planCode,
        }),
      },
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === 'UPDATE_TEMPLATE') {
    await prisma.resumeTemplate.update({
      where: { id: String(body.templateId) },
      data: {
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
        ...(body.minTier ? { minTier: String(body.minTier) } : {}),
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.user.id,
        action: 'ADMIN_UPDATED_TEMPLATE',
        targetType: 'ResumeTemplate',
        targetId: String(body.templateId),
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'UPDATE_SETTING') {
    const key = String(body.key || '');
    const valueJson =
      typeof body.value === 'string' ? body.value : JSON.stringify(body.value || {});
    await prisma.systemSetting.upsert({
      where: { key },
      update: { valueJson, updatedBy: admin.user.id },
      create: {
        key,
        valueJson,
        description: body.description ? String(body.description) : null,
        updatedBy: admin.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.user.id,
        action: 'ADMIN_UPDATED_SYSTEM_SETTING',
        targetType: 'SystemSetting',
        targetId: key,
      },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown admin action' }, { status: 400 });
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden — Admin role required' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const targetUserId = (searchParams.get('userId') || '').trim();
  if (!targetUserId) {
    return NextResponse.json({ error: 'userId is required.' }, { status: 400 });
  }

  if (targetUserId === admin.user.id) {
    return NextResponse.json(
      { error: 'You cannot delete your own active administrator session from here.' },
      { status: 400 }
    );
  }

  const prisma = await getDb();
  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, email: true, role: true },
  });

  if (!target) {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  // Prevent accidentally deleting the last remaining ADMIN account
  if (target.role === 'ADMIN') {
    const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
    if (adminCount <= 1) {
      return NextResponse.json(
        { error: 'Cannot delete the last remaining administrator account.' },
        { status: 400 }
      );
    }
  }

  // Clean up private vault files on disk if present
  try {
    const baseStorage = path.join(getPrivateStorageRoot(), target.id);
    if (fs.existsSync(baseStorage)) {
      fs.rmSync(baseStorage, { recursive: true, force: true });
    }
  } catch {
    // Ephemeral serverless storage cleanup is best-effort
  }

  await prisma.user.delete({ where: { id: target.id } });

  await prisma.auditLog.create({
    data: {
      actorId: admin.user.id,
      action: 'ADMIN_DELETED_USER',
      targetType: 'User',
      targetId: target.id,
      metadata: JSON.stringify({ deletedEmail: target.email, deletedRole: target.role }),
    },
  });

  return NextResponse.json({ ok: true, message: `Deleted user ${target.email}.` });
}
