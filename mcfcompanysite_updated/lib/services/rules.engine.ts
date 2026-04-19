import { AppUser } from '../db/with-db-session';

/**
 * Valid allowed sequence of recruiting stages.
 * NEW -> CONTACTED -> QUALIFIED -> INTERVIEW -> HIRED -> AWAITING_LICENSING -> CONTRACTED -> ACTIVE
 * REJECTED can happen at any time.
 */
export const RECRUITING_STAGES = [
    'NEW',
    'CONTACTED',
    'QUALIFIED',
    'INTERVIEW',
    'HIRED',
    'AWAITING_LICENSING',
    'CONTRACTED',
    'ACTIVE',
    'REJECTED'
];

export const RecruitingGuard = {
    canAdvanceStage(currentStage: string, nextStage: string): boolean {
        // Rejected can be a destination from anywhere
        if (nextStage === 'REJECTED') return true;
        // Identity state doesn't need transition
        if (currentStage === nextStage) return true;

        const currentIndex = RECRUITING_STAGES.indexOf(currentStage);
        const nextIndex = RECRUITING_STAGES.indexOf(nextStage);

        // Unknown stages fail
        if (currentIndex === -1 || nextIndex === -1) return false;

        // Active should only be reached via conversion explicitly
        if (nextStage === 'ACTIVE' && currentStage !== 'CONTRACTED') return false;

        // Normal flow: you cannot skip backward (unless from rejected) or skip mandatory steps
        // Strict forward progression without skipping? 
        // User said: "NEW -> HIRED should fail", "CONTACTED -> CONTRACTED should fail".
        // Let's enforce that nextStage must be strictly greater than currentStage
        if (nextIndex <= currentIndex && currentStage !== 'REJECTED') {
            return false;
        }

        // Specific constraints based on user comments:
        // "candidate cannot move to HIRED unless previously QUALIFIED"
        // (If strictly moving, they shouldn't skip from NEW to HIRED)
        if (nextStage === 'HIRED' && currentStage !== 'QUALIFIED' && currentStage !== 'INTERVIEW') {
            return false;
        }

        // "candidate cannot move to CONTRACTED unless HIRED or AWAITING_LICENSING first"
        if (nextStage === 'CONTRACTED' && currentStage !== 'HIRED' && currentStage !== 'AWAITING_LICENSING') {
            return false;
        }

        // Must hit contacted before qualified
        if (nextStage === 'QUALIFIED' && currentStage !== 'CONTACTED') {
            return false;
        }

        return true;
    }
};

export const UserGuard = {
    /**
     * Prevent disabled users from performing restricted actions
     */
    canMutateRecords(user: AppUser | { is_active?: boolean }): boolean {
        // If we don't have the explicit flag loaded (e.g. basic AppUser), default to checking actual implementation.
        // The requireUser() layer will block login for disabled users.
        // We can add the explicit check if is_active is mapped.
        if ('is_active' in user && user.is_active === false) {
            return false;
        }
        return true;
    }
};
