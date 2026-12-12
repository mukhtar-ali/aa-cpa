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

const template = (max: number) => z.string().trim().min(1, 'This text is required').max(max);

/** Greetings for lead follow-up (Story 6). `{name}` and `{service}` are filled in by the leads screen. */
export const FollowUpTemplatesSchema = z.object({
    whatsappAr: template(1000),
    whatsappEn: template(1000),
    emailSubjectAr: template(200),
    emailSubjectEn: template(200),
    emailBodyAr: template(2000),
    emailBodyEn: template(2000),
});

/** Used until someone saves their own. */
export const DEFAULT_FOLLOW_UP_TEMPLATES: z.infer<typeof FollowUpTemplatesSchema> = {
    whatsappAr: 'مرحباً {name}، معك فريق عبدالرحمن الشبيبشيري للاستشارات المهنية بخصوص طلبكم حول {service}.',
    whatsappEn: 'Hello {name}, this is Abdulrahman AlShubayshiri Professional Consulting, following up on your request about {service}.',
    emailSubjectAr: 'بخصوص طلبكم حول {service}',
    emailSubjectEn: 'Your request about {service}',
    emailBodyAr: 'مرحباً {name}،\n\nشكراً لتواصلكم معنا بخصوص {service}. يسعدنا تحديد موعد مناسب لمناقشة التفاصيل.\n\nمع خالص التحية،',
    emailBodyEn: 'Hello {name},\n\nThank you for contacting us about {service}. We would be glad to arrange a time to discuss the details.\n\nKind regards,',
};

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
