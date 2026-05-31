import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface BreadcrumbBackProps {
    href: string;
    label: string;
    className?: string;
}

export function BreadcrumbBack({ href, label, className = '' }: BreadcrumbBackProps) {
    return (
        <Link
            href={href}
            className={`inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 transition-colors mb-4 group ${className}`}
        >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            {label}
        </Link>
    );
}
