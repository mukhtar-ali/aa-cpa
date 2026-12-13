# Admin access token out of `localStorage` (deferred, 2026-12-13)

Found in the full security review of 2026-12-13. Not exploitable today: no XSS sink was found in `apps/admin`. It is
defence in depth: if an XSS ever appears, a token in `localStorage` can be stolen, while one held in memory with the
refresh in an httpOnly cookie cannot be read by script.

**Where it is:** `apps/admin/src/stores/auth-store.ts` stores the access token under `admin_access_token` and the user
profile under another key, both in `localStorage`.

**Why it was not done in the review:** it is a feature-sized change, not a tweak. An agent investigated and stopped.

## What it would take

1. **Session restore before the route guard.** `apps/admin/src/routes/_authenticated/route.tsx` `beforeLoad` redirects to
   sign-in whenever the store has no token. With an in-memory token every page load starts without one. Add a
   `bootstrapSession()` that calls `/api/auth/refresh` (including its CSRF token fetch) and waits for the result
   before the guard decides.
2. **Sign-in flows.** `sign-in.tsx`, `user-auth-form.tsx`, the reset-password form and the session-expired dialog all
   write the token to the store. Check each.
3. **Expired-session redirect (`26e4bf3`).** `handleUnauthorized` in `apps/admin/src/lib/api.ts` calls `reset()` and
   redirects, and `sessionGate` interacts with `/sign-in`. A failed refresh on load must still land on the
   expired-session sign-in URL, and `beforeLoad` must not loop with the 401 interceptor.
4. **Playwright specs.** `05-admin-news-careers`, `13-admin-leads-privacy` and `19-admin-system-controls` read
   `localStorage.getItem('admin_access_token')` directly: change them to get a bearer token from the login API.
   `01-auth`, `11-permissions` and `22-admin-arabic` call `localStorage.clear()` and probably assume the stored token
   is the session. Run the whole Playwright suite.
5. **Unit tests.** Many vitest specs seed or mock the auth store.
6. **Cookie flags and CORS.** Restoring from the refresh cookie depends on its `SameSite` and `Secure` flags and on CORS
   between the admin and API origins in each environment. Check on staging before production.

## Suggested order

`bootstrapSession()` first, then drop `ACCESS_TOKEN_KEY` from the store (keep only the non-sensitive user cache), then
update the three e2e specs, then the full e2e run on staging.

## Also deferred from the same review

- Add `url` and `pdfUrl` to `LINK_KEYS` in `packages/shared/src/utils/url.ts` so unsafe links in those fields are
  refused when saved. The website already filters them when rendering (`safeLink`, `safeHref`), so this is a second
  layer.
