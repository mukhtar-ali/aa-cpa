export interface RecentApplicationRow {
    id: string;
    fullName?: string | null;
    createdAt: Date;
    job?: { translations?: { title: string }[] } | null;
}

/** One line of the dashboard's recent activity for a job application: the applicant's name and the job (ADM-36). */
export function applicationActivityItem(application: RecentApplicationRow) {
    return {
        id: application.id,
        type: 'application' as const,
        label: application.fullName?.trim() || 'Applicant',
        subLabel: application.job?.translations?.[0]?.title ?? 'a job posting',
        createdAt: application.createdAt.toISOString(),
    };
}
