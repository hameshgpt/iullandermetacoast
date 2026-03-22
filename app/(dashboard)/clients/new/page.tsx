"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { UnifiedDealForm } from '@/components/clients/unified-deal-form';

export default function NewClientPage() {
    const router = useRouter();
    const [submitting, setSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        phone: '',
        state: '',
        date_of_birth: ''
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await fetch('/api/clients', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const data = await res.json();
            if (res.ok && data.ok) {
                toast.success('Client created successfully');
                router.push(`/clients/${data.data.id}`);
            } else {
                toast.error(data.error?.message || 'Failed to create client');
            }
        } catch (error) {
            toast.error('An unexpected error occurred');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto py-8">
            <div className="mb-8 flex items-baseline justify-between">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-brand-navy">Add Client & Enter Deal</h1>
                    <p className="text-slate-500 mt-1 font-medium">Record the inbound closing data to attach a structural deal instantly.</p>
                </div>
            </div>

            <UnifiedDealForm />
        </div>
    );
}
