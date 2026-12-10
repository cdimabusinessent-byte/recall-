# Recall — build plan

Last update: 10 December 2026.

This plan turns the working app into a paid product. It keeps the parts that
already work. It leaves out the parts that cost work and give no gain yet.

Work goes in order. Finish one phase, check it, then start the next.

---

## Where the app is now

- Lessons, cards, practice, exam mode, the tutor and progress all work.
- Email and password sign-in works. It uses a signed cookie and bcrypt.
- Postgres on Neon holds 12 tables. The app speaks to it over HTTPS port 443.
- Files go to the Neon `uploads` bucket. The project page shows a signed link.
- The AI layer has five providers. It streams answers and falls back to local
  text when no key is set.
- The build passes. The layout works on a phone.
- The code is on GitHub: <https://github.com/cdimabusinessent-byte/recall->.
- There is no live site, no payment, no email, no job queue and no vector search.

## Stack — keep and change

| Layer | Choice | Decision |
| --- | --- | --- |
| Frontend | Next.js 16.5.1, React 19 | Keep. In use. |
| Hosting | Vercel | Keep. Deploy in phase 1. |
| Database | Neon Postgres 18 | Keep. In use over HTTPS port 443. |
| ORM | Prisma 6.19 + `@prisma/adapter-neon` | Keep. Do not swap to Drizzle. |
| Authentication | Better Auth (Prisma adapter) | Add in phase 2. Replaces `src/lib/auth.ts`. |
| Storage | Neon Object Storage | Keep. Skip Cloudflare R2. |
| Vector search | pgvector on Neon | Add in phase 4, after real AI answers work. |
| Background jobs | Inngest | Add in phase 3. |
| AI | Multi-provider | Keep. Already built. |
| Payments | Stripe | Add in phase 2. |

### Not doing, and why

- **Drizzle instead of Prisma.** Prisma already runs on Neon over HTTPS, and
  `scripts/db-push.mjs` exists because `prisma db push` fails on this machine
  (port 5432 is blocked). Drizzle's migration tool wants a TCP connection, so it
  may hit the same block. A swap would rewrite queries in 53 files for lighter
  cold starts that nobody has measured. Not worth it now.
- **Cloudflare R2 instead of Neon Object Storage.** The bucket, the keys and the
  signed links already work. R2 saves on egress cost only. There is no traffic
  yet. Revisit when the bill says so.
- **Neon Auth.** Better Auth covers the same ground and keeps one auth path.

---

## Phase 1 — put it online

**Goal:** a real URL where a stranger can register and study.

1. Make a Vercel project from `cdimabusinessent-byte/recall-`.
2. Add these env vars in Vercel:
   - `DATABASE_URL`
   - `DATABASE_URL_UNPOOLED`
   - `SESSION_SECRET` (long random value)
   - `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`
   - `NEON_AI_GATEWAY_TOKEN`, `NEON_AI_GATEWAY_BASE_URL`
3. Run `npm run db:push` once against the production database.
4. Deploy.
5. Open the live URL. Register, upload one file, finish one lesson, ask the tutor
   one question.

**Done when:** the live site builds, the upload completes, and the tutor answers
on the live URL. Note the real wait time for a 4 MB PDF.

### Status: live (10 Dec 2026)

- URL: <https://recall-blue-beta.vercel.app>
- Project: `recall` in team `cdimabusinessent-byte`, deployed with the Vercel CLI.
- All 9 env vars are set for Production and Preview.
- `npm run db:push` ran clean: "Applied 1 statements", 13 tables.
- Test on the live URL: register worked, a 727-byte `.txt` upload built 4 lessons
  from 10 source sentences, one lesson was finished (+30 XP, badge "First steps"),
  and the tutor answered from the uploaded text.
- The AI Gateway on this Neon account still returns 403 (plan has no credits), so
  the live app runs in local mode: source-quoted answers, no AI explanations.
- Not done yet: a 4 MB PDF timing test; GitHub auto-deploy on push (`vercel git
  connect` failed, so each release is a CLI `vercel deploy --prod`).

---

## Phase 2 — take money, and make accounts real

