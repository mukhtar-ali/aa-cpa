import { endpoint, type RoleFormModel, type RoleViewModel, type UpdateRoleModel } from '@repo/shared'
import { api } from './api'

export const getRoles = async () => (await api.get<RoleViewModel[]>(endpoint.roles.base)).data
export const createRole = async (data: RoleFormModel) => (await api.post<{ id: string }>(endpoint.roles.base, data)).data
export const updateRole = async (id: string, data: UpdateRoleModel) => (await api.put(`${endpoint.roles.base}/${id}`, data)).data
export const deleteRole = async (id: string) => (await api.delete(`${endpoint.roles.base}/${id}`)).data
export const setUserRole = async (userId: string, roleId: string) =>
  (await api.put(`${endpoint.roles.users}/${userId}/role`, { roleId })).data
