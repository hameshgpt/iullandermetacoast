'use client';

import React, { useState, useEffect } from 'react';

interface DocumentPanelProps {
    entityType: string;
    entityId: string;
}

export function DocumentPanel({ entityType, entityId }: DocumentPanelProps) {
    const [documents, setDocuments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);

    const fetchDocs = () => {
        setLoading(true);
        fetch(`/api/entities/${entityType}/${entityId}/documents`)
            .then(res => res.json())
            .then(data => {
                if (data.ok) setDocuments(data.data);
                setLoading(false);
            });
    };

    useEffect(() => {
        fetchDocs();
    }, [entityType, entityId]);

    const handleUploadMock = async () => {
        setUploading(true);
        // MOCK UPLOAD PROCESS
        const payload = {
            storage_key: `mock/${Date.now()}.pdf`,
            file_url: 'https://example.com/mock.pdf',
            file_name: 'mock_upload.pdf',
            mime_type: 'application/pdf',
            file_size_bytes: 1024,
            document_type: 'OTHER',
            source: 'MANUAL_UPLOAD'
        };

        const res = await fetch('/api/documents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        
        if (data.ok) {
            // Link it to the entity
            await fetch(`/api/documents/${data.data.id}/links`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ linked_entity_type: entityType, linked_entity_id: entityId })
            });
            fetchDocs();
        }
        setUploading(false);
    };

    const handleUnlink = async (docId: string) => {
        await fetch(`/api/documents/${docId}/links?linked_entity_type=${entityType}&linked_entity_id=${entityId}`, {
            method: 'DELETE'
        });
        fetchDocs();
    };

    return (
        <div className="border rounded-lg shadow-xl bg-slate-900">
            <div className="p-6 border-b flex flex-row items-center justify-between">
                <h2 className="text-lg font-semibold">Documents</h2>
                <button className="px-3 py-1 bg-black text-white rounded text-sm" onClick={handleUploadMock} disabled={uploading}>
                    {uploading ? 'Uploading...' : 'Upload Doc'}
                </button>
            </div>
            <div className="p-6">
                {loading ? (
                    <p className="text-sm text-muted-foreground">Loading...</p>
                ) : documents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No documents linked.</p>
                ) : (
                    <div className="space-y-4">
                        {documents.map(doc => (
                            <div key={doc.link_id} className="flex items-center justify-between border-b pb-2">
                                <div>
                                    <p className="text-sm font-medium">{doc.file_name}</p>
                                    <p className="text-xs text-muted-foreground">{doc.document_type}</p>
                                </div>
                                <div className="space-x-2">
                                    <a href={doc.file_url} target="_blank" rel="noreferrer" className="px-3 py-1 border rounded text-sm hover:bg-slate-800/40">
                                        View
                                    </a>
                                    <button className="px-3 py-1 bg-red-600 text-white rounded text-sm" onClick={() => handleUnlink(doc.id)}>
                                        Unlink
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
