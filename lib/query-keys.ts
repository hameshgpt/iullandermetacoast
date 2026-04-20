// Explicit cache mapping enforcing standard UI behaviors universally
export const queryKeys = {
    // Auth & Generic Session Space
    session: ['session'],
    
    // CRM Entities
    leads: {
        all: ['leads'] as const,
        list: (filters: any) => ['leads', 'list', filters] as const,
        detail: (id: string) => ['leads', 'detail', id] as const,
    },
    clients: {
        all: ['clients'] as const,
        list: (filters: any) => ['clients', 'list', filters] as const,
        detail: (id: string) => ['clients', 'detail', id] as const,
    },
    applications: {
        all: ['applications'] as const,
        list: (filters: any) => ['applications', 'list', filters] as const,
        detail: (id: string) => ['applications', 'detail', id] as const,
    },
    
    // Attached Operational Panels
    tasks: {
        all: ['tasks'] as const,
        byEntity: (type: string, id: string) => ['tasks', 'entity', type, id] as const,
        list: (filters: any) => ['tasks', 'list', filters] as const,
    },
    notes: {
        byEntity: (type: string, id: string) => ['notes', 'entity', type, id] as const,
    },
    documents: {
        byEntity: (type: string, id: string) => ['documents', 'entity', type, id] as const,
    },
    contactAttempts: {
        byEntity: (type: string, id: string) => ['contact-attempts', 'entity', type, id] as const,
    },

    // Financial
    policies: {
        all: ['policies'] as const,
        list: (filters: any) => ['policies', 'list', filters] as const,
        detail: (id: string) => ['policies', 'detail', id] as const,
    },
    commissions: {
        all: ['commissions'] as const,
        list: (filters: any) => ['commissions', 'list', filters] as const,
        byPolicy: (policyId: string) => ['commissions', 'policy', policyId] as const,
    },
    carriers: {
        all: ['carriers'] as const,
    },

    // Imports
    carrierImports: {
        all: ['carrierImports'] as const,
        list: (filters: any) => ['carrierImports', 'list', filters] as const,
        detail: (id: string) => ['carrierImports', 'detail', id] as const,
    },

    // Reporting Arrays
    dashboards: {
        summary: (filters: any) => ['dashboards', 'summary', filters] as const,
    },
    leaderboards: {
        rankings: (filters: any) => ['leaderboards', 'rankings', filters] as const,
    }
} as const;
