import { Trophy } from 'lucide-react';

export function TopProducerCard({ agent, title = "Top Producer" }: { agent: any, title?: string }) {
    if (!agent) return null;
    const agentName = agent.agent_name || (agent.first_name ? `${agent.first_name} ${agent.last_name}` : 'Unknown Agent');
    return (
        <div className="bg-transparent sys-tbl-shell border border-amber-200/50 border-dashed rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-100/40 rounded-full pointer-events-none group-hover:scale-110 transition-transform duration-500"></div>
            
            <h3 className="text-[11px] font-medium tracking-widest text-amber-600/80 mb-3 flex items-center gap-1.5 uppercase">
                <Trophy className="w-3.5 h-3.5" />
                {title}
            </h3>
            
            <div className="flex flex-col justify-center relative z-10">
                <div className="text-[20px] font-medium text-slate-800 tracking-tight leading-none mb-2 line-clamp-1 group-hover:text-amber-700 transition-colors">
                    {agentName}
                </div>
                <div className="text-[13px] font-medium text-slate-500">
                    ${Number(agent.total || agent.written_premium || agent.placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} Premium
                </div>
            </div>
        </div>
    );
}
