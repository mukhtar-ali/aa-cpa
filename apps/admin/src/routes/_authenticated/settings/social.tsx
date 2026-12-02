import { createFileRoute, redirect } from '@tanstack/react-router'

// ADM-17: social links are edited in Site Content > Header & footer; this old address opens the settings instead.
export const Route = createFileRoute('/_authenticated/settings/social')({
  beforeLoad: () => {
    throw redirect({ to: '/settings/seo', replace: true })
  },
})
