import * as React from 'react';
import { Search, Menu } from 'lucide-react';
import { AppUser } from '@/lib/db/with-db-session';
import { NotificationsMenu } from '@/components/ui/notifications-menu';

export function Topbar({ user }: { user: AppUser }) {
    const handleSearchClick = () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
    };

    return (
        <header className="h-16 flex items-center justify-between px-6 bg-white border-b border-gray-200">
            <div className="flex items-center gap-4 flex-1">
                <button className="lg:hidden p-2 -ml-2 text-gray-400 hover:text-gray-600">
                    <Menu className="h-5 w-5" />
                </button>
                <div className="relative max-w-xl w-full hidden sm:block">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <button 
                        onClick={handleSearchClick}
                        className="w-full text-left relative pl-9 pr-4 py-2 bg-gray-50 border border-transparent hover:border-gray-200 rounded-lg text-sm text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-sm"
                    >
                        Search clients, policies, recruiters, or commands...
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400 border border-slate-200 rounded px-1.5 py-0.5 bg-white font-semibold">⌘K</span>
                    </button>
                </div>
            </div>
            
            <div className="flex items-center gap-5">
                <NotificationsMenu />
                <div className="hidden sm:flex items-center gap-3">
                    <div className="flex flex-col items-end">
                        <span className="text-sm font-bold text-slate-800 leading-none">
                            {user?.first_name} {user?.last_name}
                        </span>
                        <span className="text-[10px] font-bold tracking-widest text-brand-accent uppercase mt-1">
                            {user?.role}
                        </span>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-brand-light flex items-center justify-center text-brand-navy border border-brand-border font-bold shadow-inner">
                        {user?.first_name ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}` : user?.role?.[0] || 'U'}
                    </div>
                </div>
            </div>
        </header>
    );
}
