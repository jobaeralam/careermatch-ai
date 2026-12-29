import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '@/lib/db';

export function getPrivateStorageRoot(): string {
  const customDir = process.env['PRIVATE_STORAGE_DIR'];
  if (customDir) {
    return path.resolve(process.cwd(), customDir);
  }
  if (
    process.env['VERCEL'] ||
    process.env['WEBSITE_SITE_NAME'] ||
    process.env['FUNCTIONS_WORKER_RUNTIME'] ||
    process.env.NODE_ENV === 'production'
  ) {
    const tmpKey = ['TMPDIR', 'TEMP', 'TMP'].find((k) => Boolean(process.env[k]));
    const tmpRoot = (tmpKey ? process.env[tmpKey] : undefined) || '/tmp';
    return [tmpRoot.replace(/[\\/]+$/, ''), 'careermatch-private'].join(path.sep);
  }
  return path.resolve(process.cwd(), './storage/private');
}

export type SupportedExtension = 'pdf' | 'docx' | 'doc' | 'txt' | 'png' | 'jpg' | 'jpeg';

const ALLOWED_EXTENSIONS = new Set<SupportedExtension>([
  'pdf',
  'docx',
  'doc',
  'txt',
  'png',
  'jpg',
  'jpeg',
]);

export interface StoredFileRecord {
  documentFileId: string;
  originalName: string;
  extension: SupportedExtension;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  storagePath: string;
}

export function getMaxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_SIZE_MB || '10');
  return Math.max(1, mb) * 1024 * 1024;
}

export function validateFileBuffer(
  fileName: string,
  mimeType: string,
  buffer: Buffer
): { valid: boolean; extension?: SupportedExtension; error?: string } {
  const maxBytes = getMaxUploadBytes();
  if (buffer.byteLength === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.byteLength > maxBytes) {
    return {
      valid: false,
      error: `File exceeds the maximum allowed upload size of ${Math.round(
        maxBytes / (1024 * 1024)
      )} MB.`,
    };
  }

  const ext = fileName.split('.').pop()?.toLowerCase() as SupportedExtension | undefined;
  if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload PDF, DOCX, DOC, TXT, or PNG/JPG for OCR.',
    };
  }

  // Reject Windows PE executables ("MZ") disguised with document extensions
  if (buffer.byteLength >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return { valid: false, error: 'Security rejection: executable binary header detected.' };
  }

  // Magic-byte signature checks
  if (ext === 'pdf') {
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      return { valid: false, error: 'Invalid PDF file signature.' };
    }
  } else if (ext === 'docx') {
    // DOCX is a ZIP container starting with PK\x03\x04
    if (
      buffer.byteLength < 4 ||
      buffer[0] !== 0x50 ||
      buffer[1] !== 0x4b ||
      buffer[2] !== 0x03 ||
      buffer[3] !== 0x04
    ) {
      return { valid: false, error: 'Invalid DOCX file signature.' };
    }
  } else if (ext === 'png') {
    if (buffer.byteLength < 4 || buffer[0] !== 0x89 || buffer[1] !== 0x50) {
      return { valid: false, error: 'Invalid PNG image signature.' };
    }
  } else if (ext === 'jpg' || ext === 'jpeg') {
    if (buffer.byteLength < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
      return { valid: false, error: 'Invalid JPEG image signature.' };
    }
  }

  // Heuristic malicious script/macro scan on raw text/OLE streams
  const sampleAscii = buffer.subarray(0, Math.min(buffer.byteLength, 65536)).toString('latin1');
  const suspiciousPatterns = [
    /AutoOpen\s*\(/i,
    /Document_Open\s*\(/i,
    /WScript\.Shell/i,
    /powershell\s+-enc/i,
  ];
  for (const pat of suspiciousPatterns) {
    if (pat.test(sampleAscii)) {
      return {
        valid: false,
        error: 'Security rejection: potentially unsafe macro or script content detected.',
      };
    }
  }

  return { valid: true, extension: ext };
}

export async function savePrivateDocument(params: {
  userId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  retentionDays?: number;
  ocrUsed?: boolean;
}): Promise<StoredFileRecord> {
  const validation = validateFileBuffer(params.fileName, params.mimeType, params.buffer);
  if (!validation.valid || !validation.extension) {
    throw new Error(validation.error || 'File validation failed');
  }

  const baseDir = path.join(getPrivateStorageRoot(), params.userId);
  const safeBaseName = params.fileName
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
  const uniqueName = `${crypto.randomUUID()}-${safeBaseName}`;
  const fullPath = path.join(baseDir, uniqueName);

  try {
    fs.mkdirSync(baseDir, { recursive: true });
    fs.writeFileSync(fullPath, params.buffer);
  } catch (fsErr) {
    console.warn('Private file disk write skipped (serverless ephemeral FS):', fsErr);
  }

  const sha256Hash = crypto.createHash('sha256').update(params.buffer).digest('hex');
  const days = params.retentionDays ?? Number(process.env.DEFAULT_RETENTION_DAYS || '365');
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const prisma = await getDb();
  const doc = await prisma.documentFile.create({
    data: {
      userId: params.userId,
      originalName: params.fileName,
      mimeType: params.mimeType || 'application/octet-stream',
      sizeBytes: params.buffer.byteLength,
      sha256Hash,
      storagePath: fullPath,
      ocrUsed: Boolean(params.ocrUsed),
      scanStatus: 'CLEAN',
      expiresAt,
    },
  });

  return {
    documentFileId: doc.id,
    originalName: doc.originalName,
    extension: validation.extension,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    sha256Hash,
    storagePath: fullPath,
  };
}
