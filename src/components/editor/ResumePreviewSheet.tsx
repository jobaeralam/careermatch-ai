'use client';

import React from 'react';
import type {
  ParsedResumeData,
  ResumeStyleConfig,
  ResumeTemplateSlug,
} from '@/types/domain';

export interface PreviewSectionItem {
  id: string;
  sectionType: string;
  title: string;
  isVisible: boolean;
}

interface ResumePreviewSheetProps {
  resume: ParsedResumeData;
  styleConfig: ResumeStyleConfig;
  templateSlug: ResumeTemplateSlug;
  sections: PreviewSectionItem[];
}

export function ResumePreviewSheet({
  resume,
  styleConfig,
  templateSlug,
  sections,
}: ResumePreviewSheetProps) {
  const p = resume.personalInfo;
  const fontMap: Record<string, string> = {
    Calibri: 'Calibri, Inter, sans-serif',
    Inter: 'Inter, system-ui, sans-serif',
    Georgia: 'Georgia, Times New Roman, serif',
    Helvetica: 'Helvetica, Arial, sans-serif',
    'Roboto Mono': 'ui-monospace, SFMono-Regular, Menlo, monospace',
  };

  const isCenteredHeader = templateSlug === 'executive' || templateSlug === 'minimalist';
  const isModernBanner = templateSlug === 'modern-professional';
  const accent = styleConfig.accentColor || '#1e3a5f';

  return (
    <div
      className="print-resume-sheet mx-auto w-full max-w-[794px] rounded-xl border border-slate-200 bg-white text-slate-900 shadow-lg"
      style={{
        fontFamily: fontMap[styleConfig.fontFamily] || fontMap.Calibri,
        fontSize: `${styleConfig.fontSizePt}pt`,
        lineHeight: styleConfig.lineSpacing,
        padding: `${Math.max(12, styleConfig.marginMm) * 2.2}px`,
      }}
    >
      {/* Header */}
      <div
        className={`pb-3 ${isCenteredHeader ? 'text-center' : 'text-left'} ${
          isModernBanner ? 'border-l-4 pl-4' : 'border-b-2'
        }`}
        style={{ borderColor: accent }}
      >
        <h1
          className="text-2xl font-extrabold tracking-tight"
          style={{ color: accent }}
        >
          {p.fullName || 'Your Full Name'}
        </h1>
        {resume.headline && (
          <p className="mt-0.5 text-sm font-semibold text-slate-700">{resume.headline}</p>
        )}
        <p className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[0.86em] text-slate-600">
          {[p.email, p.phone, p.location, p.linkedin, p.portfolio, p.website]
            .filter(Boolean)
            .map((item, idx) => (
              <span key={idx}>
                {idx > 0 ? '• ' : ''}
                {item}
              </span>
            ))}
        </p>
      </div>

      {/* Dynamic Ordered Sections */}
      <div className="mt-3">
        {sections
          .filter(
            (s) => s.isVisible && s.sectionType !== 'CONTACT' && s.sectionType !== 'HEADLINE'
          )
          .map((sec) => {
            const spacingStyle = { marginTop: `${styleConfig.sectionSpacingPx}px` };

            if (sec.sectionType === 'SUMMARY' && resume.professionalSummary) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <p className="mt-1.5 text-slate-800">{resume.professionalSummary}</p>
                </section>
              );
            }

            if (sec.sectionType === 'COMPETENCIES' && resume.coreCompetencies.length > 0) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <p className="mt-1.5 text-slate-800">
                    {resume.coreCompetencies.join('  •  ')}
                  </p>
                </section>
              );
            }

            if (sec.sectionType === 'TECHNICAL_SKILLS' && resume.technicalSkills.length > 0) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <p className="mt-1.5 text-slate-800">
                    {templateSlug === 'technical'
                      ? resume.technicalSkills.join('  |  ')
                      : resume.technicalSkills.join(', ')}
                  </p>
                </section>
              );
            }

            if (sec.sectionType === 'EXPERIENCE' && resume.workExperience.length > 0) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <div className="mt-2 space-y-3">
                    {resume.workExperience.map((exp, i) => (
                      <div key={exp.id || i}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-bold text-slate-900">
                            {exp.jobTitle}{' '}
                            <span className="font-semibold text-slate-700">
                              — {exp.company}
                              {exp.location ? `, ${exp.location}` : ''}
                            </span>
                          </p>
                          <span className="text-[0.88em] font-medium text-slate-600">
                            {[exp.startDate, exp.endDate].filter(Boolean).join(' – ')}
                          </span>
                        </div>
                        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-800">
                          {[...exp.responsibilities, ...exp.achievements].map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (sec.sectionType === 'ACHIEVEMENTS' && resume.keyAchievements.length > 0) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-slate-800">
                    {resume.keyAchievements.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </section>
              );
            }

            if (sec.sectionType === 'EDUCATION' && resume.education.length > 0) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <div className="mt-1.5 space-y-1.5">
                    {resume.education.map((edu, idx) => (
                      <div key={edu.id || idx} className="flex justify-between">
                        <p className="font-semibold text-slate-900">
                          {edu.degree}
                          {edu.institution ? ` — ${edu.institution}` : ''}
                        </p>
                        <span className="text-[0.88em] text-slate-600">{edu.graduationDate}</span>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (sec.sectionType === 'CERTIFICATIONS' && resume.certifications.length > 0) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <ul className="mt-1.5 list-disc pl-5 text-slate-800">
                    {resume.certifications.map((c, idx) => (
                      <li key={c.id || idx}>
                        <span className="font-semibold">{c.name}</span>
                        {c.issuer ? ` — ${c.issuer}` : ''}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            }

            if (sec.sectionType === 'PROJECTS' && resume.projects.length > 0) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <div className="mt-1.5 space-y-2">
                    {resume.projects.map((pr, idx) => (
                      <div key={pr.id || idx}>
                        <p className="font-bold text-slate-900">{pr.name}</p>
                        <p className="text-slate-800">{pr.description}</p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (sec.sectionType === 'LANGUAGES' && resume.languages.length > 0) {
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <p className="mt-1 text-slate-800">{resume.languages.join(', ')}</p>
                </section>
              );
            }

            if (sec.sectionType === 'ADDITIONAL') {
              const items = [
                ...resume.awards,
                ...resume.publications,
                ...resume.volunteerExperience,
                ...resume.additionalInfo,
              ];
              if (items.length === 0) return null;
              return (
                <section key={sec.id} style={spacingStyle}>
                  <SectionHeading title={sec.title} accent={accent} templateSlug={templateSlug} />
                  <ul className="mt-1.5 list-disc pl-5 text-slate-800">
                    {items.map((it, idx) => (
                      <li key={idx}>{it}</li>
                    ))}
                  </ul>
                </section>
              );
            }

            return null;
          })}
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  accent,
  templateSlug,
}: {
  title: string;
  accent: string;
  templateSlug: ResumeTemplateSlug;
}) {
  return (
    <h2
      className={`text-[0.95em] font-extrabold uppercase tracking-wider ${
        templateSlug === 'minimalist' ? 'border-b border-slate-200 pb-0.5' : 'border-b pb-0.5'
      }`}
      style={{ color: accent, borderColor: templateSlug === 'minimalist' ? '#cbd5e1' : accent }}
    >
      {title}
    </h2>
  );
}
