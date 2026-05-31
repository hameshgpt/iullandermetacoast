'use client';

import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { MessageSquare, Phone, Mail, FileText, Activity, Plus, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { SidePanel } from '@/components/ui/side-panel';

interface CommunicationPanelProps {
    entityType: 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY' | 'TASK';
    entityId: string;
    entityData: any; // For template variables
}

const TYPE_ICONS = {
    CALL: <Phone className="w-4 h-4 text-emerald-600" />,
    EMAIL: <Mail className="w-4 h-4 text-blue-600" />,
    SMS: <MessageSquare className="w-4 h-4 text-indigo-600" />,
    NOTE: <FileText className="w-4 h-4 text-amber-600" />,
    INTERNAL_UPDATE: <Activity className="w-4 h-4 text-slate-400" />
};

export function CommunicationPanel({ entityType, entityId, entityData }: CommunicationPanelProps) {
    const queryClient = useQueryClient();
    const [isLogging, setIsLogging] = React.useState(false);
    
    // Form State
    const [type, setType] = React.useState('NOTE');
    const [direction, setDirection] = React.useState('OUTBOUND');
    const [subject, setSubject] = React.useState('');
    const [body, setBody] = React.useState('');
    const [outcome, setOutcome] = React.useState('');
    const [selectedTemplate, setSelectedTemplate] = React.useState('');

    const [page, setPage] = React.useState(0);
    const limit = 50;

    const { data: response, isLoading } = useQuery({
        queryKey: ['communications', entityType, entityId, page],
        queryFn: () => apiClient<any>(`/api/entities/${entityType}/${entityId}/communications?limit=${limit}&offset=${page * limit}`)
    });

    const { data: templates } = useQuery({
        queryKey: ['communication-templates'],
        queryFn: () => apiClient<any>(`/api/communication-templates`)
    });

    const logMutation = useMutation({
        mutationFn: async (payload: any) => {
            return apiClient('/api/communications', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['communications', entityType, entityId] });
            setIsLogging(false);
            setSubject('');
            setBody('');
            setOutcome('');
        }
    });

    const handleTemplateSelect = (templateId: string) => {
        setSelectedTemplate(templateId);
        const tmpl = templates?.data?.find((t: any) => t.id === templateId);
        if (tmpl) {
            let renderedBody = tmpl.body_template;
            let renderedSubject = tmpl.subject_template || '';
            
            // Simple render
            const vars = {
                first_name: entityData?.first_name || '',
                last_name: entityData?.last_name || '',
                organization_name: entityData?.organization_name || '',
                application_id: entityData?.id || '',
                task_title: entityData?.title || ''
            };

            Object.entries(vars).forEach(([k, v]) => {
                const regex = new RegExp(`\\{\\{${k}\\}\\}`, 'g');
                renderedBody = renderedBody.replace(regex, v);
                renderedSubject = renderedSubject.replace(regex, v);
            });

            setSubject(renderedSubject);
            setBody(renderedBody);
            setType(tmpl.template_type === 'CALL_SCRIPT' ? 'CALL' : tmpl.template_type);
        }
    };

    const handleSave = () => {
        logMutation.mutate({
            communication_type: type,
            direction: type === 'NOTE' || type === 'INTERNAL_UPDATE' ? 'INTERNAL' : direction,
            subject,
            body,
            outcome,
            status: 'LOGGED',
            links: [{ type: entityType, id: entityId }],
            metadata: selectedTemplate ? { template_id: selectedTemplate } : null
        });
    };

    return (
        <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800">
            <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center">
                <h3 className="font-semibold text-slate-100">Timeline & Activity</h3>
                <button 
                    onClick={() => setIsLogging(true)}
                    className="flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors"
                >
                    <Plus className="w-4 h-4" /> Log Activity
                </button>
            </div>

            <div className="p-5">
                {isLoading ? (
                    <div className="flex justify-center py-8 text-slate-400"><Loader2 className="w-6 h-6 animate-spin" /></div>
                ) : response?.data?.length === 0 ? (
                    <div className="text-center py-8">
                        <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                        <h4 className="text-sm font-medium text-slate-100">No activity yet</h4>
                        <p className="text-sm text-slate-400 mt-1">Log a call, email, or note to start the timeline.</p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {response?.data?.map((comm: any) => (
                            <div key={comm.id} className="relative pl-6">
                                {/* Timeline line */}
                                <div className="absolute left-2.5 top-5 bottom-[-24px] w-px bg-slate-800 last:hidden" />
                                
                                {/* Icon dot */}
                                <div className="absolute left-0 top-1 w-5 h-5 rounded-full bg-slate-950/60 border border-slate-800 flex items-center justify-center z-10">
                                    {TYPE_ICONS[comm.communication_type as keyof typeof TYPE_ICONS]}
                                </div>

                                <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-800">
                                    <div className="flex justify-between items-start mb-2">
                                        <div>
                                            <span className="text-xs font-bold text-slate-400 mr-2">{comm.communication_type}</span>
                                            {comm.direction !== 'INTERNAL' && (
                                                <span className="text-xs font-medium text-slate-500 mr-2">({comm.direction})</span>
                                            )}
                                            <span className="text-sm font-medium text-slate-100">{comm.subject || 'No Subject'}</span>
                                        </div>
                                        <div className="text-xs text-slate-500 font-medium text-right">
                                            <div>{format(new Date(comm.occurred_at), 'MMM d, yyyy h:mm a')}</div>
                                            <div>by {comm.created_by_name}</div>
                                        </div>
                                    </div>
                                    {comm.body && (
                                        <div className="text-sm text-slate-300 whitespace-pre-wrap mt-2">{comm.body}</div>
                                    )}
                                    {comm.outcome && (
                                        <div className="mt-3 text-xs font-medium text-indigo-700 bg-indigo-50 inline-block px-2 py-1 rounded">
                                            Outcome: {comm.outcome}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            
            {response?.meta?.has_more && (
                <div className="px-5 pb-5 flex justify-center">
                    <button 
                        onClick={() => setPage(p => p + 1)}
                        className="text-sm font-medium text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-4 py-2 rounded-lg transition-colors"
                    >
                        Load Older
                    </button>
                </div>
            )}
            
            {page > 0 && (
                <div className="px-5 pb-5 flex justify-center">
                    <button 
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        className="text-sm font-medium text-slate-400 hover:text-slate-100 bg-slate-950/60 hover:bg-slate-800/40 px-4 py-2 rounded-lg transition-colors"
                    >
                        Newer
                    </button>
                </div>
            )}

            <SidePanel 
                isOpen={isLogging} 
                onClose={() => setIsLogging(false)}
                title="Log Activity"
            >
                <div className="grid gap-4 py-4 px-2">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-sm font-medium text-slate-300 mb-1 block">Type</label>
                            <select 
                                className="w-full bg-slate-800 border-slate-700 text-slate-200 rounded-lg text-sm"
                                value={type}
                                onChange={e => setType(e.target.value)}
                            >
                                <option value="NOTE">Note</option>
                                <option value="CALL">Call</option>
                                <option value="EMAIL">Email</option>
                                <option value="SMS">SMS</option>
                                <option value="INTERNAL_UPDATE">Internal Update</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-sm font-medium text-slate-300 mb-1 block">Direction</label>
                            <select 
                                className="w-full bg-slate-800 border-slate-700 text-slate-200 rounded-lg text-sm disabled:opacity-50"
                                value={direction}
                                onChange={e => setDirection(e.target.value)}
                                disabled={type === 'NOTE' || type === 'INTERNAL_UPDATE'}
                            >
                                <option value="OUTBOUND">Outbound</option>
                                <option value="INBOUND">Inbound</option>
                                <option value="INTERNAL">Internal</option>
                            </select>
                        </div>
                    </div>

                    {templates?.data?.length > 0 && (
                        <div>
                            <label className="text-sm font-medium text-slate-300 mb-1 block">Apply Template</label>
                            <select 
                                className="w-full bg-slate-800 border-slate-700 text-slate-200 rounded-lg text-sm"
                                value={selectedTemplate}
                                onChange={e => handleTemplateSelect(e.target.value)}
                            >
                                <option value="">No template...</option>
                                {templates?.data?.map((t: any) => (
                                    <option key={t.id} value={t.id}>{t.name} ({t.template_type})</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label className="text-sm font-medium text-slate-300 mb-1 block">Subject</label>
                        <input 
                            type="text"
                            className="w-full bg-slate-800 border-slate-700 text-slate-200 placeholder-slate-500 rounded-lg text-sm"
                            value={subject}
                            onChange={e => setSubject(e.target.value)}
                            placeholder="Brief subject or title"
                        />
                    </div>

                    <div>
                        <label className="text-sm font-medium text-slate-300 mb-1 block">Body / Notes</label>
                        <textarea 
                            className="w-full bg-slate-800 border-slate-700 text-slate-200 placeholder-slate-500 rounded-lg text-sm min-h-[120px]"
                            value={body}
                            onChange={e => setBody(e.target.value)}
                            placeholder="Log details..."
                        />
                    </div>

                    <div>
                        <label className="text-sm font-medium text-slate-300 mb-1 block">Outcome (Optional)</label>
                        <input 
                            type="text"
                            className="w-full bg-slate-800 border-slate-700 text-slate-200 placeholder-slate-500 rounded-lg text-sm"
                            value={outcome}
                            onChange={e => setOutcome(e.target.value)}
                            placeholder="e.g. Left Voicemail, Client Approved"
                        />
                    </div>
                </div>
                <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-800">
                    <button 
                        onClick={() => setIsLogging(false)}
                        className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-100 transition-colors bg-slate-950/60 hover:bg-slate-800/40 rounded-lg"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleSave}
                        disabled={logMutation.isPending}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-xl transition-colors disabled:opacity-50"
                    >
                        {logMutation.isPending ? 'Saving...' : 'Save Log'}
                    </button>
                </div>
            </SidePanel>
        </div>
    );
}
