import * as React from 'react';
import { Search, Filter } from 'lucide-react';

interface FilterOption {
    label: string;
    value: string;
}

interface FilterDropdownProps {
    label: string;
    options: FilterOption[];
    value: string;
    onChange: (val: string) => void;
}

interface FilterBarProps {
    searchPlaceholder?: string;
    searchValue?: string;
    onSearchChange?: (val: string) => void;
    filters?: FilterDropdownProps[];
    actions?: React.ReactNode;
}

export function FilterBar({ searchPlaceholder = 'Search...', searchValue, onSearchChange, filters = [], actions }: FilterBarProps) {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full bg-slate-900 px-5 py-4 border-b border-slate-800">
            <div className="flex flex-1 items-center gap-4">
                {onSearchChange && (
                    <div className="relative max-w-sm w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input
                            type="text"
                            value={searchValue || ''}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder={searchPlaceholder}
                            className="w-full pl-9 pr-4 py-2 bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-md text-sm text-slate-300 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                        />
                    </div>
                )}
                {filters.map((filter, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                        <Filter className="h-4 w-4 text-slate-500" />
                        <select
                            value={filter.value}
                            onChange={(e) => filter.onChange(e.target.value)}
                            className="py-2 pl-3 pr-8 bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-md text-sm text-slate-300 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                        >
                            <option value="">{filter.label} (All)</option>
                            {filter.options.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>
                ))}
            </div>
            {actions && (
                <div className="flex items-center gap-3">
                    {actions}
                </div>
            )}
        </div>
    );
}
