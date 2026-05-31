'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { UploadCloud } from 'lucide-react';
import { FrontendApiError } from '@/lib/http-errors';

interface UploadFormProps {
    onSuccess?: (jobId: string) => void;
    onCancel?: () => void;
}

export function UploadForm({ onSuccess, onCancel }: UploadFormProps) {
    const queryClient = useQueryClient();
    const [carrier, setCarrier] = React.useState('AMERITAS');
    const [file, setFile] = React.useState<File | null>(null);

    const mutation = useMutation({
        mutationFn: async () => {
            if (!file) throw new Error('No file selected');
            
            const formData = new FormData();
            formData.append('file', file);
            formData.append('carrier', carrier);

            const res = await fetch('/api/carrier-imports', {
                method: 'POST',
                body: formData,
            });

            const data = await res.json();
            if (!res.ok || !data.ok) {
                throw new FrontendApiError(data.error?.message || 'Upload failed', data.error?.code || 'UPLOAD_ERR', res.status);
            }
            return data;
        },
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.carrierImports.all });
            if (onSuccess) onSuccess(res.data.id);
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (file) mutation.mutate();
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {mutation.isError && (
                <ErrorState message={mutation.error.message} className="mb-4 py-3 px-4" />
            )}
            
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">Carrier Source</label>
                    <select
                        value={carrier}
                        onChange={(e) => setCarrier(e.target.value)}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-slate-900"
                    >
                        <option value="AMERITAS">Ameritas</option>
                        <option value="MUTUAL_OF_OMAHA">Mutual of Omaha</option>
                        <option value="AIG">AIG</option>
                        <option value="NATIONAL_LIFE">National Life Group</option>
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">CSV Extract File</label>
                    <div className="mt-2 flex justify-center rounded-lg border border-dashed border-slate-700 px-6 py-10 bg-slate-800 hover:bg-slate-100 transition-colors">
                        <div className="text-center">
                            <UploadCloud className="mx-auto h-12 w-12 text-slate-300" aria-hidden="true" />
                            <div className="mt-4 flex text-sm leading-6 text-slate-600 justify-center">
                                <label className="relative cursor-pointer rounded-md bg-transparent font-semibold text-blue-600 focus-within:outline-none focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2 hover:text-blue-500">
                                    <span>Upload a file</span>
                                    <input type="file" className="sr-only" accept=".csv" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                                </label>
                                <p className="pl-1">or drag and drop</p>
                            </div>
                            <p className="text-xs leading-5 text-slate-500">{file ? file.name : 'CSV files only safely mapped structurally'}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={mutation.isPending}
                        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-100 shadow-xl ring-1 ring-inset ring-slate-300 hover:bg-slate-800/40 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                )}
                <button
                    type="submit"
                    disabled={mutation.isPending || !file}
                    className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xl hover:bg-blue-900/300 disabled:opacity-50 transition-colors"
                >
                    {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    Process Carrier Import
                </button>
            </div>
        </form>
    );
}
