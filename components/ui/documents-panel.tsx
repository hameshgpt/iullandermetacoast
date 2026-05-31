'use client';

import * as React from 'react';
import { FileUp } from 'lucide-react';

interface DocumentsPanelProps {
    entityType: 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY';
    entityId: string;
}

export function DocumentsPanel({ entityType, entityId }: DocumentsPanelProps) {
    return (
        <div className="bg-slate-900 border text-sm border-slate-800 rounded-2xl overflow-hidden flex flex-col min-h-[250px] shadow-xl">
            <div className="p-4 bg-slate-950/60 border-b border-slate-800 font-bold text-brand-navy flex items-center justify-between">
                <span>Documents &amp; Vault</span>
                <span className="bg-slate-700 text-slate-400 font-mono text-[10px] px-2 py-0.5 rounded tracking-wider">DISABLED</span>
            </div>
            
            <div className="flex-1 p-6 flex flex-col items-center justify-center text-center bg-slate-800/50">
                <FileUp className="w-12 h-12 text-slate-500 mb-3" />
                <h3 className="font-semibold text-slate-300 mb-1">Document Vault Offline</h3>
                <p className="text-slate-400 text-xs max-w-[250px]">
                    [COMING SOON] Document Vault synchronization and S3 secure uploads are currently disabled for this environment.
                </p>
            </div>
        </div>
    );
}
