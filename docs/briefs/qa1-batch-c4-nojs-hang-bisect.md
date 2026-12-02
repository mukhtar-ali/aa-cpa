# Follow-up: stop tracing, bisect the no-JS hang and fix it

Same rules as before (no `source`/`nvm`/`bash -c`, no ports 3000–3002, do not commit). Your trace showed the POST stalls
in the HTML render before `onShellReady`, around `useActionState`. Stop tracing Next internals — bisect instead, with a
short timeout on every run (POST must answer in < 5 s, else count it as "hangs"), and keep each experiment small:

1. In `apps/web/src/components/ContactForm.tsx:51` the action is re-bound on every render:
   `useActionState(submitContactAction.bind(null, lang), INITIAL_STATE)`. React matches the posted form state to the
   action by identity; a fresh bound function on every render is the first suspect. Try: pass `lang` as a hidden input
   (or a module-level/`useMemo`-stable action) and an action with the plain `(prevState, formData)` signature; give
   `useActionState` the page URL as its third argument (permalink).
2. If it still hangs, remove in turn: `useHumanCheck()` / the Turnstile component, `usePathname()`, the analytics
   effect, and the `startedAt` value computed during render — re-test after each.
3. Apply the fix to every form that has the same pattern (contact, quote popup, estimator quote, job application).

Done when: the no-JS POST answers in < 2 s (invalid → typed values kept + field marked; valid → success message), with a
Playwright e2e test (`javaScriptEnabled: false`, navigation timeout 10 s) for the contact form and the job application.
Gates, nothing in the background: `pnpm --filter @repo/web check-types`, `pnpm --filter @repo/web test -- --maxWorkers=2
src/actions`. Report the cause in one paragraph, files changed, the two summary lines. If 20 minutes pass without a
fix, stop and report what each experiment showed.
