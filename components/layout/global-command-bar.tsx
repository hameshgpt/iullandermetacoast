'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Search, UserPlus, FileText, X, Command } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useInfiniteQuery } from '@tanstack/react-query';

// We implement custom hook natively to avoid dependency overhead natively
function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = React.useState<T>(value);
    React.useEffect(() => {
        const handler = setTimeout(() => setDebouncedValue(value), delay);
        return () => clearTimeout(handler);
    }, [value, delay]);
    return debouncedValue;
}

export function GlobalCommandBar() {
    const [isOpen, setIsOpen] = React.useState(false);
    const [query, setQuery] = React.useState('');
    const debouncedQuery = useDebounce(query, 300);
    const router = useRouter();
    const limit = 10;
    const MAX_PAGES = 5;

    React.useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                setIsOpen(true);
            }
            if (e.key === 'Escape') {
                setIsOpen(false);
                setQuery('');
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const { 
        data: response, 
        isLoading, 
        isFetchingNextPage,
        fetchNextPage,
        hasNextPage
    } = useInfiniteQuery({
        queryKey: ['global-search', debouncedQuery],
        queryFn: ({ pageParam = 0 }: { pageParam: unknown }) => apiClient<any>(`/api/search?q=${debouncedQuery}&limit=${limit}&offset=${(pageParam as number) * limit}`),
        getNextPageParam: (lastPage: any, allPages: any[]) => {
            if (!lastPage?.meta?.has_more) return undefined;
            if (allPages.length >= MAX_PAGES) return undefined;
            return allPages.length;
        },
        initialPageParam: 0,
        enabled: debouncedQuery.length >= 2 && isOpen,
    });

    if (!isOpen) return null;

    const allResults = response?.pages.flatMap((page: any) => page.data) || [];
    const totalCount = response?.pages[0]?.meta?.total_count;
    const serverHasMore = response?.pages[response.pages.length - 1]?.meta?.has_more;
    const hitCap = (response?.pages.length || 0) >= MAX_PAGES;

    const handleNavigate = (path: string) => {
        setIsOpen(false);
        setQuery('');
        router.push(path);
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4 bg-slate-950/60 backdrop-blur-sm fade-in">
            <div className="bg-slate-900 rounded-xl shadow-2xl w-full max-w-2xl flex flex-col border border-slate-800 overflow-hidden transform transition-all">
                <div className="flex items-center px-4 py-3 border-b border-slate-800">
                    <Search className="w-5 h-5 text-slate-500 mr-3" />
                    <input 
                        autoFocus
                        type="text" 
                        placeholder="Search clients, policies, or agent roster..." 
                        className="flex-1 bg-transparent border-none outline-none text-base text-slate-200 placeholder-slate-500"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    <kbd className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] font-medium text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 mr-2">
                        ESC
                    </kbd>
                    <button onClick={() => setIsOpen(false)} className="p-1 text-slate-400 hover:text-slate-200 rounded-md">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto max-h-[60vh] p-2 custom-scrollbar">
                    {query.length < 2 && (
                        <div className="py-2">
                            <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Quick Actions</div>
                            <button onClick={() => handleNavigate('/clients/new')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-slate-800 flex items-center gap-3 transition-colors group">
                                <div className="p-2 rounded-md bg-indigo-900/30 group-hover:bg-indigo-900/50 text-indigo-400 transition-colors"><UserPlus className="w-4 h-4" /></div>
                                <div>
                                    <div className="text-sm font-medium text-slate-200">Add Client</div>
                                    <div className="text-xs text-slate-500">Directly construct a secure profile and deal</div>
                                </div>
                            </button>
                            <button onClick={() => handleNavigate('/clients/new')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-slate-800 flex items-center gap-3 transition-colors group">
                                <div className="p-2 rounded-md bg-emerald-900/30 group-hover:bg-emerald-900/50 text-emerald-400 transition-colors"><FileText className="w-4 h-4" /></div>
                                <div>
                                    <div className="text-sm font-medium text-slate-200">Add Closed Deal</div>
                                    <div className="text-xs text-slate-500">Log production native to an existing client</div>
                                </div>
                            </button>
                        </div>
                    )}

                    {query.length >= 2 && isLoading && (
                        <div className="py-8 text-center text-sm font-medium text-slate-500 flex items-center justify-center gap-2">
                            <Search className="w-4 h-4 animate-spin text-slate-500" /> Searching system...
                        </div>
                    )}

                    {query.length >= 2 && !isLoading && allResults.length === 0 && (
                        <div className="py-8 text-center text-sm font-medium text-slate-500">
                            No results found for &quot;{query}&quot;
                        </div>
                    )}

                    {query.length >= 2 && allResults.length > 0 && (
                        <div className="py-2">
                            <div className="px-3 py-1.5 flex justify-between items-center">
                                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Search Results</span>
                                {totalCount !== undefined && (
                                    <span className="text-xs text-slate-500 font-medium">Found {totalCount}</span>
                                )}
                            </div>
                            {allResults.map((r: any) => (
                                <button 
                                    key={r.id} 
                                    onClick={() => handleNavigate(`/${r.type}s/${r.id}`)}
                                    className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-slate-800 flex items-center justify-between transition-colors group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`p-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider w-12 text-center 
                                            ${r.type === 'client' ? 'bg-indigo-900/40 text-indigo-400' : 
                                              'bg-emerald-900/40 text-emerald-400'}`}
                                        >
                                            {r.type === 'lead' ? 'client' : r.type}
                                        </div>
                                        <div>
                                            <div className="text-sm font-semibold text-slate-200">{r.name}</div>
                                            {r.secondary_info && <div className="text-xs font-mono text-slate-500">{r.secondary_info}</div>}
                                        </div>
                                    </div>
                                    <div className="opacity-0 group-hover:opacity-100 text-xs text-slate-400 font-medium transition-opacity">
                                        Jump
                                    </div>
                                </button>
                            ))}
                            
                            {hasNextPage && !hitCap && (
                                <button 
                                    onClick={() => fetchNextPage()}
                                    disabled={isFetchingNextPage}
                                    className="w-full mt-2 text-center px-3 py-2.5 rounded-lg hover:bg-slate-800 text-sm font-medium text-emerald-400 transition-colors disabled:opacity-50"
                                >
                                    {isFetchingNextPage ? 'Loading more...' : 'Load More'}
                                </button>
                            )}

                            {serverHasMore && hitCap && (
                                <div className="w-full mt-2 text-center px-3 py-2.5 text-xs text-slate-500 font-medium bg-slate-800/50 rounded-lg">
                                    Showing first {limit * MAX_PAGES} results. Refine your search to narrow results.
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
