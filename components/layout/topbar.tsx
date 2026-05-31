import * as React from 'react';
import { Search, Menu } from 'lucide-react';
import { AppUser } from '@/lib/db/with-db-session';
import { NotificationsMenu } from '@/components/ui/notifications-menu';

export function Topbar({ user }: { user: AppUser }) {
    const handleSearchClick = () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
    };

    return (
        <header className="h-16 flex items-center justify-between px-6 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 z-10">
            <div className="flex items-center gap-4 flex-1">
                <button className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-slate-200 transition-colors">
                    <Menu className="h-5 w-5" />
                </button>
                <div className="relative max-w-xl w-full hidden sm:block">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-500" />
                    <button 
                        onClick={handleSearchClick}
                        className="w-full text-left relative pl-10 pr-4 py-2 bg-slate-950/60 hover:bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-lg text-sm text-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-colors group"
                    >
                        Search clients, policies, recruiters, or commands...
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 border border-slate-700 rounded px-1.5 py-0.5 bg-slate-800 font-medium group-hover:border-slate-600 transition-colors">⌘K</span>
                    </button>
                </div>
            </div>

            <div className="flex items-center gap-5">
                <NotificationsMenu />
                <div className="hidden sm:flex items-center gap-3">
                    <div className="flex flex-col items-end">
                        <span className="text-sm font-medium text-slate-200 leading-none">
                            {user?.first_name} {user?.last_name}
                        </span>
                        <span className="text-[10px] font-medium tracking-wider text-slate-500 uppercase mt-1">
                            {user?.role}
                        </span>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 border border-slate-700 font-medium text-sm">
                        {user?.first_name ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}` : user?.role?.[0] || 'U'}
                    </div>
                </div>
            </div>
        </header>
    );
}
