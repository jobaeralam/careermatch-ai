import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { savePrivateDocument, validateFileBuffer } from '@/services/storage-service';
import { extractDocumentText } from '@/services/document-extractor';
import { parseJobDescriptionDocument } from '@/services/jd-parser';
import { safeJsonParse } from '@/lib/utils';

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const prisma = await getDb();
  const jobs = await prisma.jobDescription.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: 'desc' },
    include: {
      requirements: {
        orderBy: { importanceWeight: 'desc' },
      },
    },
  });

  return NextResponse.json({
    jobs: jobs.map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      location: j.location,
      employmentType: j.employmentType,
      rawText: j.rawText,
      parsedData: safeJsonParse(j.parsedDataJson, {}),
      requirements: j.requirements,
      createdAt: j.createdAt,
    })),
  });
}

export async function POST(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const contentType = req.headers.get('content-type') || '';
  let rawText = '';
  let overrideTitle = '';
  let overrideCompany = '';
  let documentFileId: string | null = null;

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      overrideTitle = String(formData.get('title') || '').trim();
      overrideCompany = String(formData.get('company') || '').trim();
      const pastedFallback = String(formData.get('rawText') || '').trim();

      if (file instanceof File && file.size > 0) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const validation = validateFileBuffer(file.name, file.type, buffer);
        if (!validation.valid || !validation.extension) {
          return NextResponse.json({ error: validation.error }, { status: 400 });
        }
        const extracted = await extractDocumentText(buffer, validation.extension);
        rawText = extracted.text;
        const stored = await savePrivateDocument({
          userId: auth.user.id,
          fileName: file.name,
          mimeType: file.type,
          buffer,
          retentionDays: auth.user.retentionDays,
          ocrUsed: extracted.ocrUsed,
        });
        documentFileId = stored.documentFileId;
      } else {
        rawText = pastedFallback;
      }
    } else {
      const body = await req.json();
      rawText = String(body.rawText || '').trim();
      overrideTitle = String(body.title || '').trim();
      overrideCompany = String(body.company || '').trim();
    }

    if (rawText.length < 20) {
      return NextResponse.json(
        { error: 'Job description text must contain at least 20 characters.' },
        { status: 400 }
      );
    }

    const parsedJd = await parseJobDescriptionDocument({
      rawText,
      userId: auth.user.id,
      userHasAiConsent: Boolean(auth.user.aiConsentAcceptedAt),
      overrideMeta: {
        title: overrideTitle || undefined,
        company: overrideCompany || undefined,
      },
    });

    const prisma = await getDb();
    const job = await prisma.jobDescription.create({
      data: {
        userId: auth.user.id,
        documentFileId,
        title: parsedJd.jobTitle,
        company: parsedJd.companyName || null,
        location: parsedJd.location || null,
        employmentType: parsedJd.employmentType || null,
        rawText,
        parsedDataJson: JSON.stringify(parsedJd),
        requirements: {
          create: parsedJd.classifiedRequirements.map((r) => ({
            category: r.category,
            requirementType: r.requirementType,
            text: r.text,
            normalizedKey: r.normalizedKey,
            importanceWeight: r.importanceWeight,
            frequency: r.frequency,
            minYears: r.minYears ?? null,
          })),
        },
      },
      include: {
        requirements: { orderBy: { importanceWeight: 'desc' } },
      },
    });

    return NextResponse.json({
      job: {
        id: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        employmentType: job.employmentType,
        rawText: job.rawText,
        parsedData: parsedJd,
        requirements: job.requirements,
      },
    });
  } catch (err) {
    console.error('Job description parse error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to parse job description.' },
      { status: 500 }
    );
  }
}
