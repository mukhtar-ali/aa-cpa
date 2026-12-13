import { isAxiosError } from 'axios'

/**
 * Did the API refuse the sign-in itself? Only then is the session dropped. A busy API (429), a server error or a lost
 * connection says nothing about the session, so the person stays signed in and can try again.
 */
export function isSessionRejected(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 401
}
