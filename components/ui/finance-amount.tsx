import * as React from 'react';

interface FinanceAmountProps {
    value: number | null | undefined;
    type?: 'positive' | 'negative' | 'cpa' | 'neutral';
    showSign?: boolean;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
    className?: string;
}

const typeColors = {
    positive: 'text-emerald-400',
    negative: 'text-rose-400',
    cpa: 'text-amber-300',
    neutral: 'text-slate-300',
};

export function FinanceAmount({
    value,
    type = 'neutral',
    showSign = false,
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
    className = '',
}: FinanceAmountProps) {
    if (value === null || value === undefined) {
        return <span className={`font-mono text-slate-500 ${className}`}>—</span>;
    }

    const formatted = Math.abs(value).toLocaleString(undefined, {
        minimumFractionDigits,
        maximumFractionDigits,
    });

    const prefix = value < 0 ? '-$' : showSign && value > 0 ? '+$' : '$';

    return (
        <span className={`font-mono font-semibold ${typeColors[type]} ${className}`}>
            {prefix}{formatted}
        </span>
    );
}
