export type ApplicationDisplayInput = {
    status?: string | null;
    payment_timing?: string | null;
    scheduled_draft_date?: string | Date | null;
};

export function isFuturePostDatedApplication(app: ApplicationDisplayInput): boolean {
    if (app.payment_timing !== 'POST_DATED') return false;
    if (!app.scheduled_draft_date) return false;

    const draftDate = new Date(app.scheduled_draft_date);
    const today = new Date();

    draftDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    return draftDate > today;
}

export function getApplicationDisplayStatus(app: ApplicationDisplayInput): string {
    return isFuturePostDatedApplication(app) ? 'POST DATED' : (app.status || 'UNKNOWN');
}

export function getApplicationDisplayBadgeVariant(app: ApplicationDisplayInput): 'active' | 'issue' | 'info' | 'pending' {
    if (isFuturePostDatedApplication(app)) return 'pending';
    if (app.status === 'APPROVED') return 'active';
    if (app.status === 'DECLINED') return 'issue';
    if (app.status === 'SUBMITTED') return 'info';
    return 'pending';
}
