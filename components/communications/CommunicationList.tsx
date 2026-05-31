'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { MessageSquare, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

export function CommunicationList() {
    const [page, setPage] = React.useState(0);
    const limit = 50;
    
    const { data: response, isLoading } = useQuery({
        queryKey: ['global-communications', page],
        queryFn: () => apiClient<any>(`/api/communications?limit=${limit}&offset=${page * limit}`)
    });

    if (isLoading) return <div className="p-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    const communications = response?.data || [];

    return (
        <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
            {communications.length === 0 ? (
                <div className="text-center py-12">
                    <MessageSquare className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                    <h3 className="text-sm font-semibold text-slate-100">No Communications Found</h3>
                    <p className="text-sm text-slate-400 mt-1">Activity logs will appear here across all entities.</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-950/60 border-b border-slate-800">
                            <tr>
                                <th className="px-6 py-4 font-semibold text-slate-100">Type</th>
                                <th className="px-6 py-4 font-semibold text-slate-100">Direction</th>
                                <th className="px-6 py-4 font-semibold text-slate-100">Subject</th>
                                <th className="px-6 py-4 font-semibold text-slate-100">Outcome</th>
                                <th className="px-6 py-4 font-semibold text-slate-100">Agent</th>
                                <th className="px-6 py-4 font-semibold text-slate-100">Date</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {communications.map((comm: any) => (
                                <tr key={comm.id} className="hover:bg-slate-800/40 transition-colors">
                                    <td className="px-6 py-4 font-bold text-slate-400">{comm.communication_type}</td>
                                    <td className="px-6 py-4 text-slate-400">{comm.direction}</td>
                                    <td className="px-6 py-4 font-medium text-slate-100 truncate max-w-xs">{comm.subject || '-'}</td>
                                    <td className="px-6 py-4 text-slate-400">{comm.outcome || '-'}</td>
                                    <td className="px-6 py-4 font-medium text-slate-100">{comm.created_by_name}</td>
                                    <td className="px-6 py-4 text-slate-400">{format(new Date(comm.occurred_at), 'MMM d, yyyy h:mm a')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            
            {response?.meta?.has_more && (
                <div className="p-4 border-t border-slate-800 flex justify-center">
                    <button 
                        onClick={() => setPage(p => p + 1)}
                        className="text-sm font-medium text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-4 py-2 rounded-lg transition-colors"
                    >
                        Load More
                    </button>
                </div>
            )}
            
            {page > 0 && (
                <div className="p-4 border-t border-slate-800 flex justify-center">
                    <button 
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        className="text-sm font-medium text-slate-400 hover:text-slate-100 bg-slate-950/60 hover:bg-slate-800/40 px-4 py-2 rounded-lg transition-colors mr-2"
                    >
                        Previous Page
                    </button>
                </div>
            )}
        </div>
    );
}
