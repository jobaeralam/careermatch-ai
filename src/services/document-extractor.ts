import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import type { SupportedExtension } from '@/services/storage-service';

export interface ExtractionResult {
  text: string;
  ocrUsed: boolean;
  warnings: string[];
}

function cleanExtractedWhitespace(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

async function runImageOcr(buffer: Buffer): Promise<string> {
  try {
    const Tesseract = await import('tesseract.js');
    const result = await Tesseract.recognize(buffer, 'eng');
    return cleanExtractedWhitespace(result.data.text || '');
  } catch (err) {
    console.warn('OCR fallback warning:', err);
    return '';
  }
}

function extractSafeLegacyDocText(buffer: Buffer): string {
  // Safely extracts readable ASCII/UTF-8 runs from legacy .doc or .rtf files without external shell binaries
  const asUtf8 = buffer.toString('utf8');
  if (asUtf8.startsWith('{\\rtf')) {
    return cleanExtractedWhitespace(
      asUtf8
        .replace(/\\par[d]?/g, '\n')
        .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
        .replace(/[{}]/g, '')
    );
  }

  const latin = buffer.toString('latin1');
  const runs = latin.match(/[\x20-\x7E\n\r\t]{4,}/g) || [];
  const filtered = runs.filter(
    (chunk) =>
      !/^(Root Entry|WordDocument|SummaryInformation|CompObj|Microsoft Word)/i.test(chunk.trim())
  );
  return cleanExtractedWhitespace(filtered.join('\n'));
}

export async function extractDocumentText(
  buffer: Buffer,
  extension: SupportedExtension
): Promise<ExtractionResult> {
  const warnings: string[] = [];

  if (extension === 'txt') {
    return {
      text: cleanExtractedWhitespace(buffer.toString('utf8')),
      ocrUsed: false,
      warnings,
    };
  }

  if (extension === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    for (const msg of result.messages) {
      if (msg.type === 'warning') warnings.push(msg.message);
    }
    return {
      text: cleanExtractedWhitespace(result.value),
      ocrUsed: false,
      warnings,
    };
  }

  if (extension === 'doc') {
    const text = extractSafeLegacyDocText(buffer);
    warnings.push(
      'Legacy .DOC extracted via safe text-stream parser. Please review extracted fields or upload .DOCX/.PDF for highest fidelity.'
    );
    return {
      text,
      ocrUsed: false,
      warnings,
    };
  }

  if (extension === 'png' || extension === 'jpg' || extension === 'jpeg') {
    const ocrText = await runImageOcr(buffer);
    return {
      text: ocrText,
      ocrUsed: true,
      warnings: ocrText
        ? ['Extracted from scanned resume image via OCR. Please verify spelling of names and dates.']
        : ['OCR could not detect legible text in the uploaded image.'],
    };
  }

  if (extension === 'pdf') {
    try {
      const uint8 = new Uint8Array(buffer);
      const pdfResult = await extractText(uint8, { mergePages: true });
      const rawText = Array.isArray(pdfResult.text)
        ? pdfResult.text.join('\n\n')
        : String(pdfResult.text || '');
      const cleaned = cleanExtractedWhitespace(rawText);

      if (cleaned.split(/\s+/).filter(Boolean).length >= 15) {
        return {
          text: cleaned,
          ocrUsed: false,
          warnings,
        };
      }

      warnings.push(
        'PDF contains minimal selectable text (likely a scanned document). Please review extracted text carefully or upload a text-based PDF/DOCX or PNG scan.'
      );
      return {
        text: cleaned,
        ocrUsed: false,
        warnings,
      };
    } catch (err) {
      console.warn('unpdf parse fallback:', err);
      // Fallback raw PDF stream literal string extraction for simple generated PDFs
      const latin = buffer.toString('latin1');
      const parenthesized = Array.from(latin.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g)).map(
        (m) => m[1].replace(/\\([()\\])/g, '$1')
      );
      return {
        text: cleanExtractedWhitespace(parenthesized.join(' ')),
        ocrUsed: false,
        warnings: ['Used fallback PDF stream reader. Please verify extracted fields.'],
      };
    }
  }

  return { text: '', ocrUsed: false, warnings: ['Unsupported file extension'] };
}
