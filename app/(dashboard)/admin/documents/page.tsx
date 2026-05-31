'use client';

import React, { useState, useEffect } from 'react';

export default function AdminDocumentsPage() {
    const [documents, setDocuments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/api/documents')
            .then(res => res.json())
            .then(data => {
                if (data.ok) setDocuments(data.data);
                setLoading(false);
            });
    }, []);

    return (
        <div className="p-6 space-y-6">
            <h1 className="text-3xl font-bold tracking-tight text-slate-100">Global Document Vault</h1>
            
            <div className="border border-slate-800 rounded-2xl shadow-xl bg-slate-900 overflow-hidden">
                <div className="p-6 border-b border-slate-800">
                    <h2 className="text-lg font-semibold text-slate-100">All Operational Documents</h2>
                </div>
                <div className="p-0">
                    {loading ? (
                        <p className="text-slate-400">Loading documents...</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs uppercase bg-slate-950/60 text-slate-400">
                                    <tr>
                                        <th className="px-4 py-3">File Name</th>
                                        <th className="px-4 py-3">Type</th>
                                        <th className="px-4 py-3">Uploader</th>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {documents.map((doc: any) => (
                                        <tr key={doc.id} className="border-b border-slate-800 hover:bg-slate-800/40">
                                            <td className="px-4 py-3 text-slate-200">{doc.file_name}</td>
                                            <td className="px-4 py-3 text-slate-300">{doc.document_type}</td>
                                            <td className="px-4 py-3 text-slate-300">{doc.uploader_first} {doc.uploader_last}</td>
                                            <td className="px-4 py-3 text-slate-400">{new Date(doc.uploaded_at).toLocaleString()}</td>
                                            <td className="px-4 py-3">
                                                <a href={doc.file_url} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">
                                                    Download
                                                </a>
                                            </td>
                                        </tr>
                                    ))}
                                    {documents.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="px-4 py-4 text-center text-slate-400">
                                                No documents found in vault.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
