import { endpoint } from '@repo/shared'
import { api } from './api'

export type StaffMember = { id: string; name: string }

/** Active staff who can see the area's items: the people an enquiry or application can be assigned to. */
export async function getAssignableStaff(area: 'leads' | 'applications') {
  const res = await api.get<StaffMember[]>(endpoint.admin.staff, { params: { for: area } })
  return res.data
}
