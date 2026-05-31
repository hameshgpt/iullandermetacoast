'use client';

import React, { useEffect, useState } from 'react';
import { Check, X, Edit2, Save } from 'lucide-react';
import toast from 'react-hot-toast';

export function BookAlertTuningPanel() {
    const [rules, setRules] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<any>({});
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchRules();
    }, []);

    const fetchRules = async () => {
        try {
            const res = await fetch('/api/book/alert-rules');
            const json = await res.json();
            if (json.ok) {
                setRules(json.data);
            } else {
                toast.error(json.error?.message || 'Failed to load rules');
            }
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setLoading(false);
        }
    };

    const handleEditClick = (rule: any) => {
        setEditingRuleId(rule.id);
        setEditForm({
            is_enabled: rule.is_enabled,
            severity: rule.severity,
            threshold_value: rule.threshold_value,
            lookback_days: rule.lookback_days
        });
    };

    const handleCancelEdit = () => {
        setEditingRuleId(null);
        setEditForm({});
    };

    const handleSaveEdit = async (ruleId: string) => {
        setSaving(true);
        try {
            const res = await fetch(`/api/book/alert-rules/${ruleId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    is_enabled: editForm.is_enabled,
                    severity: editForm.severity,
                    threshold_value: Number(editForm.threshold_value),
                    lookback_days: Number(editForm.lookback_days)
                })
            });
            const json = await res.json();
            if (json.ok) {
                toast.success('Rule updated successfully');
                setRules(rules.map(r => r.id === ruleId ? json.data : r));
                setEditingRuleId(null);
            } else {
                toast.error(json.error?.message || 'Failed to update rule');
            }
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="p-4 text-slate-400">Loading tuning rules...</div>;

    return (
        <div className="space-y-4">
            <div className="overflow-x-auto border border-slate-800 rounded-lg shadow-xl">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-800 border-b border-slate-800 text-slate-400 font-medium">
                        <tr>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Rule Key / Metric</th>
                            <th className="px-4 py-3">Scope / Type</th>
                            <th className="px-4 py-3">Severity</th>
                            <th className="px-4 py-3">Threshold</th>
                            <th className="px-4 py-3">Lookback (Days)</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 bg-slate-900">
                        {rules.map(rule => {
                            const isEditing = editingRuleId === rule.id;
                            return (
                                <tr key={rule.id} className={!rule.is_enabled ? 'bg-slate-800 opacity-75' : ''}>
                                    <td className="px-4 py-3">
                                        {isEditing ? (
                                            <input 
                                                type="checkbox" 
                                                checked={editForm.is_enabled}
                                                onChange={e => setEditForm({...editForm, is_enabled: e.target.checked})}
                                                className="w-4 h-4 text-indigo-600 rounded border-slate-700 focus:ring-indigo-500"
                                            />
                                        ) : (
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${rule.is_enabled ? 'bg-green-100 text-green-800' : 'bg-slate-800 text-slate-200'}`}>
                                                {rule.is_enabled ? 'Active' : 'Disabled'}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-slate-100">{rule.rule_key}</div>
                                        <div className="text-xs text-slate-400">{rule.metric_name}</div>
                                    </td>
                                    <td className="px-4 py-3 text-slate-400">
                                        <div className="font-medium">{rule.scope_type}</div>
                                        <div className="text-xs">{rule.alert_type}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        {isEditing ? (
                                            <select 
                                                value={editForm.severity}
                                                onChange={e => setEditForm({...editForm, severity: e.target.value})}
                                                className="block w-full text-sm border-slate-700 rounded-md shadow-xl focus:ring-indigo-500 focus:border-indigo-500"
                                            >
                                                <option value="INFO">INFO</option>
                                                <option value="WARNING">WARNING</option>
                                                <option value="CRITICAL">CRITICAL</option>
                                            </select>
                                        ) : (
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                                rule.severity === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                                                rule.severity === 'WARNING' ? 'bg-yellow-100 text-yellow-800' :
                                                'bg-blue-100 text-blue-800'
                                            }`}>
                                                {rule.severity}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs">
                                        {isEditing ? (
                                            <input 
                                                type="number"
                                                step="0.01"
                                                value={editForm.threshold_value}
                                                onChange={e => setEditForm({...editForm, threshold_value: e.target.value})}
                                                className="block w-24 text-sm border-slate-700 rounded-md shadow-xl focus:ring-indigo-500 focus:border-indigo-500"
                                            />
                                        ) : (
                                            rule.threshold_value
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-slate-400">
                                        {isEditing ? (
                                            <input 
                                                type="number"
                                                min="1"
                                                max="365"
                                                value={editForm.lookback_days}
                                                onChange={e => setEditForm({...editForm, lookback_days: e.target.value})}
                                                className="block w-20 text-sm border-slate-700 rounded-md shadow-xl focus:ring-indigo-500 focus:border-indigo-500"
                                            />
                                        ) : (
                                            rule.lookback_days
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {isEditing ? (
                                            <div className="flex justify-end space-x-2">
                                                <button 
                                                    onClick={() => handleSaveEdit(rule.id)}
                                                    disabled={saving}
                                                    className="p-1 text-green-600 hover:text-green-800 transition-colors"
                                                >
                                                    <Save className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={handleCancelEdit}
                                                    disabled={saving}
                                                    className="p-1 text-rose-400 hover:text-red-800 transition-colors"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ) : (
                                            <button 
                                                onClick={() => handleEditClick(rule)}
                                                className="p-1 text-slate-500 hover:text-indigo-600 transition-colors"
                                            >
                                                <Edit2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
