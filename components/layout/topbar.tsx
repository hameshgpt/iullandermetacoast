import * as React from 'react';
import { Search, Menu } from 'lucide-react';
import { AppUser } from '@/lib/db/with-db-session';
import { NotificationsMenu } from '@/components/ui/notifications-menu';

export function Topbar({ user }: { user: AppUser }) {
    const handleSearchClick = () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
    };

    return (
        <header className="h-16 flex items-center justify-between px-6 bg-white/95 backdrop-blur-md border-b border-brand-border/60 z-10">
            <div className="flex items-center gap-4 flex-1">
                <button className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-slate-600 transition-colors">
                    <Menu className="h-5 w-5" />
                </button>
                <div className="relative max-w-xl w-full hidden sm:block">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400" />
                    <button 
                        onClick={handleSearchClick}
                        className="w-full text-left relative pl-10 pr-4 py-2 bg-slate-100/50 hover:bg-slate-100 border border-slate-200/60 hover:border-slate-300 rounded-lg text-sm text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:bg-white transition-all shadow-sm group"
                    >
                        Search clients, policies, recruiters, or commands...
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400 border border-slate-200/80 rounded px-1.5 py-0.5 bg-white font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.02)] group-hover:border-slate-300 transition-colors">⌘K</span>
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
                    <div className="w-10 h-10 rounded-full bg-brand-light flex items-center justify-center text-brand-navy border border-brand-border/80 font-bold shadow-sm ring-2 ring-white">
                        {user?.first_name ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}` : user?.role?.[0] || 'U'}
                    </div>
                </div>
            </div>
        </header>
    );
}
