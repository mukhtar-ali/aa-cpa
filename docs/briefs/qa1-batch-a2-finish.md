# Brief: finish QA round 1 batch A (the previous run was cut off by a machine restart)

Read `docs/briefs/qa1-batch-a-forms.md` first — that is the task. Same rules: repo /mnt/e/www/aa-cpa, run
`source ~/.nvm/nvm.sh && nvm use 22` before node/pnpm, **do not commit**, leave unrelated uncommitted changes alone.

Already in the working tree from the cut-off run (review it, keep what is right, fix what is not):
- `packages/shared/src/validations/common.schema.ts`: `normalizeMobile` + `SaudiMobileSchema` preprocess.
- `apps/api/src/common/lang.middleware.ts`: sets `req.lang` with an Express `Request` augmentation.
- `apps/api/src/common/pipes/zod-validation.pipe.ts`: adds `errors: [{ field: message }]` (keeps old `error`).
- `apps/web/src/actions/result.ts`: `mapActionFieldErrors` + `toFormResult(res, { lang, fieldMap })`.
- `apps/web/src/actions/contact-core.ts`, `estimator-core.ts`, `apply-core.ts`: field maps.
- `apps/web/src/lib/api/client.ts`: `apiPost` reads both `{field,message}` and `{<field>: message}` entries.

Still to do:
1. `quote-core.ts` (service quote popup) gets the same field mapping. Check the job application API returns its
   validation errors in the same `errors` shape (it uses multipart, possibly not the zod pipe).
2. `mapActionFieldErrors` maps every unknown problem to "required". A too-long name/message/company must show a
   "too long" message, and a too-short message the "too short" one. Decide by the zod issue code (`too_big`,
   `too_small`, `invalid_format`/`invalid_string`), not by regex on English text: pass issue codes through (the pipe can
   add `code` per error, or the action can use `issue.code` directly). Add the missing dictionary labels in both
   languages (Arabic first, same tone as the existing form labels).
3. Client-side limits on the forms must match the server's (name 100, company 150, message 10–3000; email rule the same
   as `emailValidation`).
4. All the tests listed in the original brief (shared schema, middleware, leads/application language + email template,
   action mapping, component showing a server field error with aria-invalid). Also check the admin app still handles the
   new pipe response (grep how `apps/admin/src` reads validation errors).
5. Gates from the original brief, with summary lines in your report.

Report: each file changed with one line on why, gate results, anything not done. Do not commit.
