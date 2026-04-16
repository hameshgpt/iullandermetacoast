import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { AppUser } from '@/lib/db/with-db-session'; // Shared interface
import { ApiSuccess } from '@/lib/validators/shared';

const fetchUser = async (): Promise<AppUser> => {
    const res = await apiClient<AppUser>('/api/me');
    if (!res.data) throw new Error('No identity attached to envelope.');
    return res.data;
};

export function useUser() {
    return useQuery<AppUser, Error>({
        queryKey: queryKeys.session,
        queryFn: fetchUser,
        staleTime: 1000 * 60 * 5, // 5 minutes standard freshness loop
        retry: false, // Don't retry auth failures, let the routing wrapper redirect seamlessly
    });
}

// Deterministic Role evaluation rules mapped explicitly avoiding UI ad-hoc evaluation
export function hasCapability(user: AppUser | undefined, allowedRoles: string[]): boolean {
    if (!user) return false;
    return allowedRoles.includes(user.role);
}
