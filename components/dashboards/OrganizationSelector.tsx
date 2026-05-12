'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

export function OrganizationSelector() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    
    const currentOrgId = searchParams.get('organizationId') || '';
    const [organizations, setOrganizations] = useState<{id: string, name: string}[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/api/admin/organizations')
            .then(res => res.json())
            .then(data => {
                if (data.ok) setOrganizations(data.data);
                setLoading(false);
            })
            .catch(err => {
                console.error("Failed to load organizations", err);
                setLoading(false);
            });
    }, []);

    if (loading) return <div className="animate-pulse h-9 w-48 bg-slate-800 rounded"></div>;
    if (organizations.length === 0) return null;

    const handleOrgChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const val = e.target.value;
        const params = new URLSearchParams(searchParams.toString());
        if (val) {
            params.set('organizationId', val);
        } else {
            params.delete('organizationId');
        }
        router.push(`${pathname}?${params.toString()}`);
    };

    return (
        <div className="flex items-center space-x-2">
            <label htmlFor="org-select" className="text-sm font-medium text-slate-400">View As:</label>
            <select 
                id="org-select"
                className="bg-slate-800 border border-slate-700 text-slate-100 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2"
                value={currentOrgId}
                onChange={handleOrgChange}
            >
                <option value="">All Organizations (Meta Coast Portfolio)</option>
                {organizations.map(org => (
                    <option key={org.id} value={org.id}>
                        {org.name}
                    </option>
                ))}
            </select>
        </div>
    );
}
