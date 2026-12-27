import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { extractDocumentText } from '@/services/document-extractor';
import type {
  ParsedResumeData,
  ResumeStyleConfig,
  ResumeTemplateSlug,
} from '@/types/domain';

export interface OrderedSectionConfig {
  sectionType: string;
  title: string;
  isVisible: boolean;
}

const DEFAULT_SECTION_ORDER: OrderedSectionConfig[] = [
  { sectionType: 'CONTACT', title: 'Contact', isVisible: true },
  { sectionType: 'HEADLINE', title: 'Headline', isVisible: true },
  { sectionType: 'SUMMARY', title: 'Professional Summary', isVisible: true },
  { sectionType: 'COMPETENCIES', title: 'Core Competencies', isVisible: true },
  { sectionType: 'TECHNICAL_SKILLS', title: 'Technical Skills', isVisible: true },
  { sectionType: 'EXPERIENCE', title: 'Work Experience', isVisible: true },
  { sectionType: 'ACHIEVEMENTS', title: 'Key Achievements', isVisible: true },
  { sectionType: 'EDUCATION', title: 'Education', isVisible: true },
  { sectionType: 'CERTIFICATIONS', title: 'Certifications', isVisible: true },
  { sectionType: 'PROJECTS', title: 'Projects', isVisible: true },
  { sectionType: 'LANGUAGES', title: 'Languages', isVisible: true },
  { sectionType: 'ADDITIONAL', title: 'Additional Information', isVisible: true },
];

