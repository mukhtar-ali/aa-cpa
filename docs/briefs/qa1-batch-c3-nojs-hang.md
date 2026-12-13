# Brief: forms without JavaScript hang after submit (QA round 1, item 2)

Repo: /mnt/e/www/aa-cpa (branch `staging`). Node 22 is already on PATH: do **not** run `source`, `nvm` or `bash -c`.
Allowed command forms: `pnpm --filter <pkg> test|lint|build|check-types [args]`, `npx …`, `git status|diff …`, `ls`,
`cat`, `grep`, `find`, `sed`, `head`. **Do not commit.** Do not start servers on ports 3000–3002 (another session uses
them); if you need a running site use `next start -p 3025` with `BASE_URL=http://localhost:3011` (Claude's API is
running on 3011 against the local database) — but prefer reading the code and unit/integration tests.

## Problem

With JavaScript disabled, submitting the contact form (`/en/contact`, `submitContactAction` in
`apps/web/src/actions/contact.ts` → `submitContactFormCore` in `contact-core.ts`, form in
`packages/design-system/src/sections/ContactFormLayout/LeadForm.tsx` via `apps/web/src/components/ContactForm.tsx`)
never gets a response:

- A **valid** submission reaches the API (the lead is saved, 201) but the browser's POST never completes.
- An **invalid** one (message "too short") — which never calls the API — gets **no response headers within 25 s**.
- A plain `POST /en/contact` without the `$ACTION_*` fields answers 400 instantly; `GET /en/contact` answers in 50 ms.

So the hang is in the server-action path itself or in re-rendering the page after the action (production build,
`next start`, Next 16.4.6). Reproduce with `node` + `fetch`: GET the page, copy every hidden input of the contact form
(`$ACTION_REF_1`, `$ACTION_1:0`, `$ACTION_1:1`, `$ACTION_KEY`, `startedAt`, `landingPath`), add name/mobile/email/
message/consent, wait 3.5 s, POST as multipart to the same URL, and time it. Things to check first: anything in the
action or in the page/layout render that awaits something which never settles on a POST (e.g. a `headers()`/`cookies()`
read inside a cached function, `after()`, a revalidate call to a URL that is not reachable, the human-check/Turnstile
path, an `await` on a never-resolving promise in `submitContactFormCore`, a redirect loop), and whether the other three
forms (quote, estimator, apply) have the same problem.

## Done when

- The no-JS POST answers within 2 s: invalid → the page re-renders with the typed values and the field marked;
  valid → the success message.
- A Playwright e2e test with `javaScriptEnabled: false` covers both cases for the contact form (and one form more if
  the cause is shared), and would have caught this hang (use a short navigation timeout).
- Gates, in order, nothing left in the background: `pnpm --filter @repo/web check-types`,
  `pnpm --filter @repo/web test -- --maxWorkers=2 src/actions`. Report the cause in one paragraph, the files changed,
  and the two summary lines.
