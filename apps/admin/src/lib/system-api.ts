import { endpoint, type FollowUpTemplatesModel, type MaintenanceSettingsModel, type RefreshResultModel, type SystemSettingsViewModel } from '@repo/shared'
import { api } from './api'

export const getSystemSettings = async () => (await api.get<SystemSettingsViewModel>(endpoint.adminSystem.settings)).data
export const saveMaintenance = async (data: MaintenanceSettingsModel) => (await api.put(endpoint.adminSystem.maintenance, data)).data
export const refreshSite = async () => (await api.post<RefreshResultModel>(endpoint.adminSystem.refresh)).data
export const getFollowUpTemplates = async () => (await api.get<FollowUpTemplatesModel>(endpoint.adminSystem.followUpTemplates)).data
export const saveFollowUpTemplates = async (data: FollowUpTemplatesModel) => (await api.put(endpoint.adminSystem.followUpTemplates, data)).data
