# CareerMatch AI

> **"Your Experience. Your Potential. Your Perfect Resume."**
> Production-ready AI-Powered Resume Builder, Deterministic ATS Analyzer & Job Matching SaaS Platform.

## Core Principles & Capabilities

- **100% Evidence-Grounded AI (`FactualConsistencyValidator`)**: Never invents candidate experience, metrics, skills, certifications, dates, employers, or educational credentials. Every optimization is traceable to the immutable uploaded source resume or explicit candidate-supplied evidence.
- **Transparent Deterministic ATS Scoring (0–100)**: Modular AI/NLP extracts requirements (Categories A–I with importance weights) and maps resume evidence, while deterministic TypeScript code computes weighted overall and 7-dimension sub-scores with user-configurable weights. Never forces 100% when gaps exist and warns prominently when mandatory qualifications are missing.
- **4-Tier Keyword Gap Intelligence**: Classifies keywords into **Matched** (green), **Partially Matched** (orange, e.g., `Advanced Excel` vs `Excel` with concrete guidance), **Missing** (red, with "why it matters" + honest learning paths), and **Additional Candidate Strengths**.
- **Interactive Split-Pane Resume Builder & Live Editor**: 6 ATS-clean styles (`ATS Professional`, `Modern Professional`, `Executive`, `Minimalist`, `Technical`, `Graduate / Entry-Level`), section reordering, optional sections, font/color/spacing/page-size (`A4` & `Letter`) controls, undo/redo, auto-save, and version history restore.
- **Parse-Verified Document Exports**: Selectable-text ATS PDF, Styled PDF, Editable DOCX, Plain Text, Print, and Revocable Tokenized Share links—automatically re-parsed post-export (`X-Export-Parse-Verified: true`) to guarantee machine readability.
- **Complete Career Suite**: Grounded Cover Letter Generator (PDF/DOCX export), Interview Preparation Studio with Practice Mode evaluation, 8-Stage Job Application Tracker with analytics, and Context-Aware AI Career Chat Assistant.
- **100% Free & Open Access**: Every feature, template, AI optimization, and PDF/DOCX export is unlocked for free with zero payment process, plus a privacy-preserving **Admin Console**.

---

## Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS (Light & Dark Mode), Lucide Icons
- **Backend**: Next.js REST API Route Handlers (`/api/v1/*`) + Modular Domain & AI Services (`src/services/*`)
- **Database**: PostgreSQL + Prisma ORM v6 (`prisma/schema.prisma` + SQL migrations), with embedded WebAssembly PostgreSQL 16 (`@electric-sql/pglite`) support for zero-dependency local dev & automated testing
- **Document Processing**: `unpdf` (PDF parsing), `mammoth` (DOCX parsing), `tesseract.js` (OCR for scanned resumes), `pdf-lib` (selectable vector PDF generation), `docx` (editable Word generation)
- **Payments**: `stripe` (International USD) + `SSLCommerz / bKash` REST integration (Bangladesh BDT)
- **Testing**: Vitest automated unit, security, anti-fabrication, export-verification, and PostgreSQL integration suite

---

## Quick Start (Local Development)

1. **Install dependencies**:
   ```bash
   cd careermatch-ai
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` (already pre-configured for local embedded PostgreSQL 16 out of the box):
   ```bash
   cp .env.example .env
   ```
   - Optional: Add `OPENAI_API_KEY` (or any OpenAI-compatible provider `AI_BASE_URL` + `AI_MODEL`) for live LLM semantic generation. Without an API key, CareerMatch AI runs its built-in deterministic NLP extraction, scoring, and rewriting engine seamlessly.

3. **Generate Prisma Client & seed initial database**:
   ```bash
   npm run db:generate
   npm run db:seed
   ```
   Default seeded admin account (local dev):
   - **Email**: `admin@careermatch.ai`
   - **Password**: `Admin@CareerMatch2026!`

4. **Run automated tests**:
   ```bash
   npm test
   ```

5. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Production Deployment

See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for step-by-step Azure Static Web Apps, Spaceship custom domain DNS, Neon Serverless PostgreSQL, 6-digit email verification SMTP/Resend, and Google OAuth production deployment instructions.
