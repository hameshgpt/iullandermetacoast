'use client';

import React from 'react';
import { AlertCircle, Activity, TrendingDown, Users, Briefcase, ServerCrash } from 'lucide-react';

export function BookOverviewCards({ 
    overview, 
    alerts = [], 
    health = { state: 'HEALTHY' }, 
    carriers = [], 
    producers = [], 
    managers = [] 
}: { 
    overview: any, 
    alerts?: any[], 
    health?: any, 
    carriers?: any[], 
    producers?: any[], 
    managers?: any[] 
}) {
    if (!overview) return <div className="animate-pulse h-24 bg-slate-800 rounded-xl"></div>;

    // 1. Alerts
    const openAlerts = alerts.filter(a => ['OPEN', 'ACKNOWLEDGED'].includes(a.status));
    const criticalAlerts = openAlerts.filter(a => a.severity === 'CRITICAL');

    // 2. Worst Persistency Carrier
    let worstPersistencyCarrier: any = null;
    let worstPersistencyVal = 100;
    carriers.forEach(c => {
        const val = Number(c.persistency_60);
        if (val < worstPersistencyVal && val > 0) {
            worstPersistencyVal = val;
            worstPersistencyCarrier = c;
        }
    });

    // 3. Highest Chargeback Producer
    let highestChargebackProducer: any = null;
    let highestChargebackVal = -1;
    producers.forEach(p => {
        const val = Number(p.chargeback_reversal_rate);
        if (val > highestChargebackVal) {
            highestChargebackVal = val;
            highestChargebackProducer = p;
        }
    });

    // 4. Highest Chargeback Manager
    let highestChargebackManager: any = null;
    let highestChargebackManagerVal = -1;
    managers.forEach(m => {
        const val = Number(m.chargeback_reversal_rate);
        if (val > highestChargebackManagerVal) {
            highestChargebackManagerVal = val;
            highestChargebackManager = m;
        }
    });

    const isSystemStale = health.semanticState !== 'Healthy';

    const cards = [
        {
            title: 'Active Alerts',
            value: openAlerts.length,
            subvalue: `${criticalAlerts.length} Critical`,
            icon: AlertCircle,
            color: criticalAlerts.length > 0 ? 'text-red-600' : 'text-blue-600',
            bg: criticalAlerts.length > 0 ? 'bg-rose-900/30' : 'bg-blue-50',
            border: criticalAlerts.length > 0 ? 'border-red-100' : 'border-blue-100'
        },
        {
            title: 'System Health',
            value: isSystemStale ? 'STALE / ERROR' : 'HEALTHY',
            subvalue: isSystemStale ? 'Data pipeline blocked' : 'All snapshots current',
            icon: ServerCrash,
            color: isSystemStale ? 'text-orange-600' : 'text-green-600',
            bg: isSystemStale ? 'bg-orange-900/30' : 'bg-green-50',
            border: isSystemStale ? 'border-orange-100' : 'border-green-100'
        },
        {
            title: 'Carrier Risk (60-Day)',
            value: worstPersistencyCarrier ? `${worstPersistencyVal.toFixed(1)}%` : 'N/A',
            subvalue: worstPersistencyCarrier ? worstPersistencyCarrier.carrier_name : 'No risk detected',
            icon: Activity,
            color: worstPersistencyVal < 70 ? 'text-red-600' : 'text-yellow-600',
            bg: worstPersistencyVal < 70 ? 'bg-rose-900/30' : 'bg-yellow-50',
            border: worstPersistencyVal < 70 ? 'border-red-100' : 'border-yellow-100'
        },
        {
            title: 'Max Producer CB Rate',
            value: highestChargebackProducer ? `${(highestChargebackVal * 100).toFixed(1)}%` : '0%',
            subvalue: highestChargebackProducer ? `${highestChargebackProducer.first_name} ${highestChargebackProducer.last_name}` : 'No producers',
            icon: Users,
            color: highestChargebackVal > 0.15 ? 'text-red-600' : 'text-gray-600',
            bg: highestChargebackVal > 0.15 ? 'bg-rose-900/30' : 'bg-slate-800',
            border: highestChargebackVal > 0.15 ? 'border-red-100' : 'border-gray-100'
        },
        {
            title: 'Max Manager CB Rate',
            value: highestChargebackManager ? `${(highestChargebackManagerVal * 100).toFixed(1)}%` : '0%',
            subvalue: highestChargebackManager ? `${highestChargebackManager.first_name} ${highestChargebackManager.last_name}` : 'No managers',
            icon: Briefcase,
            color: highestChargebackManagerVal > 0.1 ? 'text-orange-600' : 'text-gray-600',
            bg: highestChargebackManagerVal > 0.1 ? 'bg-orange-900/30' : 'bg-slate-800',
            border: highestChargebackManagerVal > 0.1 ? 'border-orange-100' : 'border-gray-100'
        },
        {
            title: 'Global Margin Trend',
            value: overview && overview.length > 0 ? `$${Number(overview[0].net_after_chargebacks_and_spend).toLocaleString()}` : '$0',
            subvalue: 'Realized Margin',
            icon: TrendingDown,
            color: 'text-indigo-600',
            bg: 'bg-indigo-50',
            border: 'border-indigo-100'
        }
    ];

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {cards.map((card, i) => {
                const Icon = card.icon;
                return (
                    <div key={i} className={`p-4 rounded-xl border ${card.border} ${card.bg} flex flex-col justify-between`}>
                        <div className="flex items-start justify-between mb-2">
                            <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wide">{card.title}</h3>
                            <Icon className={`w-4 h-4 ${card.color}`} />
                        </div>
                        <div>
                            <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
                            <p className="text-xs text-gray-600 mt-1 truncate" title={card.subvalue}>{card.subvalue}</p>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
