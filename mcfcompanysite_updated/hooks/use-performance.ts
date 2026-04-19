import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { PerformanceDashboardPayloadDTO } from '@/lib/validators/performance';

export function usePerformanceMetrics(period: string = 'month', refetchInterval?: number) {
    return useQuery({
        queryKey: ['performance-metrics', period],
        queryFn: async () => {
            const res = await apiClient<{ data: PerformanceDashboardPayloadDTO }>(`/api/performance?period=${period}`);
            return res.data;
        },
        refetchOnWindowFocus: false,
        refetchInterval: refetchInterval || false,
        staleTime: refetchInterval ? 0 : 1000 * 60 * 5 // Cache for 5 mins unless polling
    });
}
