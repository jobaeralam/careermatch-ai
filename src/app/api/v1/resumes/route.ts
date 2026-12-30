import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { checkQuotaForAction, recordUsage } from '@/lib/quota';
import { savePrivateDocument, validateFileBuffer } from '@/services/storage-service';
import { extractDocumentText } from '@/services/document-extractor';
import { parseResumeDocument } from '@/services/resume-parser';
import { createResumeVersionSnapshot } from '@/services/resume-version-helper';
import { ParsedResumeSchema } from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const prisma = await getDb();
  const resumes = await prisma.resume.findMany({
    where: { userId: auth.user.id, isArchived: false },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      title: true,
      isOriginal: true,
      sourceResumeId: true,
      parseConfidence: true,
      verifiedDataJson: true,
      createdAt: true,
      updatedAt: true,
      documentFile: {
        select: { id: true, originalName: true, mimeType: true, sizeBytes: true, ocrUsed: true },
      },
      versions: {
        orderBy: { versionNumber: 'desc' },
        select: { id: true, versionNumber: true, label: true, templateSlug: true, updatedAt: true },
      },
    },
  });

  return NextResponse.json({
    resumes: resumes.map((r) => ({
      id: r.id,
      title: r.title,
      isOriginal: r.isOriginal,
      sourceResumeId: r.sourceResumeId,
      parseConfidence: r.parseConfidence,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      documentFile: r.documentFile,
      versions: r.versions,
      verifiedData: safeJsonParse(r.verifiedDataJson, {}),
    })),
  });
}

export async function POST(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const contentType = req.headers.get('content-type') || '';

  try {
    // Mode 1: Create blank/manual resume in builder OR paste raw text JSON
    if (contentType.includes('application/json')) {
      const body = await req.json();
      const quota = await checkQuotaForAction(auth.user.id, auth.plan, 'RESUME_UPLOAD');
      if (!quota.allowed) {
        return NextResponse.json({ error: quota.reason }, { status: 403 });
      }

      const title = String(body.title || 'My Resume').trim().slice(0, 120);
      const rawText = String(body.rawText || '').trim();

      const parsed = rawText
        ? await parseResumeDocument({
            rawText,
            userId: auth.user.id,
            userHasAiConsent: Boolean(auth.user.aiConsentAcceptedAt),
          })
        : ParsedResumeSchema.parse({
            personalInfo: {
              fullName: auth.user.name,
              email: auth.user.email,
            },
          });

      const prisma = await getDb();
      const resume = await prisma.resume.create({
        data: {
          userId: auth.user.id,
          title,
          isOriginal: true,
          rawText: rawText || `${auth.user.name}\n${auth.user.email}`,
          parsedDataJson: JSON.stringify(parsed),
          verifiedDataJson: JSON.stringify(parsed),
        },
      });

      const version = await createResumeVersionSnapshot({
        resumeId: resume.id,
        label: 'Initial Draft',
        parsedData: parsed,
      });

      await recordUsage(auth.user.id, 'RESUME_UPLOAD', resume.id);

      return NextResponse.json({
        resume: {
          id: resume.id,
          title: resume.title,
          verifiedData: parsed,
          latestVersionId: version.id,
        },
      });
    }

    // Mode 2: Multipart file upload (PDF, DOCX, DOC, TXT, Scanned Image)
    const quota = await checkQuotaForAction(auth.user.id, auth.plan, 'RESUME_UPLOAD');
    if (!quota.allowed) {
      return NextResponse.json({ error: quota.reason }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get('file');
    const customTitle = formData.get('title');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please attach a valid resume file.' }, { status: 400 });
    }

    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);

    const validation = validateFileBuffer(file.name, file.type, buffer);
    if (!validation.valid || !validation.extension) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const extracted = await extractDocumentText(buffer, validation.extension);
    if (!extracted.text || extracted.text.trim().length < 10) {
      return NextResponse.json(
        {
          error:
            extracted.warnings[0] ||
            'Could not extract readable text from this file. Try a text-based PDF, DOCX, TXT, or clear PNG scan.',
        },
        { status: 422 }
      );
    }

    const stored = await savePrivateDocument({
      userId: auth.user.id,
      fileName: file.name,
      mimeType: file.type,
      buffer,
      retentionDays: auth.user.retentionDays,
      ocrUsed: extracted.ocrUsed,
    });

    const parsedData = await parseResumeDocument({
      rawText: extracted.text,
      userId: auth.user.id,
      userHasAiConsent: Boolean(auth.user.aiConsentAcceptedAt),
    });

    const title =
      typeof customTitle === 'string' && customTitle.trim()
        ? customTitle.trim().slice(0, 120)
        : file.name.replace(/\.[^.]+$/, '');

    const prisma = await getDb();
    const resume = await prisma.resume.create({
      data: {
        userId: auth.user.id,
        documentFileId: stored.documentFileId,
        title,
        isOriginal: true,
        rawText: extracted.text,
        parsedDataJson: JSON.stringify(parsedData),
        verifiedDataJson: JSON.stringify(parsedData),
        parseConfidence: extracted.ocrUsed ? 0.78 : 0.94,
      },
    });

    const version = await createResumeVersionSnapshot({
      resumeId: resume.id,
      label: 'Original Extracted Source',
      parsedData,
    });

    await recordUsage(auth.user.id, 'RESUME_UPLOAD', resume.id, {
      fileName: file.name,
      ocrUsed: extracted.ocrUsed,
    });

    return NextResponse.json({
      resume: {
        id: resume.id,
        title: resume.title,
        rawText: resume.rawText,
        parsedData,
        verifiedData: parsedData,
        latestVersionId: version.id,
        ocrUsed: extracted.ocrUsed,
        warnings: extracted.warnings,
      },
    });
  } catch (err) {
    console.error('Resume upload error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to process resume.' },
      { status: 500 }
    );
  }
}
