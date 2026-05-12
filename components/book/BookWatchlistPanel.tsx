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
    if (loading) return <div className="animate-pulse h-16 bg-gray-100 rounded-lg"></div>;
    if (watchlist.length === 0) return null; // hide if empty

    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden mb-6">
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center">
                <Star className="w-4 h-4 text-orange-500 mr-2" />
                <h3 className="text-sm font-semibold text-gray-800">Executive Watchlist</h3>
            </div>
            <div className="divide-y divide-gray-100">
                {watchlist.map(item => (
                    <div key={item.id} className="p-3 flex items-center justify-between hover:bg-gray-50 transition-colors">
                        <div className="flex flex-col">
                            <span className="text-sm font-medium text-gray-900">
                                {item.metadata.name || `${item.entity_type} ${item.entity_id.substring(0,8)}`}
                            </span>
                            <span className="text-xs text-gray-500 uppercase tracking-wide">
                                {item.entity_type}
                            </span>
                        </div>
                        <div className="flex items-center space-x-2">
                            <button 
                                onClick={() => setNotesEntity(item)}
                                className="p-1.5 text-gray-400 hover:text-blue-600 transition-colors bg-white border border-gray-200 rounded shadow-sm"
                                title="Decision Notes"
                            >
                                <FileText className="w-3.5 h-3.5" />
                            </button>
                            <button 
                                onClick={() => handleInvestigate(item)}
                                className="p-1.5 text-gray-400 hover:text-indigo-600 transition-colors bg-white border border-gray-200 rounded shadow-sm"
                                title="Investigate"
                            >
                                <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button 
                                onClick={() => removeFromWatchlist(item.id)}
                                className="p-1.5 text-gray-400 hover:text-red-600 transition-colors bg-white border border-gray-200 rounded shadow-sm"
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
