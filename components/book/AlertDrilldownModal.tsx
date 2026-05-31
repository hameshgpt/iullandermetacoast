'use client';

import React, { useState } from 'react';
import { X, Search, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { BookDecisionNotesModal } from './BookDecisionNotesModal';

export function AlertDrilldownModal({ alert, onClose }: { alert: any, onClose: () => void }) {
    const router = useRouter();
    const [showNotes, setShowNotes] = useState(false);
    if (!alert) return null;

    const meta = alert.metadata || {};

    const handleInvestigate = () => {
        let q = '';
        if (alert.carrier_id) q = `?carrier_id=${alert.carrier_id}`;
        else if (alert.organization_id && !alert.target_user_id) q = `?organization_id=${alert.organization_id}`;
        else if (alert.target_user_id) q = `?target_user_id=${alert.target_user_id}`;
        
        onClose();
        router.push(q + '#drilldown');
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 backdrop-blur-sm p-4">
            <div className="bg-slate-900 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col">
                <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-100">Alert Details</h2>
                    <button onClick={onClose} className="text-slate-500 hover:text-slate-400 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="p-6 overflow-y-auto space-y-6">
                    <div>
                        <h3 className="text-xl font-medium text-slate-100 mb-1">{alert.title}</h3>
                        <p className="text-sm text-slate-400">{alert.message}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-800 p-4 rounded-lg">
                            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-1">Status</p>
                            <p className="text-sm font-medium text-slate-100">{alert.status}</p>
                        </div>
                        <div className="bg-slate-800 p-4 rounded-lg">
                            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-1">Severity</p>
                            <p className="text-sm font-medium text-slate-100">{alert.severity}</p>
                        </div>
                        <div className="bg-slate-800 p-4 rounded-lg">
                            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-1">Snapshot Date</p>
                            <p className="text-sm font-medium text-slate-100">{format(new Date(alert.snapshot_date), 'MMM d, yyyy')}</p>
                        </div>
                        <div className="bg-slate-800 p-4 rounded-lg">
                            <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-1">First Detected</p>
                            <p className="text-sm font-medium text-slate-100">{meta.first_detected_snapshot_date ? format(new Date(meta.first_detected_snapshot_date), 'MMM d, yyyy') : 'Unknown'}</p>
                        </div>
                    </div>

                    <div className="border border-slate-800 rounded-lg overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <tbody className="divide-y divide-slate-800">
                                <tr>
                                    <th className="py-2 px-4 bg-slate-800 font-medium text-slate-400 w-1/3">Rule Key</th>
                                    <td className="py-2 px-4 text-slate-100 font-mono text-xs">{alert.rule_key}</td>
                                </tr>
                                <tr>
                                    <th className="py-2 px-4 bg-slate-800 font-medium text-slate-400">Metric Name</th>
                                    <td className="py-2 px-4 text-slate-100">{alert.metric_name}</td>
                                </tr>
                                <tr>
                                    <th className="py-2 px-4 bg-slate-800 font-medium text-slate-400">Threshold Value</th>
                                    <td className="py-2 px-4 text-slate-100">{alert.threshold_value}</td>
                                </tr>
                                <tr>
                                    <th className="py-2 px-4 bg-slate-800 font-medium text-slate-400">Current Value</th>
                                    <td className="py-2 px-4 text-slate-100">{alert.metric_value}</td>
                                </tr>
                                {alert.comparison_value !== null && (
                                    <tr>
                                        <th className="py-2 px-4 bg-slate-800 font-medium text-slate-400">Prior Value</th>
                                        <td className="py-2 px-4 text-slate-100">{alert.comparison_value}</td>
                                    </tr>
                                )}
                                <tr>
                                    <th className="py-2 px-4 bg-slate-800 font-medium text-slate-400">Scope Type</th>
                                    <td className="py-2 px-4 text-slate-100">{alert.scope_type}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div className="border-t border-slate-800 pt-4 flex space-x-3 justify-end">
                        <button 
                            onClick={() => setShowNotes(true)}
                            className="inline-flex items-center px-4 py-2 border border-slate-700 shadow-xl text-sm font-medium rounded-md text-slate-300 bg-slate-900 hover:bg-slate-800/40 focus:outline-none"
                        >
                            <FileText className="w-4 h-4 mr-2 text-blue-500" />
                            Decision Notes
                        </button>
                        <button 
                            onClick={handleInvestigate}
                            className="inline-flex items-center px-4 py-2 border border-transparent shadow-xl text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none"
                        >
                            <Search className="w-4 h-4 mr-2" />
                            Investigate Metrics
                        </button>
                    </div>
                </div>
            </div>

            {showNotes && (
                <BookDecisionNotesModal 
                    targetType="ALERT"
                    alertId={alert.id}
                    title="Alert Decision Notes"
                    onClose={() => setShowNotes(false)}
                />
            )}
        </div>
    );
}
