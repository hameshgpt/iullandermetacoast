import { Trophy } from 'lucide-react';

export function TopProducerCard({ agent, title = "Top Producer" }: { agent: any, title?: string }) {
    if (!agent) return null;
    return (
        <div className="bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl p-[1px] shadow-sm transform hover:scale-[1.01] transition-transform">
            <div className="bg-white rounded-[11px] p-5 h-full flex flex-col relative overflow-hidden">
                <div className="absolute -top-6 -right-6 w-24 h-24 bg-gradient-to-bl from-amber-100/50 to-transparent rounded-full pointer-events-none"></div>
                
                <h3 className="text-[10px] font-black uppercase tracking-widest text-amber-600 mb-4 flex items-center gap-1">
                    <Trophy className="w-3 h-3" />
                    {title}
                </h3>
                
                <div className="flex-1 flex flex-col justify-center">
                    <div className="text-xl font-black text-slate-800 tracking-tight leading-none mb-1 line-clamp-1">
                        {agent.agent_name}
                    </div>
                    <div className="text-xs font-bold text-slate-500 mb-2">
                        {agent.quality_score ? `Quality Score: ${agent.quality_score}` : 'In Performance'}
                    </div>
                    <div className="inline-flex items-center px-2 py-1 bg-amber-50 text-amber-700 text-xs font-bold rounded-md border border-amber-200/50 w-fit">
                        ${Number(agent.placed_premium || agent.total || 0).toLocaleString()} Placed Vol
                    </div>
                </div>
            </div>
        </div>
    );
}
