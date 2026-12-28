# Recall — master build plan and audit

Last update: 28 December 2026.

This document audits the existing Recall app against the full product specification
(the "5-Star AI-Powered Study App" master prompt). It records what is done, what
is partial, and what is missing. Work follows the phases in section 4.

Project folder: `C:/Users/21/Desktop/recall`
Live URL: https://recall-blue-beta.vercel.app
Code: https://github.com/cdimabusinessent-byte/recall- (branch main)
Status of commit `ba0e728`: committed, not pushed.

---

## 1. Audit summary

- Total files in `src/`: about 40.
- Database tables: 13 (User, Project, Material, Chunk, Module, Lesson, Card, Question, Attempt, Message, Activity, StudySession). (Spec asks for more: UserProfile, ExtractedDocument, Subject, Course, LearningActivity, QuestionOption, Answer, Flashcard-as-entity, ReviewSchedule, LearningProgress, Achievement, AIConversation, AIUsage, Subscription. Most of these are folded into existing tables; Subscription and AIUsage are missing.)
- AI providers: 6 (OpenAI, Anthropic, Google, Ollama, custom, Neon gateway).
- Study modes in code: general, exam, speech, seminar.
- Spaced repetition: FSRS-5 implemented in `src/lib/srs.ts`.
- Gamification: XP, levels, streaks, badges, daily goal, 14-day chart.
- Deployed: yes (Vercel, phase 1 complete).

Overall: core study loop is built and live. Monetisation, real auth, background jobs, vector search, and production hardening are not built.

---

## 2. Status by master prompt section

### 3. Material input and import centre — PARTIAL

Done: PDF, DOCX, TXT, MD, RTF, CSV, XLSX, web pages, pasted text, multi-file per project, signed storage link, processing status, extracted preview, errors.

Missing: DOC (old), PPT/PPTX, images (OCR), audio/video transcription, YouTube transcripts, scanned PDF OCR, drag-and-drop polish, document name/type/status panel polish.

### 4. Intelligent study material transformation — PARTIAL

Done: analyse (AI + local), organise into modules/lessons, simplify (local quotes + AI plain language), prioritise (top keywords), generate curriculum, personalise (weak topics feed tutor).

Partial: personalisation by performance beyond weak topics; "likely exam questions" labelled as practice priorities (done in copy).

### 5. Interactive learning experience — MOSTLY DONE

Done: quick explanation, real-world examples (AI), visual (tables), quick knowledge check, active recall, interactive exercises (MCQ, true/false, short, gap-fill, explain), memory reinforcement (cards), mini challenge, lesson summary. Session length 3-10 min.

Missing: drag-and-drop ordering, arrange steps, identify mistakes, scenario-based, essay, oral practice.

### 6. AI personal tutor — DONE (7 modes)

Done: explain simply, examples, step by step, test me, hint, examiner, ask. Source-grounded, streaming, saved history, weak-topic awareness.

Missing: "Explain It Back" scoring is in lessons (explain step + evaluateExplanation), not a dedicated tutor mode; oral practice.

### 7. Specialised study modes — PARTIAL

Done: exam prep (practice, Brain Battle, Exam mode 15 min / 70% pass), speech prep (local talk structure lesson), seminar (goal label + copy), general.

Missing: personalised study timetable, timed assessments by exam format, presentation rehearsal with feedback, speaking pace analysis, audience questions generation, case studies.

### 8. Spaced repetition and long-term memory — DONE (core)

Done: FSRS-5, four ratings with real intervals, daily due count, due flashcards (revision page), weak-topic reinforcement, confidence rating.

Missing: daily revision session flow polish, "forgotten concept recovery", memory retention stats, interleaving, progressive difficulty in scheduling.

### 9. Intelligent question generator — PARTIAL

Done: MCQ, true/false, short, adaptive-ish difficulty by lesson index.

Missing: fill-in-blank, essay, scenario, application, critical-thinking, oral; adaptive difficulty by performance (not yet).

### 10. Gamification — DONE (core)

Done: streaks, XP, badges (8), milestones, progress indicators, daily goal, personal bests (level).

Missing: daily challenges, weekly goals, topic completion rewards beyond XP.

### 11. Dashboard and app structure — DONE

Done: Home, Projects, Study Library (projects), Daily Revision, Practice Tests (practice page), AI Tutor, Progress, Settings. Project page with overview, materials, curriculum, topics, flashcards, questions, tutor, progress, revision. Study session with progress, time, content, controls, bookmark, ask tutor.

### 12. UI/UX — DONE (core)

Done: modern, minimalist, responsive, light/dark, cards, spacing, lucide icons, focus states.

Missing: design system doc, advanced animations audit.

### 13. AI architecture — DONE (core)

Done: multi-provider abstraction, streaming, structured JSON, retries, error handling, token tracking (not yet), context management, prompt versioning (not yet), chunking + retrieval.

