import Link from 'next/link';
import {
  ArrowLeft,
  BadgeDollarSign,
  CheckCircle2,
  Database,
  FlaskConical,
  LayoutDashboard,
  PhoneCall,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const metrics = [
  { label: 'Written Premium', value: money.format(148250), change: '+12.4%', icon: TrendingUp },
  { label: 'Agency Gross', value: money.format(62740), change: '+8.1%', icon: BadgeDollarSign },
  { label: 'Agent Pay', value: money.format(28410), change: '+10.7%', icon: Users },
  { label: 'Qualified Calls', value: '438', change: '+16.2%', icon: PhoneCall },
];

const recentDeals = [
  { client: 'Sample Client A', agent: 'Anthony', carrier: 'Americo', premium: '$94.20', status: 'Submitted' },
  { client: 'Sample Client B', agent: 'Frantz', carrier: 'TruStage', premium: '$72.15', status: 'Approved' },
  { client: 'Sample Client C', agent: 'Miguel', carrier: 'Corebridge', premium: '$118.40', status: 'Pending' },
  { client: 'Sample Client D', agent: 'Ryan', carrier: 'American Amicable', premium: '$86.75', status: 'Issued' },
];

const agents = [
  { name: 'Anthony', deals: 22, ap: '$28,640' },
  { name: 'Frantz', deals: 19, ap: '$24,980' },
  { name: 'Miguel', deals: 17, ap: '$21,450' },
  { name: 'Ryan', deals: 15, ap: '$18,920' },
];

export const metadata = {
  title: 'CRM Sandbox Preview',
  description: 'Database-free visual preview of the Life Republic CRM sandbox.',
  robots: { index: false, follow: false },
};

export default function SandboxPreviewPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="border-b border-blue-400/20 bg-blue-600/10 px-5 py-3 text-center text-xs font-black tracking-[0.2em] text-blue-200">
        VISUAL MOCKUP ONLY — FAKE DATA — NO DATABASE CONNECTION
      </div>

      <div className="mx-auto max-w-[1500px] px-5 py-8 md:px-8 lg:px-12">
        <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Link href="/" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-400 transition hover:text-white">
              <ArrowLeft className="h-4 w-4" /> Back to public website
            </Link>
            <div className="flex items-center gap-3">
              <div className="rounded-2xl border border-blue-400/20 bg-blue-500/10 p-3 text-blue-300">
                <LayoutDashboard className="h-7 w-7" />
              </div>
              <div>
                <h1 className="text-3xl font-black tracking-tight md:text-4xl">Life Republic CRM Sandbox</h1>
                <p className="mt-1 text-slate-400">Safe visual preview of the admin dashboard using sample data.</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-4 py-2 text-sm font-bold text-emerald-300">
              <ShieldCheck className="h-4 w-4" /> Production isolated
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-500/10 px-4 py-2 text-sm font-bold text-amber-200">
              <Database className="h-4 w-4" /> No database attached
            </span>
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(({ label, value, change, icon: Icon }) => (
            <article key={label} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/10">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.14em] text-slate-500">{label}</p>
                  <p className="mt-3 text-3xl font-black text-white">{value}</p>
                </div>
                <div className="rounded-2xl bg-blue-500/10 p-3 text-blue-300">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-5 text-sm font-bold text-emerald-300">{change} <span className="font-medium text-slate-500">vs. prior period</span></p>
            </article>
          ))}
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <article className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04]">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
              <div>
                <h2 className="text-xl font-black">Recent Deals</h2>
                <p className="mt-1 text-sm text-slate-500">Sample policy submissions for layout testing.</p>
              </div>
              <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-black uppercase tracking-wider text-blue-300">Mock Data</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead className="bg-black/20 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Client</th>
                    <th className="px-6 py-4">Agent</th>
                    <th className="px-6 py-4">Carrier</th>
                    <th className="px-6 py-4">Premium</th>
                    <th className="px-6 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {recentDeals.map((deal) => (
                    <tr key={deal.client} className="transition hover:bg-white/[0.03]">
                      <td className="px-6 py-5 font-bold text-white">{deal.client}</td>
                      <td className="px-6 py-5 text-slate-300">{deal.agent}</td>
                      <td className="px-6 py-5 text-slate-300">{deal.carrier}</td>
                      <td className="px-6 py-5 font-bold text-white">{deal.premium}</td>
                      <td className="px-6 py-5">
                        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" /> {deal.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black">Agent Leaderboard</h2>
                <p className="mt-1 text-sm text-slate-500">Sample weekly production.</p>
              </div>
              <Users className="h-6 w-6 text-blue-300" />
            </div>
            <div className="space-y-3">
              {agents.map((agent, index) => (
                <div key={agent.name} className="flex items-center justify-between rounded-2xl border border-white/5 bg-black/20 px-4 py-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 font-black text-blue-300">{index + 1}</div>
                    <div>
                      <p className="font-black text-white">{agent.name}</p>
                      <p className="text-sm text-slate-500">{agent.deals} deals</p>
                    </div>
                  </div>
                  <p className="font-black text-white">{agent.ap}</p>
                </div>
              ))}
            </div>
          </article>
        </section>

        <section className="mt-6 rounded-3xl border border-blue-400/20 bg-blue-500/10 p-6 md:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-blue-400/10 p-3 text-blue-200">
                <FlaskConical className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-black text-white">Safe first-stage preview</h2>
                <p className="mt-2 max-w-3xl leading-7 text-blue-100/70">
                  This page is intentionally disconnected from PostgreSQL, S3, email, Nextiva, carrier systems, and production credentials. It lets you review the visual direction before a separate test database is created.
                </p>
              </div>
            </div>
            <div className="shrink-0 rounded-2xl border border-blue-300/20 bg-slate-950/50 px-5 py-4 text-sm font-bold text-blue-100">
              Preview route: <span className="font-mono text-white">/sandbox-preview</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
