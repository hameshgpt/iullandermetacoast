import * as React from 'react';
import { Bell, Search, Menu } from 'lucide-react';
import { AppUser } from '@/lib/db/with-db-session';

export function Topbar({ user }: { user: AppUser }) {
    return (
        <header className="h-16 flex items-center justify-between px-6 bg-white border-b border-gray-200">
            <div className="flex items-center gap-4 flex-1">
                <button className="lg:hidden p-2 -ml-2 text-gray-400 hover:text-gray-600">
                    <Menu className="h-5 w-5" />
                </button>
                <div className="relative max-w-xl w-full hidden sm:block">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input 
                        type="search" 
                        placeholder="Search leads, clients, applications, policies..." 
                        className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-transparent hover:border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-sm"
                    />
                </div>
            </div>
            
            <div className="flex items-center gap-5">
                <button className="relative p-2 text-gray-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition-colors group">
                    <Bell className="h-5 w-5 group-hover:scale-110 transition-transform" />
                    <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" />
                </button>
                        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-sm">
                            {user?.first_name ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}` : user?.role?.[0] || 'U'}
                        </div>
            </div>
        </header>
    );
}
