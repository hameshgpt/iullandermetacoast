export const formatCurrency = (val: number | null | undefined): string => {
    if (val == null) return '$0.00';
    return `$${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const formatPercent = (val: number | null | undefined): string => {
    if (val == null) return '0.0%';
    return `${(Number(val) * 100).toFixed(1)}%`;
};
