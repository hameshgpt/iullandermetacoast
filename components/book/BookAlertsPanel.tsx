'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Info, AlertCircle, Check, X, Search, Filter, ShieldCheck, ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AlertDrilldownModal } from './AlertDrilldownModal';
import { BookAlertTuningPanel } from './BookAlertTuningPanel';

export function BookAlertsPanel({ initialAlerts, userRole, defaultScope }: { initialAlerts: any[], userRole?: string, defaultScope?: string }) {
    const [activeTab, setActiveTab] = useState<'ACTIVE' | 'HISTORY' | 'TUNING'>('ACTIVE');
    const [alerts, setAlerts] = useState(initialAlerts);
    const [historyAlerts, setHistoryAlerts] = useState<any[]>([]);
    const [loading, setLoading] = useState<string | null>(null);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [selectedAlert, setSelectedAlert] = useState<any | null>(null);
    const router = useRouter();

    const isAdmin = userRole === 'ADMIN' || userRole === 'OPS';

    const fetchHistory = useCallback(async () => {
        setHistoryLoading(true);
        try {
            const scopeParams = defaultScope ? `?scope_type=${defaultScope}&statuses[]=RESOLVED&statuses[]=DISMISSED` : `?statuses[]=RESOLVED&statuses[]=DISMISSED`;
            const res = await fetch(`/api/book/alerts${scopeParams}`);
            const json = await res.json();
            if (json.ok) {
                setHistoryAlerts(json.data);
            }
        } catch (e) {
            console.error('Failed to fetch history', e);
        } finally {
            setHistoryLoading(false);
        }
    }, [defaultScope]);

    useEffect(() => {
        if (activeTab === 'HISTORY') {
            fetchHistory();
        }
    }, [activeTab, fetchHistory]);

    if (!alerts && activeTab === 'ACTIVE') return null;

    const handleStatusUpdate = async (id: string, status: string, currentList: 'ACTIVE' | 'HISTORY' = 'ACTIVE') => {
        setLoading(id);
        try {
            const res = await fetch(`/api/book/alerts/${id}/status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });
            if (res.ok) {
                if (currentList === 'ACTIVE') {
                    const alertToMove = alerts.find(a => a.id === id);
                    if (alertToMove) {
                        setAlerts(alerts.filter(a => a.id !== id));
                        if (['DISMISSED', 'RESOLVED'].includes(status)) {
                            setHistoryAlerts(prev => [{...alertToMove, status}, ...prev]);
                        } else if (status === 'ACKNOWLEDGED') {
                            setAlerts(prev => [{...alertToMove, status}, ...prev.filter(a => a.id !== id)]);
                        }
                    }
                } else {
                    // Updating from history (not allowed by backend for manual UI currently, but if it happens, refetch)
                    fetchHistory();
                }
                router.refresh();
            }
        } catch (e) {
            console.error('Failed to update alert', e);
        } finally {
            setLoading(null);
        }
    };

    const renderAlerts = (alertList: any[], listType: 'ACTIVE' | 'HISTORY') => {
        if (alertList.length === 0) {
            return (
                <div className="p-8 text-center bg-gray-50 rounded-lg border border-gray-200">
                    <ShieldCheck className="mx-auto h-12 w-12 text-gray-400" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900">No {listType.toLowerCase()} alerts</h3>
                    <p className="mt-1 text-sm text-gray-500">All clear on the executive front.</p>
                </div>
            );
        }

        return (
            <div className="grid grid-cols-1 gap-4">
                {alertList.map(alert => {
                    let Icon = Info;
                    let bgColor = 'bg-blue-50 border-blue-200';
                    let textColor = 'text-blue-800';
                    let iconColor = 'text-blue-500';

                    if (alert.severity === 'CRITICAL') {
                        Icon = AlertCircle;
                        bgColor = 'bg-red-50 border-red-200';
                        textColor = 'text-red-800';
                        iconColor = 'text-red-500';
                    } else if (alert.severity === 'WARNING') {
                        Icon = AlertTriangle;
                        bgColor = 'bg-yellow-50 border-yellow-200';
                        textColor = 'text-yellow-800';
                        iconColor = 'text-yellow-500';
                    }

                    if (listType === 'HISTORY') {
                        bgColor = 'bg-gray-50 border-gray-200';
                        textColor = 'text-gray-800';
                        iconColor = 'text-gray-400';
                    }

                    return (
                        <div key={alert.id} className={`flex flex-col sm:flex-row sm:items-start justify-between p-4 rounded-lg border transition-all ${bgColor}`}>
                            <div className="flex items-start space-x-3 flex-1">
                                <Icon className={`h-5 w-5 mt-0.5 ${iconColor}`} />
                                <div className="flex-1">
                                    <div className="flex items-center space-x-2">
                                        <h3 className={`text-sm font-medium ${textColor}`}>
                                            {alert.title}
                                        </h3>
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${listType === 'HISTORY' ? 'bg-gray-200 text-gray-600' : 'bg-white/50 text-current'}`}>
                                            {alert.status}
                                        </span>
                                    </div>
                                    <p className={`mt-1 text-sm ${textColor} opacity-90`}>
                                        {alert.message}
                                    </p>
                                    <div className={`mt-2 flex items-center space-x-4 text-xs ${textColor} opacity-75`}>
                                        <span><strong>Date:</strong> {format(new Date(alert.snapshot_date), 'MMM d, yyyy')}</span>
                                        <span><strong>Scope:</strong> {alert.scope_type}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="mt-4 sm:mt-0 flex items-center space-x-2 shrink-0">
                                <button 
                                    onClick={() => setSelectedAlert(alert)}
                                    className={`inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md shadow-sm ${listType === 'HISTORY' ? 'text-gray-700 bg-white border-gray-300 hover:bg-gray-50' : `text-${iconColor.split('-')[1]}-700 bg-white hover:bg-${iconColor.split('-')[1]}-50`}`}
                                >
                                    <Search className="h-4 w-4 mr-1" />
                                    Details
                                </button>

                                {listType === 'ACTIVE' && alert.status === 'OPEN' && (
                                    <button 
                                        onClick={() => handleStatusUpdate(alert.id, 'ACKNOWLEDGED')}
                                        disabled={loading === alert.id}
                                        className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                                    >
                                        <Check className="h-4 w-4 mr-1" />
                                        Acknowledge
                                    </button>
                                )}

                                {listType === 'ACTIVE' && isAdmin && (
                                    <>
                                        <button 
                                            onClick={() => handleStatusUpdate(alert.id, 'RESOLVED')}
                                            disabled={loading === alert.id}
                                            className="inline-flex items-center px-3 py-1.5 border border-gray-300 text-xs font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-green-50 focus:outline-none disabled:opacity-50"
                                        >
                                            <ShieldCheck className="h-4 w-4 mr-1 text-green-600" />
                                            Resolve
                                        </button>
                                        <button 
                                            onClick={() => handleStatusUpdate(alert.id, 'DISMISSED')}
                                            disabled={loading === alert.id}
                                            className="inline-flex items-center px-3 py-1.5 border border-gray-300 text-xs font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-red-50 focus:outline-none disabled:opacity-50"
                                        >
                                            <X className="h-4 w-4 mr-1 text-red-600" />
                                            Dismiss
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    return (
        <div className="space-y-4 mb-8 bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-200 pb-4">
                <div className="flex space-x-8">
                    <button
                        onClick={() => setActiveTab('ACTIVE')}
                        className={`pb-4 text-sm font-medium border-b-2 -mb-[17px] transition-colors ${activeTab === 'ACTIVE' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                    >
                        Active Alerts
                        {alerts.length > 0 && (
                            <span className="ml-2 bg-indigo-100 text-indigo-600 py-0.5 px-2 rounded-full text-xs">
                                {alerts.length}
                            </span>
                        )}
                    </button>
                    <button
                        onClick={() => setActiveTab('HISTORY')}
                        className={`pb-4 text-sm font-medium border-b-2 -mb-[17px] transition-colors ${activeTab === 'HISTORY' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                    >
                        Alert History
                    </button>
                    {isAdmin && (
                        <button
                            onClick={() => setActiveTab('TUNING')}
                            className={`pb-4 text-sm font-medium border-b-2 -mb-[17px] transition-colors ${activeTab === 'TUNING' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                        >
                            Rule Tuning
                        </button>
                    )}
                </div>
            </div>

            <div className="pt-4">
                {activeTab === 'ACTIVE' && renderAlerts(alerts, 'ACTIVE')}
                {activeTab === 'HISTORY' && (
                    historyLoading ? <div className="text-gray-500 text-sm py-4">Loading history...</div> : renderAlerts(historyAlerts, 'HISTORY')
                )}
                {activeTab === 'TUNING' && isAdmin && <BookAlertTuningPanel />}
            </div>

            {selectedAlert && (
                <AlertDrilldownModal 
                    alert={selectedAlert} 
                    onClose={() => setSelectedAlert(null)} 
                />
            )}
        </div>
    );
}
