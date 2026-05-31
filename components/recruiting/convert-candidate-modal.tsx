import * as React from 'react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { X } from 'lucide-react';

interface ConvertCandidateModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (password: string, managerId: string) => void;
    isPending: boolean;
}

export function ConvertCandidateModal({ isOpen, onClose, onSubmit, isPending }: ConvertCandidateModalProps) {
    const [password, setPassword] = React.useState('');
    const [confirm, setConfirm] = React.useState('');
    const [managerId, setManagerId] = React.useState('');
    const [error, setError] = React.useState('');

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (password.length < 8) {
            setError('Password must be at least 8 characters long.');
            return;
        }

        if (password !== confirm) {
            setError('Passwords do not match.');
            return;
        }

        if (!managerId || managerId.length < 10) {
            setError('A valid Manager ID (UUID) is required.');
            return;
        }

        onSubmit(password, managerId);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 fade-in">
            <div className="bg-slate-900 rounded-xl shadow-xl w-full max-w-md overflow-hidden relative">
                <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-100">Convert to Live Agent</h3>
                    <button onClick={onClose} disabled={isPending} className="text-slate-400 hover:text-slate-600 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <p className="text-sm text-slate-600">
                        This action will provision a live CRM account for the candidate. They will be assigned the <strong>AGENT</strong> role. Please supply a temporary initial password and assign them to a Manager.
                    </p>
                    
                    {error && (
                        <div className="p-3 text-sm text-rose-400 bg-rose-900/30 border border-red-200 rounded-md font-medium">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Assign Manager (ID)</label>
                        <input
                            type="text"
                            required
                            value={managerId}
                            onChange={(e) => setManagerId(e.target.value)}
                            disabled={isPending}
                            className="w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm p-2.5 border font-mono text-xs"
                            placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Temporary Password</label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            disabled={isPending}
                            className="w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm p-2.5 border"
                            placeholder="Min 8 characters"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Confirm Password</label>
                        <input
                            type="password"
                            required
                            value={confirm}
                            onChange={(e) => setConfirm(e.target.value)}
                            disabled={isPending}
                            className="w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm p-2.5 border"
                            placeholder="Re-type password"
                        />
                    </div>
                    
                    <div className="pt-4 flex items-center justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isPending}
                            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isPending || !password || !confirm}
                            className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-900/300 rounded-md transition-colors shadow-xl disabled:opacity-50"
                        >
                            {isPending && <LoadingSpinner size="sm" className="mr-2" />}
                            Provision Account
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
