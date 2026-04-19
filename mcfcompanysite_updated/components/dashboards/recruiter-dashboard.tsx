import * as React from 'react';
import RecruitingWorkspacePage from '@/app/(dashboard)/recruiting/page';

export function RecruiterDashboard({ user, counts }: { user?: any, counts?: any }) {
    // The Recruiter Dashboard renders the full pipeline view.
    return <RecruitingWorkspacePage />;
}
