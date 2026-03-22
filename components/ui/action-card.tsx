import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, AlertCircle, Clock, CheckCircle2 } from 'lucide-react';

interface ActionCardProps {
    title: string;
    count: number;
    href: string;
    urgency?: 'high' | 'medium' | 'low';
}

export function ActionCard({ title, count, href, urgency = 'medium' }: ActionCardProps) {
    const urgencyConfig = {
        high: {
            bg: 'bg-red-50 border-red-200 hover:bg-red-100',
            text: 'text-red-900',
            iconColor: 'text-red-600',
            Icon: AlertCircle,
            buttonText: 'Resolve Blockers'
        },
        medium: {
            bg: 'bg-amber-50 border-amber-200 hover:bg-amber-100',
            text: 'text-amber-900',
            iconColor: 'text-amber-600',
            Icon: Clock,
            buttonText: 'Review Items'
        },
        low: {
            bg: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100',
            text: 'text-emerald-900',
            iconColor: 'text-emerald-600',
            Icon: CheckCircle2,
            buttonText: 'Acknowledge'
        }
    };

    const config = urgencyConfig[urgency];
    const { Icon } = config;

    return (
        <Link 
            href={href}
            className={`group rounded-xl border p-5 flex flex-col justify-between ${config.bg} transition-all hover:shadow-md cursor-pointer relative overflow-hidden`}
            data-testid="action-card"
        >
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                    <div className={`p-2 bg-white/80 rounded-lg shadow-sm border border-black/5 ${config.iconColor}`}>
                        <Icon className="w-5 h-5" />
                    </div>
                    <div>
                        <h4 className={`font-bold text-lg ${config.text} group-hover:underline`}>{title}</h4>
                    </div>
                </div>
                <div className={`text-3xl font-black ${config.text}`}>
                    {count}
                </div>
            </div>
            
            <div className={`mt-4 flex items-center gap-2 text-sm font-bold ${config.iconColor} opacity-90 group-hover:opacity-100 transition-opacity`}>
                <span>{config.buttonText}</span>
                <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
            </div>
        </Link>
    );
}
