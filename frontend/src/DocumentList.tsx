import React from 'react';

interface Document {
  name: string;
  type: 'md' | 'pdf' | 'txt';
  file: File;
  indexed: boolean;
}

interface DocumentListProps {
  documents: Document[];
  selectedDoc: Document | null;
  onSelectDoc: (doc: Document) => void;
  onDeleteDoc: (doc: Document) => void;
}

export function DocumentList({ documents, selectedDoc, onSelectDoc, onDeleteDoc }: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <div className="text-slate-400 text-center py-8">
        <p className="text-sm">No documents uploaded yet.</p>
        <p className="text-xs text-slate-500 mt-2">Upload a .md, .pdf, or .txt file to get started.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {documents.map((doc, idx) => (
        <button
          key={idx}
          onClick={() => onSelectDoc(doc)}
          className={`w-full text-left px-3 py-3 rounded-lg border transition ${
            selectedDoc === doc
              ? 'border-sky-500 bg-sky-500/10 shadow-lg shadow-sky-500/20'
              : 'border-slate-700 bg-slate-800/50 hover:bg-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-100 text-sm truncate">{doc.name}</p>
              <p className="text-xs text-slate-400 mt-1">{doc.type.toUpperCase()} • {(doc.file.size / 1024).toFixed(1)} KB</p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {doc.indexed ? (
                <span className="inline-block px-2 py-1 bg-emerald-600/20 border border-emerald-500 text-emerald-300 text-xs font-medium rounded">
                  ✓
                </span>
              ) : (
                <span className="inline-block px-2 py-1 bg-amber-600/20 border border-amber-500 text-amber-300 text-xs font-medium rounded">
                  ○
                </span>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteDoc(doc);
                }}
                className="text-slate-500 hover:text-red-400 transition text-xs"
              >
                ✕
              </button>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
