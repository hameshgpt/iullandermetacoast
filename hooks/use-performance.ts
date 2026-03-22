import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { PerformanceDashboardPayloadDTO } from '@/lib/validators/performance';

export function usePerformanceMetrics(period: string = 'month') {
    return useQuery({
        queryKey: ['performance-metrics', period],
        queryFn: () => apiClient<PerformanceDashboardPayloadDTO>(`/api/performance?period=${period}`),
        refetchOnWindowFocus: false,
        staleTime: 1000 * 60 * 5 // Cache for 5 mins
    });
}
