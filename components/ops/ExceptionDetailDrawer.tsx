'use client';

export function ExceptionDetailDrawer({ exception, onClose }: { exception: any, onClose: () => void }) {
    if (!exception) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-hidden" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
            <div className="absolute inset-0 bg-slate-8000 bg-opacity-75 transition-opacity" onClick={onClose}></div>
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
                <div className="pointer-events-auto w-screen max-w-md">
                    <div className="flex h-full flex-col overflow-y-scroll bg-slate-900 shadow-xl">
                        <div className="px-4 py-6 bg-slate-800 border-b sm:px-6">
                            <div className="flex items-start justify-between">
                                <h2 className="text-lg font-medium text-slate-100" id="slide-over-title">Exception Details</h2>
                                <div className="ml-3 flex h-7 items-center">
                                    <button onClick={onClose} className="rounded-md bg-slate-900 text-slate-400 hover:text-slate-500">
                                        <span className="sr-only">Close panel</span>
                                        X
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="relative flex-1 px-4 py-6 sm:px-6 space-y-6">
                            <div>
                                <h3 className="text-sm font-medium text-slate-500">Reason Code</h3>
                                <p className="mt-1 text-sm text-slate-100">{exception.reason_code}</p>
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-slate-500">Target Entity</h3>
                                <p className="mt-1 text-sm text-slate-100">{exception.target_entity_type} / {exception.target_entity_id}</p>
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-slate-500">Label</h3>
                                <p className="mt-1 text-sm text-slate-100">{exception.reason_label}</p>
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-slate-500">Recommended Actions</h3>
                                <ul className="mt-1 text-sm text-slate-100 list-disc pl-5">
                                    {exception.recommended_repair_types.map((rt: string) => (
                                        <li key={rt}>{rt}</li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