**Goal:** a user can pay, reset a password, and log in with Google.

### 2a. Stripe

1. Add Stripe products: Free, Monthly, Yearly.
2. Add a `Subscription` table: user, plan, status, period end, Stripe ids.
3. Add a checkout route and a billing page.
4. Add the webhook for `checkout.session.completed`,
   `customer.subscription.updated` and `customer.subscription.deleted`.
5. Add limits: free plan gets N projects and M tutor messages per day. Paid plan
   gets more.

**Done when:** a Stripe test card upgrades the account, the limit lifts, and a
cancelled subscription drops it again.

### 2b. Better Auth on the Prisma adapter

1. Install Better Auth. Point it at Prisma, not Drizzle.
2. Turn on: email and password, email verification, password reset, Google login.
3. Move the two test accounts.
4. Delete the cookie code in `src/lib/auth.ts`. Keep one auth path.
5. Add the email sender for the verify and reset mails.

**Done when:** sign-up, verify, reset, Google login and logout all work on the
live site, and the old cookie code is gone.

### 2c. Security work

1. **Encrypt `User.aiApiKey` at rest.** It is plain text today. Add a column for
   the encryption version, and use `SESSION_SECRET` or a new `KEY_SECRET` as the
   key.
2. Add rate limits on login, register, upload and tutor.
3. Add account delete: remove the rows, and delete the files in the bucket.

**Done when:** a key read straight from the database is ciphertext, and a script
shows the account delete removes both rows and objects.

---

## Phase 3 — stop long uploads from dying

**Goal:** a big file never leaves a project stuck at "processing".

Today `src/lib/pipeline.ts` reads the file and builds the curriculum inside the
upload request. A Vercel function has a time limit. One slow PDF kills the job.

1. Add Inngest. Add the key to Vercel.
2. Split the pipeline into steps: extract, chunk, plan modules, write lessons,
   write cards, write questions.
3. Save a status and an error on the project after each step.
4. Retry a failed step. Show "Retry" on the project page.
5. Delete the polling code when the status updates arrive.

**Done when:** a 4 MB PDF finishes on the live site, a forced failure retries, and
the project page shows the true state.

---

## Phase 4 — better answers from big files

**Goal:** the tutor finds the right passage, not just the words you typed.

Retrieval now (`src/lib/ai/retrieve.ts`) counts keyword hits in at most 400
chunks. It misses synonyms.

1. Turn on the `vector` extension on the Neon branch.
2. Add `Chunk.embedding` (`vector(1536)` or `vector(3072)`).
3. At upload, make one embedding call per chunk. Add the cost to the plan limit.
4. Add an HNSW index.
5. Backfill the chunks already stored.
6. Rank by vector distance, then blend with the keyword score. Keep the keyword
   score as the fallback when a user has no embedding key.

**Done when:** a question that uses different words from the file still returns
the right passage, and the old project answers with the backfill.

---

## Phase 5 — launch readiness

**Goal:** you can run this as a business, and fix a problem at 2 a.m.

1. **CI:** a GitHub action that runs `npm run build` on each pull request.
2. **Backups:** a Neon schedule, plus a note on how to restore one.
3. **Monitoring:** Vercel logs, an uptime check on `/login`, and an error tracker.
4. **Staging:** a second Neon branch and a Vercel preview for test data.
5. **Legal:** Terms, Privacy Policy, a cookie note, and a refund rule.
6. **Admin:** a small page for users, plans, usage and failed jobs.
7. **Email:** a sending domain with SPF and DKIM.
8. **Domain:** point the real domain at Vercel.

**Done when:** a broken deploy is caught by CI, a restore has been tried once on
a scratch branch, and a test user can read the Terms and the Privacy Policy.

---

## Known gaps that stay open

- Neon AI Gateway needs prepaid credits. Until then, users bring their own key.
- Realtime is proven by `scripts/check-realtime.mjs` but not wired into the UI.
- The `hello` function and Neon Auth are not used by the app.
- PowerPoint, old `.doc`, images and audio cannot be read. OCR is off.
- Uploads stop at 4 MB per request.
