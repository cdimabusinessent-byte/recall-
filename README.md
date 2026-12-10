# Recall

Recall turns your own study material into short lessons, flashcards, practice, and a tutor that answers from your files.

It works in two modes:

- **Local mode** (no key): lessons quote and reorganise your text, cards are gap-fill, and the tutor returns sentences from your material. It tells you it is local; it does not invent facts.
- **AI mode** (OpenAI, Anthropic, Google Gemini, Ollama or any OpenAI-compatible API): your provider writes lessons, marks extra examples as extra, grades explanations, and answers as the tutor. Your files stay the only source of facts.

The plan for going live, taking payments and hardening the app is in [docs/PLAN.md](docs/PLAN.md).

## Run it

You need a Neon project. The free plan is enough.

```bash
npm i -g neon@latest
neon login                      # sign in with a browser
neon init -y                     # links a project and writes neon.ts
neon deploy                      # creates the services, pulls their env vars into .env
npm install
npm run db:push                  # creates the tables over HTTPS
npm run dev
```

Open <http://127.0.0.1:3000>. Create an account. Add a project: upload a file, add a link, or paste text.

`npm run build` makes a production build. `npm start` serves it.

## What works now

- Email and password sign-in (bcrypt hash, signed http-only cookie). Local accounts only.
- Projects from PDF, DOCX, TXT, MD, RTF, CSV, XLSX, web pages and pasted text. Several sources per project.
- A lesson path with modules. Each lesson has steps: concept, key terms, a check, recall, the Explain It Back step, and a summary.
- FSRS-5 spaced repetition with four ratings and the real next interval on each button.
- Practice, Brain Battle (10 seconds per question, speed points) and Exam mode (15 minutes, 70% pass mark).
- Explain It Back with a score. Local mode checks key terms only and says so.
- XP, levels, streaks, badges, daily goal, a 14-day chart and weak topics. All numbers come from your own study records.
- AI tutor with 7 modes, streaming answers, source retrieval and saved history.
- Light and dark themes, responsive layout, keyboard focus states.

## AI providers

Open **Settings**, choose a provider, paste a key, then press **Test connection**.

| Provider | Default model | Notes |
| --- | --- | --- |
| OpenAI | `gpt-4o-mini` | Key starts with `sk-`. |
| Anthropic | `claude-3-5-sonnet-latest` | Uses the Messages API. |
| Google Gemini | `gemini-2.0-flash` | JSON mode is enabled for lesson building. |
| Ollama | `llama3.2` | No key. Base URL `http://127.0.0.1:11434`. |
| OpenAI-compatible | `gpt-4o-mini` | Set the base URL; the app adds `/v1/chat/completions`. |

You can also put `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GOOGLE_API_KEY` in `.env`. A key saved in Settings overrides `.env`.

Keys are stored in your Postgres database and are never sent back to the page. Use HTTPS and a strong `SESSION_SECRET` if you put this app on a network.

## Limits in this build

- Uploads stop at 4 MB per request, because hosted functions reject larger bodies. Split large files or paste the text.
- A hosted build has a time limit. If the build stops early, the project page says so and Rebuild continues.
- PowerPoint (.ppt/.pptx), old .doc, images and audio cannot be read. The app says so in the project. Export slides to PDF, or paste a transcript.
- YouTube import needs a transcript service. Paste the transcript instead.
- Scanned PDFs have no text to read; OCR is not enabled.
- Rebuilding a project keeps the completed lessons whose titles did not change. New lessons start fresh.
- Web pages that need JavaScript may return very little text.

## Neon services

`neon.ts` declares what this app uses on the branch. `neon deploy` creates it and writes the env vars.

| Service | Env vars | How the app uses it |
| --- | --- | --- |
| Postgres | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Prisma. The app connects over HTTPS with `@prisma/adapter-neon`, so it works where port 5432 is blocked. |
| Object Storage (`uploads` bucket) | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION` | `src/lib/storage.ts` keeps the original uploaded file. The project page shows a signed link for one hour. |
| AI Gateway | `NEON_AI_GATEWAY_TOKEN`, `NEON_AI_GATEWAY_BASE_URL` | A provider in Settings, called "Neon AI Gateway". It needs AI Gateway credits before a model answers. |
| Neon Auth | `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` | Not used. The app has its own email and password sign-in, and the Neon skill says to keep a working auth server. |
| Functions | `NEON_FUNCTION_HOST_SUFFIX` | The `hello` function is deployed and answers. The app does not call it yet. |
| Realtime | `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET` | Checked by `scripts/check-realtime.mjs`. The project page still polls while a build runs. |

Check every service with a real request:

```bash
node scripts/check-services.mjs
node scripts/check-realtime.mjs
```

## Deploy to Vercel

1. Import the repo in Vercel.
2. Add the same env vars to the Vercel project: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `SESSION_SECRET`, the four `AWS_*` values and the two `NEON_AI_GATEWAY_*` values. Copy them from `.env`.
3. Run `npm run db:push` once against the production `DATABASE_URL`.
4. Deploy. `npm run build` runs `prisma generate` first.

## Data and files

- Database: Postgres on Neon. Back it up to keep your accounts and study data.
- Uploaded files go to the `uploads` bucket. The extracted text is saved as chunks.
- The local `.env` points at the same kind of database. Use one branch for development and one for production if you want to keep test data apart.

## Code map

- `src/app` – pages, server actions and the tutor streaming route.
- `src/lib/pipeline.ts` – reads sources, chunks text, builds lessons, cards and questions.
- `src/lib/ai/generate.ts` – local and AI curriculum, explanation grading.
- `src/lib/ai/tutor.ts` – tutor modes, prompt, streaming, local fallback.
- `src/lib/srs.ts` – FSRS-5 scheduler.
- `src/lib/progress.ts` – XP, streak, levels, badges.
- `prisma/schema.prisma` – data model.
