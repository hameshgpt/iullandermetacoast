// Shared repository SQL rules unifying strict domain requirements
export function buildEligibleAgentClause(alias: string = 'a'): string {
    return `(
        ${alias}.is_eligible_for_ranking = true
        OR (
            ${alias}.payment_timing = 'POST_DATED'
            AND ${alias}.scheduled_draft_date IS NOT NULL
            AND ${alias}.scheduled_draft_date <= CURRENT_DATE
            AND ${alias}.status = 'APPROVED'
        )
    ) AND ${alias}.status != 'CANCELLED'`;
}
