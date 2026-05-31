import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Upload, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import Papa from 'papaparse';

export function CsvImportModal({ onClose }: { onClose: () => void }) {
    const queryClient = useQueryClient();
    const [file, setFile] = React.useState<File | null>(null);
    const [preview, setPreview] = React.useState<any>(null);

    const importMutation = useMutation({
        mutationFn: (data: any) => apiClient('/api/admin/mapping/campaigns/csv', { method: 'POST', body: JSON.stringify(data) }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['campaign_mappings'] });
            onClose();
        }
    });

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (f) {
            setFile(f);
            parseCsv(f);
        }
    };

    const parseCsv = (f: File) => {
        Papa.parse(f, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                const validRows: any[] = [];
                const invalidRows: any[] = [];
                
                results.data.forEach((row: any, i) => {
                    const errors: string[] = [];
                    
                    if (!row.carrier) errors.push('Missing carrier');
                    if (row.did_number && !row.did_number.match(/[0-9]/)) errors.push('Invalid DID format');
                    if (row.allocation_mode === 'DIRECT_AGENT' && !row.agent_id) errors.push('DIRECT_AGENT requires agent_id');
                    if (row.allocation_mode === 'DIRECT_ORG' && !row.organization_id) errors.push('DIRECT_ORG requires organization_id');
                    if (row.effective_end_date && row.effective_start_date && new Date(row.effective_end_date) < new Date(row.effective_start_date)) {
                        errors.push('End date before start date');
                    }

                    if (errors.length > 0) {
                        invalidRows.push({ rowNumber: i + 2, data: row, errors });
                    } else {
                        validRows.push(row);
                    }
                });

                setPreview({ validRows, invalidRows, total: results.data.length });
            }
        });
    };

    const handleConfirm = () => {
        if (!preview || preview.validRows.length === 0) return;
        importMutation.mutate({ rows: preview.validRows });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-slate-900 rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col">
                <div className="p-6 border-b border-slate-800 shrink-0">
                    <h2 className="text-xl font-semibold text-slate-100">Import CSV Mappings</h2>
                    <p className="text-sm text-slate-500 mt-1">Upload a CSV file to bulk create or update attribution mappings.</p>
                </div>
                <div className="flex-1 overflow-y-auto p-6">
                    {!preview ? (
                        <div className="border-2 border-dashed border-slate-800 rounded-xl p-12 text-center hover:bg-slate-800/40 transition-colors">
                            <Upload className="w-8 h-8 text-slate-400 mx-auto mb-4" />
                            <h3 className="text-sm font-semibold text-slate-100 mb-1">Click to upload or drag and drop</h3>
                            <p className="text-xs text-slate-500 mb-4">CSV up to 5MB</p>
                            <label className="cursor-pointer inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-brand-navy bg-brand-navy/10 hover:bg-brand-navy/20 rounded-lg">
                                Select File
                                <input type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
                            </label>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="grid grid-cols-3 gap-4">
                                <div className="p-4 bg-slate-800 rounded-xl border border-slate-800">
                                    <div className="text-sm text-slate-500 mb-1">Total Rows</div>
                                    <div className="text-2xl font-semibold text-slate-100">{preview.total}</div>
                                </div>
                                <div className="p-4 bg-emerald-900/30 rounded-xl border border-emerald-200">
                                    <div className="flex items-center gap-2 text-sm text-emerald-400 mb-1">
                                        <CheckCircle2 className="w-4 h-4" /> Valid to Import
                                    </div>
                                    <div className="text-2xl font-semibold text-emerald-800">{preview.validRows.length}</div>
                                </div>
                                <div className="p-4 bg-rose-900/30 rounded-xl border border-red-200">
                                    <div className="flex items-center gap-2 text-sm text-rose-400 mb-1">
                                        <XCircle className="w-4 h-4" /> Invalid
                                    </div>
                                    <div className="text-2xl font-semibold text-red-800">{preview.invalidRows.length}</div>
                                </div>
                            </div>

                            {preview.invalidRows.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-semibold text-slate-100 mb-3 flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4 text-amber-500" /> 
                                        Validation Errors
                                    </h4>
                                    <div className="border border-slate-800 rounded-lg overflow-hidden">
                                        <table className="w-full text-left text-sm whitespace-nowrap">
                                            <thead className="bg-slate-800 border-b border-slate-800 text-slate-500">
                                                <tr>
                                                    <th className="px-4 py-2 font-medium">Row</th>
                                                    <th className="px-4 py-2 font-medium">Errors</th>
                                                    <th className="px-4 py-2 font-medium">Carrier</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-800">
                                                {preview.invalidRows.slice(0, 10).map((ir: any, idx: number) => (
                                                    <tr key={idx} className="bg-rose-900/30/30">
                                                        <td className="px-4 py-2 text-slate-600 font-mono text-xs">{ir.rowNumber}</td>
                                                        <td className="px-4 py-2 text-rose-400">{ir.errors.join(', ')}</td>
                                                        <td className="px-4 py-2 text-slate-600">{ir.data.carrier || '-'}</td>
                                                    </tr>
                                                ))}
                                                {preview.invalidRows.length > 10 && (
                                                    <tr><td colSpan={3} className="px-4 py-2 text-center text-slate-500 text-xs">...and {preview.invalidRows.length - 10} more</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-2">Invalid rows will be skipped during import.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                <div className="p-6 border-t border-slate-800 flex items-center justify-between bg-slate-800 shrink-0">
                    <button type="button" onClick={() => setPreview(null)} className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors">
                        Upload Different File
                    </button>
                    <div className="flex items-center gap-3">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors">
                            Cancel
                        </button>
                        <button 
                            type="button" 
                            disabled={!preview || preview.validRows.length === 0 || importMutation.isPending} 
                            onClick={handleConfirm}
                            className="px-4 py-2 text-sm font-medium text-white bg-brand-navy hover:bg-brand-navy/90 rounded-lg transition-colors disabled:opacity-50"
                        >
                            {importMutation.isPending ? 'Importing...' : `Import ${preview?.validRows.length || 0} Rows`}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
