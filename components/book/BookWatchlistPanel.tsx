'use client';

import React, { useEffect, useState } from 'react';
import { Star, X, Eye, FileText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { BookDecisionNotesModal } from './BookDecisionNotesModal';

export function BookWatchlistPanel({ userRole }: { userRole: string }) {
    const [watchlist, setWatchlist] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [notesEntity, setNotesEntity] = useState<any | null>(null);
    const router = useRouter();

    useEffect(() => {
        if (userRole !== 'PRODUCER') {
            fetchWatchlist();
        } else {
            setLoading(false);
        }
    }, [userRole]);

    const fetchWatchlist = async () => {
        try {
            const res = await fetch('/api/book/watchlist');
            const json = await res.json();
            if (json.ok) setWatchlist(json.data);
        } catch (e) {
            console.error('Failed to fetch watchlist', e);
        } finally {
            setLoading(false);
        }
    };

    const removeFromWatchlist = async (id: string) => {
        try {
            const res = await fetch(`/api/book/watchlist/${id}`, { method: 'DELETE' });
            if (res.ok) setWatchlist(watchlist.filter(w => w.id !== id));
        } catch (e) {
            console.error('Failed to remove from watchlist', e);
        }
    };

    const handleInvestigate = (item: any) => {
        // Build URL query based on entity type
        let q = '';
        if (item.entity_type === 'CARRIER') q = `?carrier_id=${item.entity_id}`;
        else if (item.entity_type === 'ORG') q = `?organization_id=${item.entity_id}`;
        else q = `?target_user_id=${item.entity_id}`;
        
        router.push(q + '#drilldown');
    };

    if (userRole === 'PRODUCER') return null;
    if (loading) return <div className="animate-pulse h-16 bg-slate-800 rounded-lg"></div>;
    if (watchlist.length === 0) return null; // hide if empty

    return (
        <div className="bg-slate-900 rounded-xl border border-slate-800 shadow-xl overflow-hidden mb-6">
            <div className="px-4 py-3 bg-slate-800 border-b border-slate-800 flex items-center">
                <Star className="w-4 h-4 text-orange-500 mr-2" />
                <h3 className="text-sm font-semibold text-slate-200">Executive Watchlist</h3>
            </div>
            <div className="divide-y divide-slate-800">
                {watchlist.map(item => (
                    <div key={item.id} className="p-3 flex items-center justify-between hover:bg-slate-800/40 transition-colors">
                        <div className="flex flex-col">
                            <span className="text-sm font-medium text-slate-100">
                                {item.metadata.name || `${item.entity_type} ${item.entity_id.substring(0,8)}`}
                            </span>
                            <span className="text-xs text-slate-400 uppercase tracking-wide">
                                {item.entity_type}
                            </span>
                        </div>
                        <div className="flex items-center space-x-2">
                            <button 
                                onClick={() => setNotesEntity(item)}
                                className="p-1.5 text-slate-500 hover:text-blue-600 transition-colors bg-slate-900 border border-slate-800 rounded shadow-xl"
                                title="Decision Notes"
                            >
                                <FileText className="w-3.5 h-3.5" />
                            </button>
                            <button 
                                onClick={() => handleInvestigate(item)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 transition-colors bg-slate-900 border border-slate-800 rounded shadow-xl"
                                title="Investigate"
                            >
                                <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button 
                                onClick={() => removeFromWatchlist(item.id)}
                                className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors bg-slate-900 border border-slate-800 rounded shadow-xl"
                                title="Remove"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {notesEntity && (
                <BookDecisionNotesModal 
                    targetType="ENTITY"
                    entityType={notesEntity.entity_type}
                    entityId={notesEntity.entity_id}
                    title={`Notes for ${notesEntity.metadata.name || notesEntity.entity_type}`}
                    onClose={() => setNotesEntity(null)}
                />
            )}
        </div>
    );
}
