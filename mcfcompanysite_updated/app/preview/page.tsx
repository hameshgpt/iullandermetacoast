import { AdminDashboard } from '@/components/dashboards/admin-dashboard';

const mockData = {
    kpi_summary: {
        written_premium: 145000,
        total_agency_gross_commission: 32000,
        total_agency_override: 12500,
        profit_margin_pct: 39.1,
        paid_commission: 8400,
        post_dated_premium: 3500,
        chargeback_count: 0
    },
    queue_summary: {
        needs_review_commissions: 4,
        pending_ops_verification: 2,
        underwriting_referrals: 12,
        post_dated_applications: 1,
        reconciliation_imports: 0
    },
    premium_by_agent: [
        { agent_name: "Jane Sullivan", total: 42000 }
    ],
    admin_metrics: {
        alerts: [],
        top_profit_drivers: [
            { agent_name: "Jane Sullivan", total_premium: 42000, net_override: 4100 },
            { agent_name: "Robert Evans", total_premium: 31000, net_override: 2800 },
        ],
        roster: {
            active_agents: 42,
            users_list: [
                { id: "1", name: "Jane Sullivan", role: "AGENT", status: "ACTIVE", manager_name: "VP Sales" },
                { id: "2", name: "Robert Evans", role: "AGENT", status: "ACTIVE", manager_name: "VP Sales" }
            ]
        },
        recruiting: {
            total_applicants: 154,
            total_contacted_plus_beyond: 80,
            qualified: 40,
            hired: 20,
            awaiting_licensing: 12,
            contracted: 8,
            active: 0
        }
    },
    compact_attribution: {
        top_campaign: { name: "Q1 Meta Direct", premium: 84000 },
        top_carrier: { name: "Mutual of Omaha", premium: 112000 },
        best_combo: { campaign: "Q1 Meta Direct", carrier: "Mutual of Omaha", premium: 61000 }
    }
};

export default function PreviewPage() {
    return (
        <div className="bg-[#fafafb] min-h-screen">
            <AdminDashboard user={{ role: 'ADMIN' }} data={mockData as any} />
        </div>
    );
}
