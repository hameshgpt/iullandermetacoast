import * as React from 'react';
import { X } from 'lucide-react';

interface SidePanelProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
}

export function SidePanel({ isOpen, onClose, title, children }: SidePanelProps) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-sm transition-opacity">
            <div className="absolute inset-y-0 right-0 flex max-w-full pl-10">
                <div className="w-screen max-w-md pointer-events-auto transform transition duration-300 ease-in-out">
                    <div className="flex h-full flex-col bg-slate-900 shadow-2xl">
                        <div className="bg-slate-950 px-4 py-6 sm:px-6 border-b border-slate-800 flex items-center justify-between">
                            <h2 className="text-lg font-semibold leading-6 text-slate-200" id="slide-over-title">
                                {title}
                            </h2>
                            <button
                                type="button"
                                className="relative rounded-md text-slate-500 hover:text-slate-300 focus:outline-none"
                                onClick={onClose}
                            >
                                <X className="h-6 w-6" aria-hidden="true" />
                            </button>
                        </div>
                        <div className="relative flex-1 px-4 py-6 sm:px-6 overflow-y-auto custom-scrollbar">
                            {children}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
