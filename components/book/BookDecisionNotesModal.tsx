'use client';

import React, { useEffect, useState } from 'react';
import { X, Send, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

export function BookDecisionNotesModal({ 
    targetType, 
    alertId, 
    entityType, 
    entityId, 
    title, 
    onClose 
}: { 
    targetType: 'ALERT' | 'ENTITY', 
    alertId?: string, 
    entityType?: string, 
    entityId?: string, 
    title: string, 
    onClose: () => void 
}) {
    const [notes, setNotes] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [newNote, setNewNote] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        fetchNotes();
    }, []);

    const fetchNotes = async () => {
        try {
            const query = targetType === 'ALERT' 
                ? `?alert_id=${alertId}`
                : `?entity_type=${entityType}&entity_id=${entityId}`;
            const res = await fetch(`/api/book/decision-notes${query}`);
            const json = await res.json();
            if (json.ok) setNotes(json.data);
        } catch (e) {
            console.error('Failed to fetch notes', e);
        } finally {
            setLoading(false);
        }
    };

    const handleAddNote = async () => {
        if (!newNote.trim()) return;
        setSubmitting(true);
        try {
            const res = await fetch('/api/book/decision-notes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ target_type: targetType, alert_id: alertId, entity_type: entityType, entity_id: entityId, note: newNote })
            });
            const json = await res.json();
            if (json.ok) {
                setNewNote('');
                fetchNotes();
            }
        } catch (e) {
            console.error('Failed to add note', e);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteNote = async (id: string) => {
        try {
            const res = await fetch(`/api/book/decision-notes/${id}`, { method: 'DELETE' });
            if (res.ok) setNotes(notes.filter(n => n.id !== id));
        } catch (e) {
            console.error('Failed to delete note', e);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 backdrop-blur-sm p-4">
            <div className="bg-slate-900 rounded-xl shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col">
                <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-800 rounded-t-xl">
                    <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
                    <button onClick={onClose} className="text-slate-500 hover:text-slate-400 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-800/50">
                    {loading ? (
                        <div className="text-sm text-slate-400 text-center py-4">Loading notes...</div>
                    ) : notes.length === 0 ? (
                        <div className="text-sm text-slate-400 text-center py-8">No notes recorded yet.</div>
                    ) : (
                        notes.map(note => (
                            <div key={note.id} className="bg-slate-900 p-4 rounded-lg shadow-xl border border-slate-800">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center space-x-2">
                                        <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs">
                                            {note.first_name?.[0]}{note.last_name?.[0]}
                                        </div>
                                        <span className="text-xs font-semibold text-slate-100">{note.first_name} {note.last_name}</span>
                                        <span className="text-xs text-slate-500">• {format(new Date(note.created_at), 'MMM d, yyyy h:mm a')}</span>
                                    </div>
                                    <button onClick={() => handleDeleteNote(note.id)} className="text-slate-500 hover:text-rose-400 transition-colors">
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">{note.note}</p>
                            </div>
                        ))
                    )}
                </div>

                <div className="p-4 border-t border-slate-800 bg-slate-900 rounded-b-xl">
                    <div className="flex items-end space-x-2">
                        <textarea 
                            value={newNote}
                            onChange={(e) => setNewNote(e.target.value)}
                            placeholder="Add an operational note..."
                            className="flex-1 text-sm border-slate-700 rounded-lg shadow-xl focus:ring-indigo-500 focus:border-indigo-500 resize-none"
                            rows={3}
                        />
                        <button 
                            onClick={handleAddNote}
                            disabled={submitting || !newNote.trim()}
                            className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg shadow-xl text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed mb-[2px]"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
