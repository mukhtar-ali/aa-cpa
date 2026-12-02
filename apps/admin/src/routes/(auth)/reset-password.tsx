import { createFileRoute } from '@tanstack/react-router'
import { ResetPassword } from '@/features/auth/reset-password'
import { resetPasswordSearchSchema } from '@/features/auth/reset-password-search'

export const Route = createFileRoute('/(auth)/reset-password')({
  validateSearch: resetPasswordSearchSchema,
  component: ResetPassword,
})
