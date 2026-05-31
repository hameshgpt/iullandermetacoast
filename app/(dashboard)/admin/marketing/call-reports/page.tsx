'use client';

import React, { useState, useEffect } from 'react';
import Papa from 'papaparse';
import { Upload, CheckCircle2, AlertTriangle, Play, RefreshCw, XCircle, ArrowRight, UserPlus, ShieldAlert } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

export default function CallReportsPage() {
    const [dragActive, setDragActive] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [previewData, setPreviewData] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [batches, setBatches] = useState<any[]>([]);
    const [unmatchedFacts, setUnmatchedFacts] = useState<any[]>([]);
    const [uploadStatus, setUploadStatus] = useState<'idle' | 'parsing' | 'previewing' | 'preview_ready' | 'committing' | 'committed' | 'error'>('idle');
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [rowCount, setRowCount] = useState<number>(0);
    const [largeFileWarning, setLargeFileWarning] = useState(false);
    
    // Alias creation form state
    const [users, setUsers] = useState<any[]>([]);
    const [selectedUnmatchedName, setSelectedUnmatchedName] = useState<string>('');
    const [selectedUserId, setSelectedUserId] = useState<string>('');
    const [aliasPhone, setAliasPhone] = useState<string>('');
    const [creatingAlias, setCreatingAlias] = useState(false);

    useEffect(() => {
        fetchBatches();
        fetchUnmatched();
        fetchUsers();
    }, []);

    const fetchBatches = async () => {
        try {
            const res = await fetch('/api/admin/call-reports/batches');
            const data = await res.json();
            if (data.ok) {
                setBatches(data.data);
            }
        } catch (e) {
            console.error('Error fetching batches:', e);
        }
    };

    const fetchUnmatched = async () => {
        try {
            const res = await fetch('/api/admin/call-reports/unmatched');
            const data = await res.json();
            if (data.ok) {
                setUnmatchedFacts(data.data);
            }
        } catch (e) {
            console.error('Error fetching unmatched facts:', e);
        }
    };

    const fetchUsers = async () => {
        try {
            const res = await fetch('/api/admin/users');
            const data = await res.json();
            if (data.ok) {
                // Filter users to only active agents/managers
                setUsers(data.data.filter((u: any) => ['AGENT', 'MANAGER'].includes(u.role)));
            }
        } catch (e) {
            console.error('Error fetching users:', e);
        }
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    };

    const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            handleFileSelect(e.target.files[0]);
        }
    };

    const handleFileSelect = (selectedFile: File) => {
        if (!selectedFile.name.endsWith('.csv')) {
            toast.error('Only Nextiva CSV files are supported.');
            return;
        }
        setFile(selectedFile);
        parseAndPreview(selectedFile);
    };

    const parseAndPreview = (csvFile: File) => {
        setLoading(true);
        setUploadStatus('parsing');
        setUploadError(null);
        Papa.parse(csvFile, {
            header: true,
            skipEmptyLines: true,
            complete: async (results) => {
                setRowCount(results.data.length);
                setLargeFileWarning(results.data.length > 15000);
                setUploadStatus('previewing');
                try {
                    const res = await fetch('/api/admin/call-reports/preview', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            filename: csvFile.name,
                            rows: results.data
                        })
                    });
                    if (!res.ok && res.status === 504) {
                        throw new Error(`Server timeout processing ${results.data.length} rows. The file may be too large — try splitting it into smaller batches.`);
                    }
                    const data = await res.json();
                    if (data.ok) {
                        setPreviewData(data.data);
                        setUploadStatus('preview_ready');
                        toast.success('Dry-run preview metrics calculated successfully!');
                    } else {
                        setUploadStatus('error');
                        setUploadError(data.error || 'Preview extraction failed.');
                        toast.error(data.error || 'Preview extraction failed.');
                    }
                } catch (err: any) {
                    const msg = err.message || 'Error executing preview. The server may have timed out.';
                    setUploadStatus('error');
                    setUploadError(msg);
                    toast.error(msg);
                } finally {
                    setLoading(false);
                }
            }
        });
    };

    const commitImport = async () => {
        if (!file || !previewData) return;
        setLoading(true);
        setUploadStatus('committing');
        setUploadError(null);
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: async (results) => {
                try {
                    const res = await fetch('/api/admin/call-reports/commit', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            filename: file.name,
                            sourceSystem: 'Nextiva / Dialer',
                            rows: results.data
                        })
                    });
                    if (!res.ok && res.status === 504) {
                        throw new Error(`Server timeout committing ${results.data.length} rows. The import may still be processing — check batch history before retrying.`);
                    }
                    const data = await res.json();
                    if (data.ok) {
                        setUploadStatus('committed');
                        toast.success(`Committed! ${data.data.factCount} call facts created, batch ${data.data.batchId.substring(0, 8)}...`);
                        setFile(null);
                        setPreviewData(null);
                        setRowCount(0);
                        fetchBatches();
                        fetchUnmatched();
                    } else {
                        setUploadStatus('error');
                        setUploadError(data.error || 'Commit failed.');
                        toast.error(data.error || 'Commit failed.');
                    }
                } catch (err: any) {
                    const msg = err.message || 'Error committing data. The server may have timed out.';
                    setUploadStatus('error');
                    setUploadError(msg);
                    toast.error(msg);
                } finally {
                    setLoading(false);
                }
            }
        });
    };

    const handleRollback = async (batchId: string) => {
        if (!confirm('Are you absolutely sure you want to rollback this batch? All imported legs, call facts, and spend allocations for this batch will be permanently deleted.')) {
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`/api/admin/call-reports/batches?id=${batchId}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.ok) {
                toast.success('Batch successfully rolled back.');
                fetchBatches();
                fetchUnmatched();
            } else {
                toast.error(data.error || 'Rollback failed.');
            }
        } catch (e: any) {
            toast.error(e.message || 'Error executing rollback.');
        } finally {
            setLoading(false);
        }
    };

    const handleCreateAlias = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedUnmatchedName || !selectedUserId) {
            toast.error('Unmatched agent name and user matching are required.');
            return;
        }
        setCreatingAlias(true);
        try {
            const res = await fetch('/api/admin/call-reports/unmatched', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    aliasName: selectedUnmatchedName,
                    userId: selectedUserId,
                    phoneOrExtension: aliasPhone || null
                })
            });
            const data = await res.json();
            if (data.ok) {
                toast.success('Alias created and call facts updated successfully.');
                setSelectedUnmatchedName('');
                setSelectedUserId('');
                setAliasPhone('');
                fetchUnmatched();
                fetchBatches();
            } else {
                toast.error(data.error || 'Alias mapping failed.');
            }
        } catch (err: any) {
            toast.error(err.message || 'Error mapping alias.');
        } finally {
            setCreatingAlias(false);
        }
    };

    return (
        <div className="space-y-8 max-w-7xl mx-auto">
            <Toaster position="top-right" />

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5">
                    <Upload className="w-64 h-64 text-brand-navy" />
                </div>
                <div className="max-w-2xl">
                    <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                        <Upload className="w-5 h-5 text-brand-navy" />
                        Nextiva Dialer Ingestion
                    </h2>
                    <p className="text-slate-400 mt-2 text-sm">
                        Upload daily/weekly Universal Nextiva call log tables. This service compiles legs into sessions, resolves DID carrier inventory, enforces multi-org membership bounds, and distributes carrier spend proportionally over qualified unique calls.
                    </p>
                </div>

                {/* Upload drag drop zone */}
                <div className="mt-6">
                    {!file ? (
                        <div 
                            onDragEnter={handleDrag}
                            onDragOver={handleDrag}
                            onDragLeave={handleDrag}
                            onDrop={handleDrop}
                            className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer relative ${dragActive ? 'border-brand-navy bg-slate-800/50 scale-[1.01]' : 'border-slate-800 bg-slate-950/40 hover:border-slate-700'}`}
                        >
                            <input 
                                type="file" 
                                accept=".csv" 
                                onChange={handleFileInput} 
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                            <Upload className="w-12 h-12 text-slate-500 mx-auto mb-4" />
                            <p className="text-slate-300 font-semibold text-sm">Drag & drop your Nextiva report CSV here</p>
                            <p className="text-slate-500 text-xs mt-1">or click to browse from files</p>
                        </div>
                    ) : (
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                            <div>
                                <p className="text-slate-300 font-semibold text-sm">{file.name}</p>
                                <p className="text-slate-500 text-xs mt-1">{(file.size / 1024).toFixed(1)} KB • CSV Document</p>
                            </div>
                            <div className="flex gap-3">
                                <button 
                                    onClick={() => { setFile(null); setPreviewData(null); setUploadStatus('idle'); setUploadError(null); setRowCount(0); setLargeFileWarning(false); }}
                                    className="px-4 py-2 border border-slate-800 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-900 transition-colors text-xs font-semibold"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={commitImport}
                                    disabled={loading || !previewData}
                                    className="px-5 py-2 bg-brand-navy hover:bg-brand-navy/90 text-white rounded-lg transition-colors text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-brand-navy/20"
                                >
                                    {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                                    Commit Ingestion
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Progress state indicator */}
                {loading && (
                    <div className="mt-4 flex items-center justify-center gap-3 p-4 bg-slate-950/40 border border-slate-800 rounded-xl">
                        <RefreshCw className="w-5 h-5 text-brand-navy animate-spin" />
                        <span className="text-sm text-slate-300 font-medium">
                            {uploadStatus === 'parsing' && `Parsing ${file?.name || 'CSV'}...`}
                            {uploadStatus === 'previewing' && `Reconstructing sessions from ${rowCount.toLocaleString()} rows — this may take 1-2 minutes for large files...`}
                            {uploadStatus === 'committing' && `Committing ${rowCount.toLocaleString()} rows — inserting call facts and recalculating spend allocation...`}
                            {!['parsing', 'previewing', 'committing'].includes(uploadStatus) && 'Reconstructing sessions and resolving CRM assets...'}
                        </span>
                    </div>
                )}

                {/* Error state with retry */}
                {uploadError && !loading && (
                    <div className="mt-4 flex items-center justify-between gap-3 p-4 bg-red-950/40 border border-red-800 rounded-xl">
                        <div className="flex items-center gap-3">
                            <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                            <span className="text-sm text-red-300 font-medium">{uploadError}</span>
                        </div>
                        <button
                            onClick={() => { setUploadError(null); if (file) parseAndPreview(file); }}
                            className="px-4 py-2 bg-red-900 hover:bg-red-800 border border-red-700 text-red-200 rounded-lg text-xs font-semibold transition-colors flex-shrink-0"
                        >
                            Retry Preview
                        </button>
                    </div>
                )}

                {/* Large file warning */}
                {largeFileWarning && (
                    <div className="mt-4 flex items-center gap-3 p-4 bg-amber-950/40 border border-amber-800 rounded-xl">
                        <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                        <span className="text-sm text-amber-300 font-medium">
                            Large file detected ({rowCount.toLocaleString()} rows). Import may take several minutes. Do not close this page.
                        </span>
                    </div>
                )}
                {/* Live Dry-run Preview Panels */}
                {previewData && (
                    <div className="mt-8 space-y-6">
                        <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-1.5 border-b border-slate-800 pb-3">
                            <CheckCircle2 className="w-5 h-5 text-green-500" />
                            Dry-Run Preview Diagnostics
                        </h3>

                        {/* Metrices Cards */}
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                                <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Raw Call Legs</p>
                                <p className="text-xl font-bold text-slate-200 mt-1">{previewData.raw_row_count}</p>
                            </div>
                            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                                <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Estimated Sessions</p>
                                <p className="text-xl font-bold text-slate-200 mt-1">{previewData.estimated_sessions}</p>
                            </div>
                            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                                <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Unique Callers</p>
                                <p className="text-xl font-bold text-slate-200 mt-1">{previewData.unique_callers}</p>
                            </div>
                            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                                <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Qualified Inbound</p>
                                <p className="text-xl font-bold text-green-400 mt-1">{previewData.qualified_calls}</p>
                            </div>
                            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                                <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Review Required</p>
                                <p className="text-xl font-bold text-amber-400 mt-1">
                                    {previewData.unmatched_agents + previewData.unmatched_carriers}
                                </p>
                            </div>
                        </div>

                        {/* Reconstruction Preview Table */}
                        <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/20">
                            <div className="p-4 bg-slate-950/80 border-b border-slate-800">
                                <h4 className="text-sm font-semibold text-slate-300">Reconstructed Call Fact Samples (First 15 Rows)</h4>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
                                            <th className="p-3">Caller Phone</th>
                                            <th className="p-3">DID / Dialed</th>
                                            <th className="p-3">Carrier Match</th>
                                            <th className="p-3">Talk Agent</th>
                                            <th className="p-3">Call Time</th>
                                            <th className="p-3">Duration (s)</th>
                                            <th className="p-3">Status</th>
                                            <th className="p-3">Qualified</th>
                                            <th className="p-3">Match Trust</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800 text-slate-300">
                                        {previewData.reconstructed_preview.map((row: any, i: number) => (
                                            <tr key={i} className="hover:bg-slate-900/40">
                                                <td className="p-3 font-mono">{row.caller_phone}</td>
                                                <td className="p-3 font-mono">{row.did}</td>
                                                <td className="p-3">{row.carrier}</td>
                                                <td className="p-3 font-medium">{row.agent_name}</td>
                                                <td className="p-3 text-slate-500">{new Date(row.call_time).toLocaleString()}</td>
                                                <td className="p-3 font-semibold">{row.duration}s</td>
                                                <td className="p-3">
                                                    <span className={`px-2 py-0.5 rounded font-semibold text-[10px] ${row.answered_status === 'Answered' ? 'bg-green-950 text-green-400' : 'bg-red-950 text-red-400'}`}>
                                                        {row.answered_status}
                                                    </span>
                                                </td>
                                                <td className="p-3">
                                                    <span className={`px-2 py-0.5 rounded font-semibold text-[10px] ${row.is_qualified ? 'bg-emerald-950 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
                                                        {row.is_qualified ? 'Yes' : 'No'}
                                                    </span>
                                                </td>
                                                <td className="p-3">
                                                    <span className={`px-2 py-0.5 rounded font-semibold text-[10px] ${row.confidence === 'HIGH' ? 'bg-green-950 text-green-400' : row.confidence === 'MEDIUM' ? 'bg-amber-950 text-amber-400' : 'bg-red-950 text-red-400'}`}>
                                                        {row.confidence}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Unmatched / Review queue resolution panel */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Unmatched list */}
                <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
                    <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2 border-b border-slate-800 pb-3">
                        <ShieldAlert className="w-5 h-5 text-amber-400" />
                        Membership Review / Unmatched Agent Queue
                    </h3>
                    <p className="text-slate-400 text-xs mt-1.5">
                        These calls are flagged as <span className="font-semibold text-amber-400">Needs Review</span> because the matched agent has no active primary membership, multiple memberships, or are completely unmatched in the CRM.
                    </p>

                    <div className="mt-4 overflow-hidden border border-slate-800 rounded-xl bg-slate-950/20 max-h-[360px] overflow-y-auto">
                        {unmatchedFacts.length === 0 ? (
                            <div className="p-8 text-center text-slate-500 text-sm">
                                Empty Review Queue. All ingested agents and memberships are perfectly attributed.
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 sticky top-0">
                                        <th className="p-3">Inbound Phone</th>
                                        <th className="p-3">Dialer Name</th>
                                        <th className="p-3">Carrier</th>
                                        <th className="p-3">Reason</th>
                                        <th className="p-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800 text-slate-300">
                                    {unmatchedFacts.map((row: any) => (
                                        <tr key={row.id} className="hover:bg-slate-900/40">
                                            <td className="p-3 font-mono">{row.from_phone_normalized}</td>
                                            <td className="p-3 font-medium text-amber-300">{row.agent_name_raw || 'Unmatched Agent'}</td>
                                            <td className="p-3">{row.carrier_name || 'Unmatched DID'}</td>
                                            <td className="p-3 text-slate-400">
                                                {!row.agent_id ? 'Unmatched Dialer Name' : !row.organization_id ? 'Missing Primary Membership' : 'Review Required'}
                                            </td>
                                            <td className="p-3 text-right">
                                                <button 
                                                    onClick={() => setSelectedUnmatchedName(row.agent_name_raw)}
                                                    className="px-3 py-1 bg-amber-950 hover:bg-amber-900 border border-amber-800 text-amber-300 rounded font-semibold text-[10px] transition-colors"
                                                >
                                                    Map Name
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* Form column */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
                    <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2 border-b border-slate-800 pb-3">
                        <UserPlus className="w-5 h-5 text-brand-navy" />
                        Resolve Dialer Alias
                    </h3>
                    <form onSubmit={handleCreateAlias} className="mt-4 space-y-4 text-sm">
                        <div>
                            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Unmatched Dialer Name</label>
                            <input 
                                type="text"
                                required
                                value={selectedUnmatchedName}
                                onChange={(e) => setSelectedUnmatchedName(e.target.value)}
                                placeholder="Enter dialer name, e.g. Vincent byron"
                                className="w-full mt-1.5 p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-brand-navy text-xs"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Map to Active CRM User</label>
                            <select
                                required
                                value={selectedUserId}
                                onChange={(e) => setSelectedUserId(e.target.value)}
                                className="w-full mt-1.5 p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-brand-navy text-xs"
                            >
                                <option value="">-- Select Active Agent / Manager --</option>
                                {users.map(u => (
                                    <option key={u.id} value={u.id}>
                                        {u.first_name} {u.last_name} ({u.role})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Alias Phone / Extension (Optional)</label>
                            <input 
                                type="text"
                                value={aliasPhone}
                                onChange={(e) => setAliasPhone(e.target.value)}
                                placeholder="Enter extension or matched phone number"
                                className="w-full mt-1.5 p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-brand-navy text-xs"
                            />
                        </div>

                        <button 
                            type="submit"
                            disabled={creatingAlias || !selectedUnmatchedName || !selectedUserId}
                            className="w-full mt-2 px-4 py-2.5 bg-brand-navy hover:bg-brand-navy/90 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-lg shadow-brand-navy/20"
                        >
                            {creatingAlias ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                            Create Agent Alias & Update
                        </button>
                    </form>
                </div>
            </div>

            {/* Upload History List */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
                <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2 border-b border-slate-800 pb-3">
                    <RefreshCw className="w-5 h-5 text-brand-navy" />
                    Ingestion Batch History
                </h3>
                
                <div className="mt-4 overflow-hidden border border-slate-800 rounded-xl bg-slate-950/20">
                    {batches.length === 0 ? (
                        <div className="p-8 text-center text-slate-500 text-sm">
                            No batches successfully uploaded yet. Please ingest a Nextiva dialer CSV to begin tracking call attribution.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
                                        <th className="p-4">Original Filename</th>
                                        <th className="p-4">Source System</th>
                                        <th className="p-4">Import Time</th>
                                        <th className="p-4">Raw Legs</th>
                                        <th className="p-4">Sessions</th>
                                        <th className="p-4">Qualified Callers</th>
                                        <th className="p-4">Status</th>
                                        <th className="p-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800 text-slate-300">
                                    {batches.map((batch: any) => (
                                        <tr key={batch.id} className="hover:bg-slate-900/40">
                                            <td className="p-4 font-semibold text-slate-200">{batch.original_filename}</td>
                                            <td className="p-4">{batch.source_system}</td>
                                            <td className="p-4 text-slate-500">{new Date(batch.imported_at).toLocaleString()}</td>
                                            <td className="p-4 font-semibold">{batch.row_count} rows</td>
                                            <td className="p-4">{batch.row_count > 0 ? (batch.row_count * 0.3).toFixed(0) : 0} sessions</td>
                                            <td className="p-4 text-emerald-400 font-semibold">{batch.qualified_calls || 0} calls</td>
                                            <td className="p-4">
                                                <span className={`px-2.5 py-0.5 rounded-full font-semibold text-[10px] ${batch.status === 'COMMITTED' ? 'bg-green-950 text-green-400 border border-green-800' : 'bg-amber-950 text-amber-400 border border-amber-800'}`}>
                                                    {batch.status}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right">
                                                <button 
                                                    onClick={() => handleRollback(batch.id)}
                                                    className="px-3 py-1 bg-red-950 hover:bg-red-900 border border-red-800 text-red-300 rounded font-semibold text-[10px] transition-colors"
                                                >
                                                    Rollback Batch
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
