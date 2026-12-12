import { z } from 'zod';
import { emailValidation } from './base.schema';

export const fullNameValidation = z
    .string()
    .min(3, 'Full name must be at least 3 characters')
    .max(100, 'Full name is too long');

export const AddUserToAdminPortalSchema = z.object({
    fullName: fullNameValidation,
    email: emailValidation,
    roleId: z.string().min(1, 'Choose a role'),
});

export const SetUserActiveSchema = z.object({
    isActive: z.boolean(),
});