function sanitizeWinAnsi(input: string): string {
  return (input || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = (hex || '#1e3a5f').replace('#', '');
  if (clean.length !== 6) return [0.12, 0.23, 0.37];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function wrapTextLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizeWinAnsi(text);
  const words = safe.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export function generatePlainTextResume(
  resume: ParsedResumeData,
  sectionOrder: OrderedSectionConfig[] = DEFAULT_SECTION_ORDER
): string {
  const out: string[] = [];
  const p = resume.personalInfo;

  out.push((p.fullName || 'Candidate Name').toUpperCase());
  if (resume.headline) out.push(resume.headline);
  const contactLine = [p.email, p.phone, p.location, p.linkedin, p.portfolio, p.website]
    .filter(Boolean)
    .join(' | ');
  if (contactLine) out.push(contactLine);
  out.push('');

  for (const sec of sectionOrder) {
    if (!sec.isVisible || sec.sectionType === 'CONTACT' || sec.sectionType === 'HEADLINE') {
      continue;
    }
    if (sec.sectionType === 'SUMMARY' && resume.professionalSummary) {
      out.push(sec.title.toUpperCase());
      out.push(resume.professionalSummary);
      out.push('');
    } else if (sec.sectionType === 'COMPETENCIES' && resume.coreCompetencies.length > 0) {
      out.push(sec.title.toUpperCase());
      out.push(resume.coreCompetencies.join(' • '));
      out.push('');
    } else if (sec.sectionType === 'TECHNICAL_SKILLS' && resume.technicalSkills.length > 0) {
      out.push(sec.title.toUpperCase());
      out.push(resume.technicalSkills.join(', '));
      out.push('');
    } else if (sec.sectionType === 'EXPERIENCE' && resume.workExperience.length > 0) {
      out.push(sec.title.toUpperCase());
      for (const exp of resume.workExperience) {
        const dates = [exp.startDate, exp.endDate].filter(Boolean).join(' - ');
        out.push(`${exp.jobTitle} | ${exp.company}${dates ? ` (${dates})` : ''}`);
        for (const b of [...exp.responsibilities, ...exp.achievements]) {
          out.push(`- ${b}`);
        }
        out.push('');
      }
    } else if (sec.sectionType === 'ACHIEVEMENTS' && resume.keyAchievements.length > 0) {
      out.push(sec.title.toUpperCase());
      for (const a of resume.keyAchievements) out.push(`- ${a}`);
      out.push('');
    } else if (sec.sectionType === 'EDUCATION' && resume.education.length > 0) {
      out.push(sec.title.toUpperCase());
      for (const edu of resume.education) {
        out.push(
          `${edu.degree}${edu.institution ? ` — ${edu.institution}` : ''}${
            edu.graduationDate ? ` (${edu.graduationDate})` : ''
          }`
        );
      }
      out.push('');
    } else if (sec.sectionType === 'CERTIFICATIONS' && resume.certifications.length > 0) {
      out.push(sec.title.toUpperCase());
      for (const c of resume.certifications) {
        out.push(`- ${c.name}${c.issuer ? ` (${c.issuer})` : ''}`);
      }
      out.push('');
    } else if (sec.sectionType === 'PROJECTS' && resume.projects.length > 0) {
      out.push(sec.title.toUpperCase());
      for (const pr of resume.projects) {
        out.push(`${pr.name}: ${pr.description}`);
      }
      out.push('');
    } else if (sec.sectionType === 'LANGUAGES' && resume.languages.length > 0) {
      out.push(sec.title.toUpperCase());
      out.push(resume.languages.join(', '));
      out.push('');
    } else if (sec.sectionType === 'ADDITIONAL') {
      const items = [
        ...resume.awards,
        ...resume.publications,
        ...resume.volunteerExperience,
        ...resume.additionalInfo,
      ];
      if (items.length > 0) {
        out.push(sec.title.toUpperCase());
        for (const it of items) out.push(`- ${it}`);
        out.push('');
      }
    }
  }

  return out.join('\n').trim();
}

export async function generateSelectableResumePdf(params: {
  resume: ParsedResumeData;
  style: ResumeStyleConfig;
  templateSlug: ResumeTemplateSlug;
  mode: 'ats' | 'formatted';
  sectionOrder?: OrderedSectionConfig[];
}): Promise<{ buffer: Buffer; parseVerified: boolean }> {
  const { resume, style, mode } = params;
  const sectionOrder = params.sectionOrder || DEFAULT_SECTION_ORDER;

  const pdfDoc = await PDFDocument.create();
  const isSerif =
    mode === 'formatted' &&
    (params.templateSlug === 'executive' || style.fontFamily === 'Georgia');
  const isMono = mode === 'formatted' && style.fontFamily === 'Roboto Mono';

  const regularFont = await pdfDoc.embedFont(
    isSerif
      ? StandardFonts.TimesRoman
      : isMono
      ? StandardFonts.Courier
      : StandardFonts.Helvetica
  );
  const boldFont = await pdfDoc.embedFont(
    isSerif
      ? StandardFonts.TimesRomanBold
      : isMono
      ? StandardFonts.CourierBold
      : StandardFonts.HelveticaBold
  );

  // Page dimensions in points: A4 = 595.28 x 841.89, LETTER = 612 x 792
  const pageWidth = style.pageSize === 'A4' ? 595.28 : 612;
  const pageHeight = style.pageSize === 'A4' ? 841.89 : 792;
  const marginPt = Math.max(36, Math.round((style.marginMm || 16) * 2.83465));
  const contentWidth = pageWidth - marginPt * 2;

  const bodySize = style.fontSizePt || 10.5;
  const lineHeight = bodySize * (style.lineSpacing || 1.35);
  const [ar, ag, ab] =
    mode === 'ats' ? [0.06, 0.09, 0.16] : hexToRgbTuple(style.accentColor);
  const accentRgb = rgb(ar, ag, ab);
  const textRgb = rgb(0.08, 0.1, 0.14);
  const mutedRgb = rgb(0.32, 0.36, 0.42);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - marginPt;

  const ensureSpace = (neededPt: number) => {
    if (cursorY - neededPt < marginPt) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - marginPt;
    }
  };

  const drawParagraph = (
    text: string,
    opts: {
      font?: PDFFont;
      size?: number;
      color?: ReturnType<typeof rgb>;
      indent?: number;
      spaceAfter?: number;
    } = {}
  ) => {
    const f = opts.font || regularFont;
    const sz = opts.size || bodySize;
    const col = opts.color || textRgb;
    const indent = opts.indent || 0;
    const lines = wrapTextLines(text, f, sz, contentWidth - indent);
    const lh = sz * (style.lineSpacing || 1.35);

    for (const line of lines) {
      ensureSpace(lh);
      page.drawText(line, {
        x: marginPt + indent,
        y: cursorY - sz,
        size: sz,
        font: f,
        color: col,
      });
      cursorY -= lh;
    }
    if (opts.spaceAfter) cursorY -= opts.spaceAfter;
  };

  const drawSectionHeading = (heading: string) => {
    const gap = Math.max(8, (style.sectionSpacingPx || 14) * 0.75);
    cursorY -= gap * 0.4;
    ensureSpace(bodySize * 2.5);
    const label = sanitizeWinAnsi(heading.toUpperCase());
    page.drawText(label, {
      x: marginPt,
      y: cursorY - (bodySize + 1.5),
      size: bodySize + 1.5,
      font: boldFont,
      color: accentRgb,
    });
    cursorY -= bodySize + 5;
    page.drawLine({
      start: { x: marginPt, y: cursorY },
      end: { x: pageWidth - marginPt, y: cursorY },
      thickness: mode === 'ats' ? 0.6 : 1,
      color: accentRgb,
    });
    cursorY -= 6;
  };

  // Header Block
  const p = resume.personalInfo;
  drawParagraph(p.fullName || 'Candidate Name', {
    font: boldFont,
    size: bodySize + 8,
    color: accentRgb,
    spaceAfter: 2,
  });

  if (resume.headline) {
    drawParagraph(resume.headline, {
      font: boldFont,
      size: bodySize + 1,
      color: mutedRgb,
      spaceAfter: 2,
    });
  }

  const contactParts = [p.email, p.phone, p.location, p.linkedin, p.portfolio, p.website].filter(
    Boolean
  );
  if (contactParts.length > 0) {
    drawParagraph(contactParts.join('  |  '), {
      size: bodySize - 1,
      color: mutedRgb,
      spaceAfter: 6,
    });
  }

  // Ordered Sections
  for (const sec of sectionOrder) {
    if (!sec.isVisible || sec.sectionType === 'CONTACT' || sec.sectionType === 'HEADLINE') {
      continue;
    }

    if (sec.sectionType === 'SUMMARY' && resume.professionalSummary) {
      drawSectionHeading(sec.title);
      drawParagraph(resume.professionalSummary, { spaceAfter: 4 });
    } else if (sec.sectionType === 'COMPETENCIES' && resume.coreCompetencies.length > 0) {
      drawSectionHeading(sec.title);
      drawParagraph(resume.coreCompetencies.join('  |  '), { spaceAfter: 4 });
    } else if (sec.sectionType === 'TECHNICAL_SKILLS' && resume.technicalSkills.length > 0) {
      drawSectionHeading(sec.title);
      drawParagraph(resume.technicalSkills.join(', '), { spaceAfter: 4 });
    } else if (sec.sectionType === 'EXPERIENCE' && resume.workExperience.length > 0) {
      drawSectionHeading(sec.title);
      for (const exp of resume.workExperience) {
        const dates = [exp.startDate, exp.endDate].filter(Boolean).join(' - ');
        drawParagraph(
          `${exp.jobTitle}  |  ${exp.company}${exp.location ? `, ${exp.location}` : ''}${
            dates ? `  (${dates})` : ''
          }`,
          { font: boldFont, size: bodySize + 0.5, spaceAfter: 2 }
        );
        for (const bullet of [...exp.responsibilities, ...exp.achievements]) {
          drawParagraph(`- ${bullet}`, { indent: 10, spaceAfter: 1.5 });
        }
        cursorY -= 4;
      }
    } else if (sec.sectionType === 'ACHIEVEMENTS' && resume.keyAchievements.length > 0) {
      drawSectionHeading(sec.title);
      for (const ach of resume.keyAchievements) {
        drawParagraph(`- ${ach}`, { indent: 10, spaceAfter: 1.5 });
      }
    } else if (sec.sectionType === 'EDUCATION' && resume.education.length > 0) {
      drawSectionHeading(sec.title);
      for (const edu of resume.education) {
        drawParagraph(
          `${edu.degree}${edu.institution ? ` - ${edu.institution}` : ''}${
            edu.graduationDate ? ` (${edu.graduationDate})` : ''
          }`,
          { font: boldFont, spaceAfter: 2 }
        );
      }
    } else if (sec.sectionType === 'CERTIFICATIONS' && resume.certifications.length > 0) {
      drawSectionHeading(sec.title);
      for (const c of resume.certifications) {
        drawParagraph(`- ${c.name}${c.issuer ? ` (${c.issuer})` : ''}`, {
          indent: 8,
          spaceAfter: 1.5,
        });
      }
    } else if (sec.sectionType === 'PROJECTS' && resume.projects.length > 0) {
      drawSectionHeading(sec.title);
      for (const pr of resume.projects) {
        drawParagraph(pr.name, { font: boldFont, spaceAfter: 1 });
        drawParagraph(pr.description, { indent: 8, spaceAfter: 3 });
      }
    } else if (sec.sectionType === 'LANGUAGES' && resume.languages.length > 0) {
      drawSectionHeading(sec.title);
      drawParagraph(resume.languages.join(', '), { spaceAfter: 3 });
    } else if (sec.sectionType === 'ADDITIONAL') {
      const extras = [
        ...resume.awards,
        ...resume.publications,
        ...resume.volunteerExperience,
        ...resume.additionalInfo,
      ];
      if (extras.length > 0) {
        drawSectionHeading(sec.title);
        for (const item of extras) {
          drawParagraph(`- ${item}`, { indent: 8, spaceAfter: 1.5 });
        }
      }
    }
  }

  void lineHeight;
  const pdfBytes = await pdfDoc.save();
  const buffer = Buffer.from(pdfBytes);

  // Post-export parse verification to confirm selectable text
  const verify = await extractDocumentText(buffer, 'pdf');
  const expectedToken = (p.fullName || '').split(/\s+/)[0]?.toLowerCase() || '';
  const parseVerified =
    verify.text.length > 10 &&
    (!expectedToken || verify.text.toLowerCase().includes(expectedToken));

  return { buffer, parseVerified };
}

export async function generateEditableResumeDocx(params: {
  resume: ParsedResumeData;
  style: ResumeStyleConfig;
  sectionOrder?: OrderedSectionConfig[];
}): Promise<{ buffer: Buffer; parseVerified: boolean }> {
  const { resume, style } = params;
  const sectionOrder = params.sectionOrder || DEFAULT_SECTION_ORDER;
  const p = resume.personalInfo;

  const accentHex = (style.accentColor || '#1e3a5f').replace('#', '');
  const fontName = style.fontFamily === 'Roboto Mono' ? 'Courier New' : style.fontFamily || 'Calibri';
  const halfPts = Math.round((style.fontSizePt || 10.5) * 2);

  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: p.fullName || 'Candidate Name',
          bold: true,
          font: fontName,
          size: halfPts + 14,
          color: accentHex,
        }),
      ],
    })
  );

  if (resume.headline) {
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: resume.headline,
            bold: true,
            font: fontName,
            size: halfPts + 2,
            color: '475569',
          }),
        ],
      })
    );
  }

  const contactLine = [p.email, p.phone, p.location, p.linkedin, p.portfolio, p.website]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: contactLine,
            font: fontName,
            size: halfPts - 2,
            color: '475569',
          }),
        ],
      })
    );
  }

  const addSectionHeader = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 180, after: 80 },
        border: {
          bottom: {
            color: accentHex,
            space: 2,
            style: BorderStyle.SINGLE,
            size: 6,
          },
        },
        children: [
          new TextRun({
            text: title.toUpperCase(),
            bold: true,
            font: fontName,
            size: halfPts + 2,
            color: accentHex,
          }),
        ],
      })
    );
  };

  for (const sec of sectionOrder) {
    if (!sec.isVisible || sec.sectionType === 'CONTACT' || sec.sectionType === 'HEADLINE') {
      continue;
    }

    if (sec.sectionType === 'SUMMARY' && resume.professionalSummary) {
      addSectionHeader(sec.title);
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [new TextRun({ text: resume.professionalSummary, font: fontName, size: halfPts })],
        })
      );
    } else if (sec.sectionType === 'COMPETENCIES' && resume.coreCompetencies.length > 0) {
      addSectionHeader(sec.title);
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: resume.coreCompetencies.join(' • '),
              font: fontName,
              size: halfPts,
            }),
          ],
        })
      );
    } else if (sec.sectionType === 'TECHNICAL_SKILLS' && resume.technicalSkills.length > 0) {
      addSectionHeader(sec.title);
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: resume.technicalSkills.join(', '),
              font: fontName,
              size: halfPts,
            }),
          ],
        })
      );
    } else if (sec.sectionType === 'EXPERIENCE' && resume.workExperience.length > 0) {
      addSectionHeader(sec.title);
      for (const exp of resume.workExperience) {
        const dates = [exp.startDate, exp.endDate].filter(Boolean).join(' – ');
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 40 },
            children: [
              new TextRun({
                text: `${exp.jobTitle} — ${exp.company}`,
                bold: true,
                font: fontName,
                size: halfPts + 1,
              }),
              ...(dates
                ? [
                    new TextRun({
                      text: `  (${dates})`,
                      italics: true,
                      font: fontName,
                      size: halfPts,
                      color: '475569',
                    }),
                  ]
                : []),
            ],
          })
        );
        for (const bullet of [...exp.responsibilities, ...exp.achievements]) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 40 },
              children: [new TextRun({ text: bullet, font: fontName, size: halfPts })],
            })
          );
        }
      }
    } else if (sec.sectionType === 'ACHIEVEMENTS' && resume.keyAchievements.length > 0) {
      addSectionHeader(sec.title);
      for (const ach of resume.keyAchievements) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: ach, font: fontName, size: halfPts })],
          })
        );
      }
    } else if (sec.sectionType === 'EDUCATION' && resume.education.length > 0) {
      addSectionHeader(sec.title);
      for (const edu of resume.education) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: `${edu.degree}${edu.institution ? ` — ${edu.institution}` : ''}`,
                bold: true,
                font: fontName,
                size: halfPts,
              }),
              ...(edu.graduationDate
                ? [
                    new TextRun({
                      text: ` (${edu.graduationDate})`,
                      font: fontName,
                      size: halfPts,
                    }),
                  ]
                : []),
            ],
          })
        );
      }
    } else if (sec.sectionType === 'CERTIFICATIONS' && resume.certifications.length > 0) {
      addSectionHeader(sec.title);
      for (const c of resume.certifications) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: `${c.name}${c.issuer ? ` (${c.issuer})` : ''}`,
                font: fontName,
                size: halfPts,
              }),
            ],
          })
        );
      }
    } else if (sec.sectionType === 'PROJECTS' && resume.projects.length > 0) {
      addSectionHeader(sec.title);
      for (const pr of resume.projects) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: `${pr.name}: `, bold: true, font: fontName, size: halfPts }),
              new TextRun({ text: pr.description, font: fontName, size: halfPts }),
            ],
          })
        );
      }
    } else if (sec.sectionType === 'LANGUAGES' && resume.languages.length > 0) {
      addSectionHeader(sec.title);
      children.push(
        new Paragraph({
          children: [new TextRun({ text: resume.languages.join(', '), font: fontName, size: halfPts })],
        })
      );
    }
  }

  // Page size twips: A4 = 11906 x 16838, LETTER = 12240 x 15840
  const widthTwips = style.pageSize === 'A4' ? 11906 : 12240;
  const heightTwips = style.pageSize === 'A4' ? 16838 : 15840;
  const marginTwips = Math.round((style.marginMm || 16) * 56.6929);

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: widthTwips, height: heightTwips },
            margin: {
              top: marginTwips,
              right: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
            },
          },
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  const verify = await extractDocumentText(buffer, 'docx');
  const expectedToken = (p.fullName || '').split(/\s+/)[0]?.toLowerCase() || '';
  const parseVerified =
    verify.text.length > 10 &&
    (!expectedToken || verify.text.toLowerCase().includes(expectedToken));

  return { buffer, parseVerified };
}

