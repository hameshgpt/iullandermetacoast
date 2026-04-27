export function getAvailableCarriersForSelect(
    allCarriers: any[],
    classification: 'agency_writing' | 'intercept_target',
    currentValueId?: string | null
) {
    if (!allCarriers || !Array.isArray(allCarriers)) return [];
    
    return allCarriers.filter(c => {
        // If it's the currently selected value, always allow it to render so legacy records don't break
        if (currentValueId && c.id === currentValueId) {
            return true;
        }
        
        // Otherwise, only show active carriers that match the strict classification
        return c.classification === classification && c.is_active !== false;
    });
}
