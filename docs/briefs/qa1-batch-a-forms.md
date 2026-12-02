# Brief: QA round 1, batch A — public forms reject good input, hide errors, and save English as Arabic

Repo: /mnt/e/www/aa-cpa (branch `staging`, large uncommitted working tree — leave other changes alone).
Before any node/pnpm command: `source ~/.nvm/nvm.sh && nvm use 22`.
**Do not commit.** Do not touch files outside the ones this brief needs. Claude reviews `git diff` and reruns the gates.

Forms in scope: contact (`apps/web/src/actions/contact*.ts`, `apps/web/src/components/ContactForm.tsx`), service quote
(`quote*`), estimator quote (`estimator*`), job application (`apply*`), and their API endpoints in `apps/api/src/leads/`
and `apps/api/src/careers/`.

## 1. Blocker — a spaced mobile number makes the form fail

The page validator (`packages/design-system/src/lib/validators.ts`) accepts `055 123 4567`, `055-123-4567` and Arabic-Indic
digits, but the shared server schema `SaudiMobileSchema` (`packages/shared/src/validations/common.schema.ts:26-30`) only
accepts bare digits, so the API rejects the submission and the visitor sees "We could not send this".

Fix: make `SaudiMobileSchema` normalise before it checks — convert Arabic-Indic (٠-٩) and Persian (۰-۹) digits, strip
spaces, dashes, dots and brackets — then apply the existing regex. Store the normalised value. One rule, used by the page,
the server action and the API, so they can never disagree again. Same for every other phone/mobile field that uses it
(job application included).

Tests: shared schema unit tests for `055 123 4567`, `055-123-4567`, `٠٥٥١٢٣٤٥٦٧`, `+966 55 123 4567`, `00966551234567`
(all valid, normalised to digits/`+`) and `12345`, `055 123` (invalid). An API test that `POST /api/contact` with a
spaced number creates the lead.

## 2. Major — errors from the server mark no field

Two mismatches mean a server-side rejection (over-long name or message, some malformed emails) only shows the general
"We could not send this" message:

- `apps/api/src/common/pipes/zod-validation.pipe.ts` returns `{ message, error: ["path: msg", ...] }`, but the web client
  (`apps/web/src/lib/api/client.ts` `apiPost`) reads `errors: [{ field: message }]`. Make the pipe return
  `errors: [{ "<field>": "<message>" }]` (keep `statusCode`, `message`). Check the admin app's API error handling still
  works with the new shape (grep `apps/admin/src` for how it reads validation errors) and adapt it if needed.
- Schema field names differ from form field names (`fullName` vs the form's `name`, possibly others in quote, estimator
  and apply). Map schema paths back to the form's field names in each `*-core.ts` action, for both the action's own
  `safeParse` failures and the API's 400/422 field errors.
- The messages shown must be in the visitor's language. The shared schema messages are English. Show the form's own
  localised message for that field (the dictionary already has per-field messages used by the client-side validation;
  reuse them) rather than the raw schema text.
- Make the page's client-side limits match the server's (name max 100, company 150, message 10–3000, email the same
  rule as `emailValidation`), so most of these are caught before sending.

Tests: unit tests in each `*-core.test.ts` that a 400 with `errors: [{ fullName: ... }]` yields `fieldErrors.name`; a
component test that a server field error is shown on that field and announced (aria-invalid + described-by).

## 3. Major — English submissions are saved as Arabic and get Arabic emails

Cause: `LangMiddleware` (`apps/api/src/common/lang.middleware.ts`) resolves the language and stores it in
`langStorage`, but never sets `req.lang`. The controllers read `req?.lang || 'ar'` (`leads.controller.ts:33,46`,
careers application, `estimator.controller.ts:23`, `dashboard.controller.ts:31`), so everything falls back to Arabic.

Fix: set `(req as any).lang = lang` in the middleware (type it properly with a Request augmentation if there is one, or
add one), and keep `langStorage.run`. Then check every `req?.lang` reader still behaves.

Tests: middleware unit test that `?lang=en` and `Accept-Language: en` set `req.lang = 'en'`; leads service/e2e test
that an English contact submission saves `language: 'en'` and queues the English receipt template
(`lead-ack.en.hbs`); same for a job application (`application-ack.en.hbs`).

## Gates (all must pass; paste the summary lines in your report)

- `pnpm --filter @repo/shared test`, `pnpm --filter @repo/api test`, `pnpm --filter @repo/web test`,
  `pnpm --filter @repo/design-system test`, `pnpm --filter @repo/admin test` if admin was touched
- `pnpm -w turbo run check-types lint`
- `pnpm --filter @repo/api build && pnpm --filter @repo/web build`

## Report

List each file changed with one line on why, the gate results, and anything you could not do. Do not commit.
