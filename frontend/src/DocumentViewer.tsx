import React, { useEffect, useState } from 'react';

interface Document {
  name: string;
  type: 'md' | 'pdf' | 'txt';
  file: File;
  indexed: boolean;
  content?: string;
}

interface DocumentViewerProps {
  doc: Document;
}

export function DocumentViewer({ doc }: DocumentViewerProps) {
  const [content, setContent] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [highlights, setHighlights] = useState<number[]>([]);

  useEffect(() => {
    async function loadDocument() {
      try {
        setError('');
        const text = await doc.file.text();

        if (doc.type === 'txt' || doc.type === 'md') {
          setContent(text);
        } else if (doc.type === 'pdf') {
          // For PDF, we'll show a message and try to extract text
          // In production, use pdfjs-dist or similar
          setContent(`PDF file: ${doc.name}\n\nNote: Full PDF rendering requires pdf.js library.\nFile size: ${(doc.file.size / 1024).toFixed(2)} KB`);
        }
      } catch (err) {
        setError(`Failed to load document: ${err}`);
        setContent('');
      }
    }

    loadDocument();
  }, [doc]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setHighlights([]);
      return;
    }

    const lowerQuery = query.toLowerCase();
    const lowerContent = content.toLowerCase();
    const newHighlights: number[] = [];
    let startIndex = 0;

    while (true) {
      const index = lowerContent.indexOf(lowerQuery, startIndex);
      if (index === -1) break;
      newHighlights.push(index);
      startIndex = index + 1;
    }

    setHighlights(newHighlights);
  };

  const renderContent = () => {
    if (doc.type === 'md') {
      return (
        <div className="prose prose-invert max-w-none">
          <pre className="bg-slate-900 p-4 rounded-lg overflow-auto text-sm text-slate-200 whitespace-pre-wrap break-words">
            {content}
          </pre>
        </div>
      );
    }

    if (doc.type === 'txt' || doc.type === 'pdf') {
      let displayContent = content;

      // Apply search highlighting
      if (searchQuery && highlights.length > 0) {
        const parts: React.ReactNode[] = [];
        let lastIndex = 0;

        highlights.slice(0, 50).forEach((index) => {
          parts.push(
            <span key={`before-${index}`}>
              {displayContent.substring(lastIndex, index)}
            </span>
          );
          parts.push(
            <span key={`highlight-${index}`} className="bg-yellow-500 text-slate-950 font-semibold">
              {displayContent.substring(index, index + searchQuery.length)}
            </span>
          );
          lastIndex = index + searchQuery.length;
        });

        parts.push(<span key="end">{displayContent.substring(lastIndex)}</span>);
        displayContent = parts as any;
      }

      return (
        <div className="bg-slate-900 p-6 rounded-lg">
          <div className="text-slate-300 whitespace-pre-wrap break-words font-mono text-sm leading-relaxed">
            {displayContent}
          </div>
        </div>
      );
    }

    return <div className="text-slate-400">Unknown document type</div>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 bg-slate-800/50 p-4 rounded-lg">
        <div className="flex-1">
          <p className="font-semibold text-slate-100">{doc.name}</p>
          <p className="text-xs text-slate-400 mt-1">
            Type: {doc.type.toUpperCase()} • Size: {(doc.file.size / 1024).toFixed(2)} KB
          </p>
        </div>
        {doc.indexed && (
          <span className="inline-block px-3 py-1 bg-emerald-600/20 border border-emerald-500 text-emerald-300 text-xs font-medium rounded-full">
            Indexed
          </span>
        )}
        {!doc.indexed && (
          <span className="inline-block px-3 py-1 bg-amber-600/20 border border-amber-500 text-amber-300 text-xs font-medium rounded-full">
            Not Indexed
          </span>
        )}
      </div>

      {/* Search bar */}
      <div className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search in document..."
          className="w-full px-4 py-2 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
        />
        {highlights.length > 0 && (
          <span className="absolute right-3 top-2.5 text-xs text-slate-400">
            {highlights.length} match{highlights.length !== 1 ? 'es' : ''}
          </span>
        )}
      </div>

      {/* Document viewer */}
      <div className="max-h-[600px] overflow-y-auto rounded-lg border border-slate-700 bg-slate-950/50 p-4">
        {error ? (
          <div className="text-red-400 text-sm">{error}</div>
        ) : content ? (
          renderContent()
        ) : (
          <div className="text-slate-500 text-sm">Loading document...</div>
        )}
      </div>
    </div>
  );
}