Missing: embeddings, RAG with vectors, background processing (phase 3), usage tracking table, prompt versioning.

### 14. Technical architecture — DONE (core)

Done: Next.js 16, React 19, TS, Tailwind 4, shadcn-style components, Next server actions + API route, Prisma 6 + Neon adapter, Postgres on Neon, S3-compatible (Neon) storage, multi-provider AI, Stripe (not yet).

### 15. Database design — PARTIAL

Done: User, Project, Material, Chunk, Module, Lesson, Card, Question, Attempt, Message, Activity, StudySession.

Missing (folded or absent): UserProfile, ExtractedDocument, Subject, Course, LearningActivity, QuestionOption, Answer, ReviewSchedule, LearningProgress, Achievement (stored as JSON on User), AIConversation (Message), AIUsage, Subscription.

### 16. Security and reliability — PARTIAL

Done: bcrypt passwords, signed http-only cookie, authorization by userId, file validation by type, size limit 4 MB, input validation, HTTPS.

Missing: Better Auth, Google login, password reset, email verify, encryption of aiApiKey at rest (in progress), rate limiting, account delete, CSRF review, backup strategy, error monitoring, logging, prompt-injection hardening review.

### 17. Performance and scalability — PARTIAL

Done: pagination (take limits), chunking, async-ish (maxDuration 300), resumable lessons (completedAt preserved on rebuild).

Missing: background jobs, caching, large-doc async processing, concurrent-user load testing.

### 18. Monetisation — NOT STARTED

No Stripe, no Subscription table, no plans, no limits, no billing page.

### 19. Quality assurance — PARTIAL

Done: manual live test (register, upload, lesson, tutor). No automated tests.

Missing: unit/integration tests for auth, uploads, extraction, pipeline, navigation, exercises, evaluation, cards, SRS, tutor, progress, mobile, authz, errors.

### 20. Development execution plan — IN PROGRESS

Phases 1-? below.

---

## 3. Phase status (master phases)

| Master phase | Status | Notes |
|---|---|---|
| 1. Project audit and architecture | Done | This document + existing PLAN.md. |
| 2. Design system | Done (core) | Responsive shell, nav, cards, theme toggle. |
| 3. Authentication and database | Partial | Email/password + cookie done. Better Auth installed + schema + route handler added; Google/reset/verify pending keys (phase B). |
| 4. Document ingestion | Partial | Text/PDF/DOCX/sheets/URL done. OCR, PPT, images, audio, YouTube pending. |
| 5. AI learning engine | Done (core) | Local + AI curriculum, source-grounded. |
| 6. Interactive learning | Done (core) | Lessons, activities, quizzes, cards, tutor. |
| 7. Revision and examination | Partial | SRS + practice + exam mode done. Timetable, rehearsal, pace analysis pending. |
| 8. Gamification and analytics | Done (core) | XP, streaks, badges, chart, weak topics. |
| 9. Security and optimisation | In progress | Encryption (A.1), rate limits (A.2), account delete (A.3) done. Tests pending. |
| 10. Production readiness | Partial | Deployed. CI, backups, monitoring, staging, legal, admin, email, domain pending. |

---

## 4. Work phases (execution order)

These are the phases to execute next. Each phase ends with a "Done when" check.

### Phase A — Security hardening — DONE (A.1, A.2, A.3)

1. Encrypt `User.aiApiKey` at rest — DONE. AES-256-GCM via `src/lib/crypto.ts`. Verified end to end: DB row is ciphertext, decrypts to original key.
2. Rate limits on login, register, upload, tutor — DONE. In-memory limiter in `src/lib/rate-limit.ts`.
3. Account delete — DONE. `deleteAccountAction` removes rows + bucket objects.
2. Rate limits on login, register, upload, tutor (in-memory per instance; document upgrade to shared store for prod).
3. Account delete: remove rows + delete bucket objects.

### Phase B — Real authentication (Better Auth)

1. Install Better Auth on Prisma adapter.
2. Email/password, email verification, password reset, Google login.
3. Migrate the two test accounts.
4. Remove cookie code in `src/lib/auth.ts`.
5. Add email sender (Resend or SMTP) for verify/reset.

Done when: sign-up, verify, reset, Google login, logout work on live site, old cookie code gone.

### Phase C — Payments (Stripe)

1. Stripe products: Free, Monthly, Yearly.
2. Subscription table.
3. Checkout route + billing page.
4. Webhook for checkout.session.completed, subscription.updated, subscription.deleted.
5. Plan limits: free = N projects + M tutor messages/day; paid = higher.

Done when: test card upgrades account, limit lifts, cancel drops it.

### Phase D — Background jobs (Inngest)

1. Add Inngest, key in Vercel.
2. Split pipeline into steps: extract, chunk, plan modules, write lessons, cards, questions.
3. Save status + error after each step. Retry. Show "Retry".
4. Remove polling when status updates arrive.

