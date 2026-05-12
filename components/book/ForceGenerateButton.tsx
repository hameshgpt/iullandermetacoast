'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

export function ForceGenerateButton() {
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [message, setMessage] = useState('');
    const router = useRouter();

    const handleGenerate = async () => {
        setStatus('loading');
        setMessage('');
        try {
            const res = await fetch('/api/admin/book/snapshots/generate', {
                method: 'POST'
            });
            if (res.status === 409) {
                setStatus('error');
                setMessage('Snapshot generation is already in progress');
            } else if (res.status === 403) {
                setStatus('error');
                setMessage('Forbidden: Admin/Ops access required');
            } else if (!res.ok) {
                setStatus('error');
                setMessage('Internal Server Error');
            } else {
                setStatus('success');
                setMessage('Snapshot generation complete!');
                router.refresh();
                setTimeout(() => setStatus('idle'), 3000);
            }
        } catch (e: any) {
            setStatus('error');
            setMessage(e.message || 'Network error');
        }
    };

    return (
        <div className="flex items-center space-x-4">
            <button
                onClick={handleGenerate}
                disabled={status === 'loading'}
                className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
                {status === 'loading' ? 'Generating...' : 'Force Generate Snapshot'}
            </button>
            {message && (
                <span className={`text-sm ${status === 'error' ? 'text-red-600' : 'text-emerald-600'}`}>
                    {message}
                </span>
            )}
        </div>
    );
}
