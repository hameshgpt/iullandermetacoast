'use client';

export function RepairActionDetailDrawer({ repair, onClose }: { repair: any, onClose: () => void }) {
    if (!repair) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-hidden" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
            <div className="absolute inset-0 bg-slate-8000 bg-opacity-75 transition-opacity" onClick={onClose}></div>
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
                <div className="pointer-events-auto w-screen max-w-2xl">
                    <div className="flex h-full flex-col overflow-y-scroll bg-slate-900 shadow-xl">
                        <div className="px-4 py-6 bg-slate-800 border-b sm:px-6">
                            <div className="flex items-start justify-between">
                                <h2 className="text-lg font-medium text-slate-100" id="slide-over-title">Repair Action Detail</h2>
                                <div className="ml-3 flex h-7 items-center">
                                    <button onClick={onClose} className="rounded-md bg-slate-900 text-slate-400 hover:text-slate-500">
                                        <span className="sr-only">Close panel</span>
                                        X
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="relative flex-1 px-4 py-6 sm:px-6 space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <h3 className="text-xs font-semibold text-slate-500 uppercase">Repair ID</h3>
                                    <p className="mt-1 text-sm text-slate-100">{repair.id}</p>
                                </div>
                                <div>
                                    <h3 className="text-xs font-semibold text-slate-500 uppercase">Status</h3>
                                    <p className="mt-1 text-sm font-medium">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${repair.status === 'SUCCEEDED' ? 'bg-green-100 text-green-800' : repair.status === 'FAILED' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-200'}`}>
                                            {repair.status}
                                        </span>
                                    </p>
                                </div>
                                <div className="col-span-2">
                                    <h3 className="text-xs font-semibold text-slate-500 uppercase">Operator Note</h3>
                                    <p className="mt-1 text-sm bg-slate-800 p-3 rounded border text-slate-300 italic">&quot;{repair.note}&quot;</p>
                                </div>
                            </div>
                            
                            <div>
                                <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Before Snapshot</h3>
                                <pre className="text-xs bg-slate-900 text-slate-50 p-4 rounded overflow-x-auto">
                                    {JSON.stringify(repair.before_snapshot, null, 2)}
                                </pre>
                            </div>
                            
                            <div>
                                <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">After Snapshot / Result</h3>
                                <pre className="text-xs bg-slate-900 text-slate-50 p-4 rounded overflow-x-auto">
                                    {JSON.stringify(repair.after_snapshot || repair.result_payload, null, 2)}
                                </pre>
                            </div>
                            
                            {repair.error_message && (
                                <div>
                                    <h3 className="text-xs font-semibold text-rose-400 uppercase mb-2">Error Message</h3>
                                    <pre className="text-xs bg-rose-900/30 text-red-900 p-4 rounded border border-red-200 overflow-x-auto">
                                        {repair.error_message}
                                    </pre>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
