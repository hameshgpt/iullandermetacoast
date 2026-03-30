'use client';

import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from './loading-spinner';
import { ErrorState } from './error-state';
import { FileUp, File as FileIcon, Link as LinkIcon, Download } from 'lucide-react';

interface DocumentsPanelProps {
    entityType: 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY';
    entityId: string;
}

export function DocumentsPanel({ entityType, entityId }: DocumentsPanelProps) {
    const queryClient = useQueryClient();
    const [fileName, setFileName] = React.useState('');
    const [fileUrl, setFileUrl] = React.useState('');
    const [docType, setDocType] = React.useState<'APPLICATION_PDF' | 'IDENTIFICATION' | 'MEDICAL_RECORD' | 'CARRIER_CORRESPONDENCE' | 'OTHER'>('OTHER');

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.documents.byEntity(entityType, entityId),
        queryFn: () => apiClient<any>(`/api/documents?entityType=${entityType}&entityId=${entityId}`)
    });

    const mutation = useMutation({
        mutationFn: (newDoc: any) => apiClient<any>('/api/documents', {
            method: 'POST',
            body: JSON.stringify(newDoc)
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.documents.byEntity(entityType, entityId) });
            setFileName('');
            setFileUrl('');
            setDocType('OTHER');
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!fileName.trim() || !fileUrl.trim()) return;
        mutation.mutate({
            entity_type: entityType,
            entity_id: entityId,
            file_name: fileName,
            file_url: fileUrl,
            document_type: docType
        });
    };

    if (isLoading) return <div className="p-4 border rounded-md"><LoadingSpinner /></div>;
    if (isError) return <ErrorState message={error.message} compact />;

    const docs = response?.data?.items || [];

    return (
        <div className="bg-white border text-sm border-slate-200 rounded-lg overflow-hidden flex flex-col max-h-[500px]">
            <div className="p-3 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800 flex items-center justify-between">
                <span>Documents ({docs.length})</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {docs.length === 0 ? (
                    <div className="text-center text-slate-400 italic py-8">No documents attached.</div>
                ) : (
                    docs.map((doc: any) => (
                        <div key={doc.id} className="flex items-center gap-3 bg-white border border-slate-200 rounded-md p-3 shadow-sm hover:shadow transition-shadow group">
                            <div className="h-8 w-8 rounded bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <FileIcon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="font-semibold text-slate-900 truncate">{doc.file_name}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase tracking-widest">
                                        {doc.document_type.replace('_', ' ')}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">{new Date(doc.created_at).toLocaleDateString()}</span>
                                </div>
                            </div>
                            <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="p-2 text-slate-400 hover:text-blue-600 transition-colors">
                                <Download className="h-4 w-4" />
                            </a>
                        </div>
                    ))
                )}
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200">
                <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                    <input 
                        type="text"
                        value={fileName}
                        onChange={(e) => setFileName(e.target.value)}
                        placeholder="Document Name"
                        className="w-full text-xs rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
                    />
                    <div className="flex items-center gap-2">
                        <LinkIcon className="h-4 w-4 text-slate-400 shrink-0" />
                        <input 
                            type="url"
                            value={fileUrl}
                            onChange={(e) => setFileUrl(e.target.value)}
                            placeholder="Secure URL (e.g. S3 Link)"
                            className="flex-1 text-xs rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
                        />
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                        <select 
                            value={docType}
                            onChange={(e) => setDocType(e.target.value as any)}
                            className="text-xs p-1.5 border border-slate-300 rounded focus:ring-blue-500 bg-white"
                        >
                            <option value="APPLICATION_PDF">Application PDF</option>
                            <option value="IDENTIFICATION">Identification</option>
                            <option value="MEDICAL_RECORD">Medical Record</option>
                            <option value="CARRIER_CORRESPONDENCE">Carrier Letter</option>
                            <option value="OTHER">Other</option>
                        </select>
                        <button 
                            type="submit" 
                            disabled={mutation.isPending || !fileName.trim() || !fileUrl.trim()}
                            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50 transition-colors shrink-0"
                        >
                            {mutation.isPending ? <LoadingSpinner size="sm" className="mr-1" /> : <FileUp className="w-3 h-3 mr-1" />}
                            Link Doc
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
