// Shared repository SQL rules unifying strict domain requirements
export function buildEligibleAgentClause(alias: string = 'a'): string {
    return `${alias}.is_eligible_for_ranking = true AND ${alias}.status != 'CANCELLED'`;
}
