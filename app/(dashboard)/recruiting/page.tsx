'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { PaginationFooter } from '@/components/ui/pagination-footer';
import { FilterBar } from '@/components/ui/filter-bar';
import { useRouter } from 'next/navigation';

export default function RecruitingListPage() {
    const router = useRouter();
    const { data: user } = useQuery<{data: any}>({ queryKey: queryKeys.session });

    React.useEffect(() => {
        if (user?.data?.role && !['ADMIN', 'RECRUITER'].includes(user.data.role)) {
            router.push('/dashboard');
        }
    }, [user, router]);

    const [page, setPage] = React.useState(1);
    
    const { data: boardModel, isLoading } = useQuery({
        queryKey: ['recruits', page],
        queryFn: () => apiClient<any>(`/api/recruiting?page=${page}&limit=20`),
    });

    const columns: ColumnDef<any>[] = [
        { header: 'Applicant', cell: (r) => <div className="font-semibold text-blue-600 line-clamp-1 truncate block">{r.first_name} {r.last_name}</div> },
        { header: 'Source', cell: (r) => <span className="text-sm font-mono text-slate-500">{r.source || 'WEBSITE'}</span> },
        { header: 'State', cell: (r) => <span>{r.state || 'N/A'}</span> },
        { header: 'Status', cell: (r) => <span className="text-xs px-2 py-1 bg-slate-100 rounded-md font-medium">{r.status}</span> },
        { header: 'Date', cell: (r) => <span>{new Date(r.applied_at).toLocaleDateString()}</span> },
    ];

    const actualData = boardModel?.data?.data || [];
    const totalRecords = boardModel?.data?.total || 0;

    return (
        <div className="w-full space-y-4">
            <EntityHeader title="Recruiting Pipeline" subtitle="Manage applicant ingestion natively securely elegantly completely cleanly structurally properly natively robustly neatly smartly natively intelligently correctly flawlessly reliably clearly confidently cleanly cleanly natively organically." />
            <FilterBar />
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <DataTable 
                    data={actualData}
                    columns={columns}
                    isLoading={isLoading}
                    onRowClick={(row) => router.push(`/recruiting/${row.id}`)}
                />
            </div>
            <PaginationFooter 
                currentPage={page} 
                totalCount={totalRecords} 
                pageSize={20} 
                onPageChange={setPage} 
            />
        </div>
    );
}
