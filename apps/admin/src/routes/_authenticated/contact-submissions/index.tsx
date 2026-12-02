import { createFileRoute, redirect } from '@tanstack/react-router'

// Contact requests are leads now; old bookmarks land on that page.
export const Route = createFileRoute('/_authenticated/contact-submissions/')({
  beforeLoad: () => {
    throw redirect({ to: '/leads' })
  },
})
