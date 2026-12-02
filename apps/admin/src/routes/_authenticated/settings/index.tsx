import { createFileRoute, redirect } from '@tanstack/react-router'

// ADM-17: General Info had no effect on the website (contact details live in Site Content > Header & footer), so the
// screen is gone; /settings opens the first remaining settings page.
export const Route = createFileRoute('/_authenticated/settings/')({
  beforeLoad: () => {
    throw redirect({ to: '/settings/seo', replace: true })
  },
})