export async function generateSimpleTextDocumentExport(params: {
  title: string;
  bodyText: string;
  format: 'pdf' | 'docx';
  pageSize?: 'A4' | 'LETTER';
}): Promise<Buffer> {
  if (params.format === 'docx') {
    const paragraphs = params.bodyText.split('\n').map(
      (line) =>
        new Paragraph({
          spacing: { after: 100 },
          children: [new TextRun({ text: line, font: 'Calibri', size: 22 })],
        })
    );
    const doc = new Document({ sections: [{ children: paragraphs }] });
    return Packer.toBuffer(doc);
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const w = params.pageSize === 'A4' ? 595.28 : 612;
  const h = params.pageSize === 'A4' ? 841.89 : 792;
  const margin = 50;
  let page = pdfDoc.addPage([w, h]);
  let y = h - margin;

  page.drawText(sanitizeWinAnsi(params.title), {
    x: margin,
    y: y - 14,
    size: 14,
    font: bold,
    color: rgb(0.08, 0.14, 0.26),
  });
  y -= 32;

  for (const para of params.bodyText.split('\n')) {
    if (!para.trim()) {
      y -= 10;
      continue;
    }
    const wrapped = wrapTextLines(para, font, 10.5, w - margin * 2);
    for (const line of wrapped) {
      if (y < margin + 15) {
        page = pdfDoc.addPage([w, h]);
        y = h - margin;
      }
      page.drawText(line, {
        x: margin,
        y: y - 10.5,
        size: 10.5,
        font,
        color: rgb(0.1, 0.12, 0.16),
      });
      y -= 15;
    }
  }

  return Buffer.from(await pdfDoc.save());
}
