'use client';

import * as React from 'react';
import { Bell, Check, Clock, UserIcon } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import toast from 'react-hot-toast';

export function NotificationBell() {
    const [isOpen, setIsOpen] = React.useState(false);
    const queryClient = useQueryClient();
    const dropdownRef = React.useRef<HTMLDivElement>(null);

    const { data: notifData } = useQuery({
        queryKey: ['notifications'],
        queryFn: async () => {
            const res = await apiClient<any>('/api/notifications');
            return res.data;
        },
        refetchInterval: 60000 // Poll every minute natively efficiently
    });

    const markReadMutation = useMutation({
        mutationFn: (id: string) => apiClient(`/api/notifications/${id}/read`, { method: 'PATCH' }),
        onSuccess: () => {
             queryClient.invalidateQueries({ queryKey: ['notifications'] });
        }
    });

    React.useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const notifications = (notifData as any)?.notifications || [];
    const unreadCount = (notifData as any)?.unreadCount || 0;

    return (
        <div className="relative" ref={dropdownRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="relative p-2 text-slate-500 hover:text-slate-300 rounded-full hover:bg-slate-100 transition-colors group"
            >
                <Bell className="h-5 w-5 group-hover:scale-110 transition-transform" />
                {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-900/300 ring-2 ring-white text-[9px] font-bold text-white">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900 rounded-xl shadow-xl border border-slate-800 z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-800 bg-slate-800 flex items-center justify-between">
                        <h3 className="font-semibold text-slate-200 text-sm">Notifications</h3>
                        {unreadCount > 0 && (
                            <span className="text-xs bg-brand-light text-brand-navy px-2 py-0.5 rounded-full font-medium">
                                {unreadCount} new
                            </span>
                        )}
                    </div>
                    
                    <div className="max-h-96 overflow-y-auto w-full custom-scrollbar">
                        {notifications.length === 0 ? (
                            <div className="py-8 px-4 text-center">
                                <Bell className="h-8 w-8 text-slate-300 mx-auto mb-2 opacity-50" />
                                <p className="text-slate-500 text-sm">You are all caught up.</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-800">
                                {notifications.map((n: any) => (
                                    <div 
                                        key={n.id} 
                                        className={`p-4 flex gap-3 transition-colors hover:bg-slate-800/40 cursor-default ${!n.is_read ? 'bg-blue-900/30/50' : ''}`}
                                    >
                                        <div className="mt-0.5 relative flex-shrink-0">
                                            {n.type === 'SLA_BREACH' ? (
                                                <div className="h-8 w-8 rounded-full bg-red-100 flex items-center justify-center">
                                                    <Clock className="w-4 h-4 text-rose-400" />
                                                </div>
                                            ) : (
                                                <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                                                    <UserIcon className="w-4 h-4 text-blue-600" />
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-sm tracking-tight ${!n.is_read ? 'font-semibold text-slate-100' : 'font-medium text-slate-300'}`}>
                                                {n.title}
                                            </p>
                                            <p className="text-[13px] text-slate-500 mt-0.5 leading-snug truncate text-wrap break-words">{n.message}</p>
                                            <p className="text-[11px] text-slate-400 mt-1.5 font-mono">
                                                {new Date(n.created_at).toLocaleDateString()} {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                        {!n.is_read && (
                                            <button
                                                onClick={() => markReadMutation.mutate(n.id)}
                                                className="self-center p-1.5 text-blue-600 hover:bg-blue-100 rounded-md transition tooltip-trigger flex-shrink-0"
                                                title="Mark as read"
                                            >
                                                <Check className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
