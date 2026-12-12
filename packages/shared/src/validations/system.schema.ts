import { z } from 'zod';

const message = z.string().trim().max(500).default('');

/** Maintenance mode as the admin saves it (feature 005, Story 4). `endsAt` is an ISO date-time, or null for "until switched off". */
export const MaintenanceSettingsSchema = z
    .object({
        enabled: z.boolean(),
        messageAr: message,
        messageEn: message,
        endsAt: z.iso.datetime({ offset: true }).nullable().default(null),
    })
    .superRefine((value, ctx) => {
        if (value.enabled && value.endsAt && Date.parse(value.endsAt) <= Date.now()) {
            ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'The end time must be in the future' });
        }
    });

/** What the website asks for: `enabled` is already false once the end time has passed. */
export const MaintenancePublicSchema = z.object({
    enabled: z.boolean(),
    message: z.string(),
    endsAt: z.string().nullable(),
});

/** Greetings for lead follow-up (Story 6). `{name}` and `{service}` are filled in by the leads screen. */
export const FollowUpTemplatesSchema = z.object({
    whatsappAr: z.string().trim().max(1000),
    whatsappEn: z.string().trim().max(1000),
    emailSubjectAr: z.string().trim().max(200),
    emailSubjectEn: z.string().trim().max(200),
    emailBodyAr: z.string().trim().max(2000),
    emailBodyEn: z.string().trim().max(2000),
});

export const RefreshResultSchema = z.object({
    ok: z.boolean(),
    deliveredAt: z.string().optional(),
    error: z.string().optional(),
});

export type MaintenanceSettingsModel = z.infer<typeof MaintenanceSettingsSchema>;
export type MaintenancePublicModel = z.infer<typeof MaintenancePublicSchema>;
export type FollowUpTemplatesModel = z.infer<typeof FollowUpTemplatesSchema>;
export type RefreshResultModel = z.infer<typeof RefreshResultSchema>;

export interface SystemSettingsViewModel {
    maintenance: {
        enabled: boolean;
        messageAr: string;
        messageEn: string;
        endsAt: string | null;
        /** The end time has passed: the website is back although the switch was left on. */
        ended: boolean;
        changedAt: string | null;
    };
}
