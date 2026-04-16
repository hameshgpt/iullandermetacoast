import * as React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

interface ActionCardProps {
    title: string;
    count: number;
    href: string;
    urgency?: 'high' | 'medium' | 'low';
}

export function ActionCard({ title, count, href, urgency = 'medium' }: ActionCardProps) {
    const urgencyConfig = {
        high: {
            bg: 'bg-white border-slate-100/80 hover:bg-slate-50/80',
            dot: 'bg-rose-500',
            text: 'text-slate-900',
            iconColor: 'text-rose-600',
            buttonText: 'Resolve Blockers'
        },
        medium: {
            bg: 'bg-white border-slate-100/80 hover:bg-slate-50/80',
            dot: 'bg-amber-400',
            text: 'text-slate-900',
            iconColor: 'text-amber-600',
            buttonText: 'Review Items'
        },
        low: {
            bg: 'bg-white border-slate-100/80 hover:bg-slate-50/80',
            dot: 'bg-slate-300',
            text: 'text-slate-700',
            iconColor: 'text-slate-400',
            buttonText: 'Acknowledge'
        }
    };

    const config = urgencyConfig[urgency];

    return (
        <Link 
            href={href}
            className={`group rounded-2xl border p-5 flex items-center justify-between shadow-[0_2px_16px_-6px_rgba(0,0,0,0.03)] ${config.bg} transition-colors cursor-pointer`}
            data-testid="action-card"
        >
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-3">
                    <div className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
                    <h4 className={`text-[14px] font-medium ${config.text} group-hover:text-slate-900 transition-colors`}>{title}</h4>
                </div>
                <div className={`mt-0.5 ml-4.5 flex items-center gap-1.5 text-[12px] font-semibold leading-none ${config.iconColor} opacity-80 group-hover:opacity-100 transition-opacity`}>
                    <span>{config.buttonText}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
            </div>
            <div className={`text-2xl font-semibold tracking-tight ${config.text}`}>
                {count}
            </div>
        </Link>
    );
}
