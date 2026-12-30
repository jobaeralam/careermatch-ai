# CareerMatch AI — Production Deployment Guide

## 1. Managed PostgreSQL Setup (Neon / Supabase / AWS RDS / Railway)

1. Provision a PostgreSQL 15+ database instance.
2. Set the following environment variables in your production environment:
   ```env
   USE_EMBEDDED_PG="false"
   DATABASE_URL="postgresql://<user>:<password>@<host>:5432/careermatch_ai?sslmode=require"
   ```
3. Apply the Prisma PostgreSQL migrations during your CI/CD build step:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   npm run db:seed
   ```

## 2. Security & Authentication Secrets

- Generate a strong 32+ byte random secret for `AUTH_SECRET`:
  ```bash
  openssl rand -hex 32
  ```
- Configure **Google OAuth 2.0** in Google Cloud Console:
  - Authorized redirect URI: `https://your-domain.com/api/v1/auth/google/callback`
  - Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` on the server (never prefix secrets with `NEXT_PUBLIC_`).

## 3. Private Document Storage

- Set `PRIVATE_STORAGE_DIR` to a non-public persistent volume (or mount an encrypted S3/GCS-backed volume in containerized deployments such as Cloud Run, Railway, Fly.io, or AWS ECS).
- Set `MAX_UPLOAD_SIZE_MB="10"` and `DEFAULT_RETENTION_DAYS="365"`.
- Uploaded resumes are never placed inside `public/` and can only be streamed through `/api/v1/resumes/[id]/file` after strict owner session verification.

## 4. AI Provider Configuration

- Configure your server-side LLM provider:
  ```env
  AI_PROVIDER="openai"
  OPENAI_API_KEY="sk-..."
  AI_BASE_URL="https://api.openai.com/v1"
  AI_MODEL="gpt-4o-mini"
  ```
- Every prompt wraps untrusted document text inside `<UNTRUSTED_DOCUMENT_DATA>` delimiters, validates outputs with `zod`, logs token usage & cost to `AIRequest`, and runs `validateAndSanitizeOptimizedResume` before persisting optimized resumes.

## 5. 6-Digit Email Verification (Resend or SMTP)

- Configure **Resend** (`RESEND_API_KEY` + `EMAIL_FROM`) or **Standard SMTP** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) in Azure Static Web Apps Environment Variables so 6-digit signup verification codes are delivered directly to user inboxes.

## 6. Azure Static Web Apps Build & Launch

- Hosted on **Azure Static Web Apps** (`CareermatchAI`) via GitHub Actions (`.github/workflows/azure-static-web-apps-*.yml`) with custom domain `https://careermatch.jobaeralam.com` (Spaceship CNAME) and **Neon Serverless PostgreSQL**.

```bash
npm run build
npm run start
```