Done when: 4 MB PDF finishes on live site, forced failure retries, true state shown.

### Phase E — Vector search (pgvector)

1. Enable `vector` extension.
2. Add `Chunk.embedding vector(1536)`.
3. One embedding call per chunk at upload; add cost to plan limit.
4. HNSW index.
5. Backfill existing chunks.
6. Rank by vector distance blended with keyword score; keyword fallback.

Done when: synonym question returns right passage; old projects answer via backfill.

### Phase F — Document ingestion expansion

1. PPTX text extraction.
2. Image OCR (service key).
3. Audio/video transcription.
4. YouTube transcript import.
5. Scanned PDF OCR.

### Phase G — Specialised modes expansion

1. Exam timetable generator.
2. Presentation rehearsal mode with feedback.
3. Speaking pace analysis (where audio available).
4. Seminar case studies.

### Phase H — Production readiness

1. CI: GitHub Action running `npm run build` on PRs.
2. Neon backup schedule + restore note.
3. Monitoring: Vercel logs, uptime check on /login, error tracker.
4. Staging: second Neon branch + preview.
5. Legal: Terms, Privacy, cookie note, refund rule.
6. Admin page: users, plans, usage, failed jobs.
7. Email sending domain with SPF/DKIM.
8. Real domain pointed at Vercel.

Done when: broken deploy caught by CI, restore tried on scratch branch, test user can read Terms and Privacy.

---

## 5. Additional prioritised features (from product recommendations)

| Feature | Status | Notes |
|---|---|---|
| Teach Me Like I'm 10 | Partial | Tutor "Explain simply" mode + AI simple mode. Dedicated UI toggle pending. |
| Brain Battle | Done | 10 sec/question, speed points. |
| Explain It Back | Done (core) | Explain step + evaluateExplanation (AI + local). Dedicated flow polish pending. |
| Exam Mode | Done (core) | 15 min, 70% pass. Timetable + format sim pending. |
| Never Forget | Done (core) | FSRS scheduling + due cards. Recovery flow polish pending. |
| Feynman Learning Loop | Done (core) | Learn → explain → gap check → reinforce → retest. |

---

## 6. Known gaps that stay open (by design)

- Neon AI Gateway needs prepaid credits; until then users bring their own key.
- Realtime proven by script but not wired into UI.
- `hello` function and Neon Auth not used by app.
- PPT, old DOC, images, audio not readable; OCR off.
- Uploads stop at 4 MB per request.
- GitHub auto-deploy not connected (CLI deploys).
- 4 MB PDF timing test not run.

---

## 7. Next action

Start Phase A.1: encrypt `User.aiApiKey` at rest. Implement `src/lib/crypto.ts`, update schema, study.ts write path, provider.ts read path. Then run build and db:push.

---

## 8. Change log

- 28 Dec 2026: created audit document. Completed Phase A (A.1 encryption, A.2 rate limits, A.3 account delete). Verified encryption end to end.
- 28 Dec 2026: Phase B scaffolded: better-auth installed, schema (Session/Account/Verification), config + route handler. Pending: GOOGLE_CLIENT_ID/SECRET, BETTER_AUTH_SECRET, email sender. Not switched yet (cookie auth still active).
- 28 Dec 2026: Phase C scaffolded: stripe installed, Subscription model, checkout + webhook routes. Pending: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_MONTHLY/YEARLY.
- 28 Dec 2026: Phase D scaffolded: inngest installed, client + serve route + hello function. Pending: INNGEST_EVENT_KEY, INNGEST_SIGNING_KEY, pipeline split.
- 28 Dec 2026: Phase E implemented: pgvector extension enabled, Chunk.embedding column + HNSW index, blended retrieval in retrieve.ts, embedding helper, backfill script. Inactive without OPENAI_API_KEY.
---

## 9. Setup needed to activate phases B-E

Add these to `.env` (and to Vercel env vars) when you have the keys:

Phase B (Better Auth + Google + email):
- `BETTER_AUTH_SECRET` (long random string)
- `BETTER_AUTH_URL` (e.g. https://recall-blue-beta.vercel.app)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Google Cloud Console OAuth)
- `RESEND_API_KEY` (or SMTP creds) for verify/reset emails

Phase C (Stripe):
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`
- `NEXT_PUBLIC_APP_URL`

Phase D (Inngest):
- `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`

Phase E (pgvector) — already active on the DB. Needs for embeddings:
- `OPENAI_API_KEY` (used by `src/lib/ai/embeddings.ts` and the backfill script)

Run after adding OPENAI_API_KEY:
- `node scripts/backfill-embeddings.mjs`

Production DB: re-run the manual column/table additions on the production database
before deploying (the new User columns, Session/Account/Verification/Subscription
tables, Chunk.embedding column + HNSW index). The Vercel deploy uses the same
Neon project, so the production DB already has these from the commands run above.
