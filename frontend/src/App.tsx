import { useEffect, useMemo, useState } from 'react';
import { getSetting, saveSetting } from './db';
import { DocumentViewer } from './DocumentViewer';
import { DocumentList } from './DocumentList';
import { getEmbedding, callLLM } from './api';

type View = 'upload' | 'chat' | 'settings';

type Message = {
  role: 'user' | 'assistant';
  text: string;
};

type Document = {
  name: string;
  type: 'md' | 'pdf' | 'txt';
  file: File;
  indexed: boolean;
  content?: string;
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

function App() {
  const [view, setView] = useState<View>('upload');
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [status, setStatus] = useState('Ready');
  const [theme, setTheme] = useState('light');
  const [apiKey, setApiKey] = useState('');
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [jwtToken, setJwtToken] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [llmUrl, setLlmUrl] = useState('');
  const [embedModel, setEmbedModel] = useState('');
  const [llmModel, setLlmModel] = useState('');
  const [isIndexing, setIsIndexing] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      const storedTheme = await getSetting('theme');
      const storedApiKey = await getSetting('apiKey');
      if (storedTheme) setTheme(storedTheme);
      if (storedApiKey) setApiKey(storedApiKey);
    }
    loadSettings();

    // Load JWT and API config from localStorage
    const storedJwt = localStorage.getItem('jwtToken');
    const storedEmbedUrl = localStorage.getItem('embedUrl');
    const storedLlmUrl = localStorage.getItem('llmUrl');
    const storedEmbedModel = localStorage.getItem('embedModel');
    const storedLlmModel = localStorage.getItem('llmModel');

    if (storedJwt) setJwtToken(storedJwt);
    if (storedEmbedUrl) setEmbedUrl(storedEmbedUrl);
    if (storedLlmUrl) setLlmUrl(storedLlmUrl);
    if (storedEmbedModel) setEmbedModel(storedEmbedModel);
    if (storedLlmModel) setLlmModel(storedLlmModel);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const chatHistory = useMemo(() => messages.map((message, index) => (
    <div key={index} className={`rounded-xl p-4 ${message.role === 'assistant' ? 'bg-slate-800' : 'bg-slate-700'}`}>
      <p className="text-xs uppercase tracking-wide text-slate-400">{message.role}</p>
      <p className="mt-2 whitespace-pre-wrap">{message.text}</p>
    </div>
  )), [messages]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const ext = file.name.split('.').pop()?.toLowerCase();
      
      if (!ext || !['md', 'pdf', 'txt'].includes(ext)) {
        setStatus(`Invalid file type: ${ext}. Only .md, .pdf, and .txt are allowed.`);
        continue;
      }

      if (file.size > 100 * 1024 * 1024) {
        setStatus(`File too large: ${file.name}. Max 100MB allowed.`);
        continue;
      }

      const newDoc: Document = {
        name: file.name,
        type: ext as 'md' | 'pdf' | 'txt',
        file,
        indexed: false,
      };

      setDocuments((prev) => [...prev, newDoc]);
      setSelectedDoc(newDoc);
      setStatus(`Uploaded: ${file.name}`);
    }

    event.target.value = '';
  };

  const handleIndexDocument = async () => {
    if (!selectedDoc) {
      setStatus('Please select a document first.');
      return;
    }

    setIsIndexing(true);
    setStatus('Indexing document...');

    try {
      const fileText = await selectedDoc.file.text();
      
      const chunks = fileText
        .split(/\n\n+/)
        .map((chunk) => chunk.trim())
        .filter((chunk) => chunk.length > 0)
        .slice(0, 50);

      const embeddings = [];
      for (let i = 0; i < Math.min(chunks.length, 5); i++) {
        try {
          const embedding = await getEmbedding(chunks[i], jwtToken);
          embeddings.push({ chunk: chunks[i], embedding });
        } catch (error) {
          console.warn(`Failed to embed chunk ${i}:`, error);
        }
      }

      setDocuments((prev) =>
        prev.map((doc) =>
          doc === selectedDoc ? { ...doc, indexed: true, content: fileText } : doc
        )
      );
      setSelectedDoc((prev) => (prev ? { ...prev, indexed: true, content: fileText } : null));

      setStatus(`✓ Indexed: ${selectedDoc.name} (${embeddings.length} chunks embedded)`);
    } catch (error) {
      setStatus(`Indexing error: ${error}`);
    } finally {
      setIsIndexing(false);
    }
  };

  const handleChatWithDoc = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!question.trim() || !selectedDoc) {
      setStatus('Please select a document and enter a question.');
      return;
    }

    const nextMessages = [...messages, { role: 'user' as const, text: question }];
    setMessages(nextMessages);
    setQuestion('');
    setStatus('Calling LLM...');

    try {
      const fileText = await selectedDoc.file.text();
      const contextChunks = fileText.split(/\n\n+/).slice(0, 5);
      
      const answer = await callLLM(question, contextChunks, jwtToken);
      setMessages((prev) => [...prev, { role: 'assistant', text: answer }]);
      setStatus('Answer received.');
    } catch (error) {
      setStatus(`Chat error: ${error}`);
    }
  };

  const handleDeleteDoc = (doc: Document) => {
    setDocuments((prev) => prev.filter((d) => d !== doc));
    if (selectedDoc === doc) {
      setSelectedDoc(documents.length > 1 ? documents[0] : null);
    }
  };

  const handleSaveSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await saveSetting('theme', theme);
    await saveSetting('apiKey', apiKey);
    
    // Save API config to localStorage
    localStorage.setItem('jwtToken', jwtToken);
    localStorage.setItem('embedUrl', embedUrl);
    localStorage.setItem('llmUrl', llmUrl);
    localStorage.setItem('embedModel', embedModel);
    localStorage.setItem('llmModel', llmModel);

    setStatus('Settings saved locally.');
    try {
      await fetch(`${API_BASE_URL}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme, apiKey }),
      });
    } catch {
      // backend settings sync is optional
    }
  };

  const handleSaveApiConfig = () => {
    // Save API config to localStorage
    localStorage.setItem('jwtToken', jwtToken);
    localStorage.setItem('embedUrl', embedUrl);
    localStorage.setItem('llmUrl', llmUrl);
    localStorage.setItem('embedModel', embedModel);
    localStorage.setItem('llmModel', llmModel);
    setStatus('API configuration saved!');
  };

  return (
    <div className={`min-h-screen transition-colors ${theme === 'dark' ? 'bg-gradient-to-br from-slate-900 via-slate-950 to-black text-slate-100' : 'bg-slate-50 text-slate-950'}`}>
      <div className="w-full px-4 py-8 lg:px-8">
        <header className={`mb-8 flex flex-col gap-4 rounded-3xl border p-6 shadow-xl sm:flex-row sm:items-center sm:justify-between ${
          theme === 'dark'
            ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/20'
            : 'border-slate-200 bg-white shadow-slate-200/20'
        }`}>
          <div>
            <h1 className="text-3xl font-semibold">Doclist Embedding</h1>
            <p className={`mt-2 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
              Upload documents, build embeddings, and ask questions with retrieval augmented generation.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {(['upload', 'chat', 'settings'] as View[]).map((item) => (
              <button
                key={item}
                onClick={() => setView(item)}
                className={`rounded-2xl px-4 py-2 text-sm font-medium transition ${
                  view === item
                    ? 'bg-sky-500 text-white'
                    : theme === 'dark'
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'bg-slate-200 text-slate-900 hover:bg-slate-300'
                }`}
              >
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </button>
            ))}
          </div>
        </header>

        <div className={`grid gap-8 ${view === 'upload' ? 'lg:grid-cols-[280px_1fr_320px]' : 'lg:grid-cols-[1fr_350px]'}`}>
          {view === 'upload' && (
            <>
              {/* Left Sidebar: Document List */}
              <aside className={`rounded-3xl border p-6 shadow-xl ${
                theme === 'dark'
                  ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/10'
                  : 'border-slate-200 bg-white shadow-slate-200/10'
              } lg:max-h-[600px] lg:overflow-y-auto`}>
                <h3 className="text-lg font-semibold mb-4">Documents</h3>
                <DocumentList
                  documents={documents}
                  selectedDoc={selectedDoc}
                  onSelectDoc={setSelectedDoc}
                  onDeleteDoc={handleDeleteDoc}
                />
              </aside>

              {/* Middle: Document Viewer */}
              <section className={`rounded-3xl border p-6 shadow-xl ${
                theme === 'dark'
                  ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/10'
                  : 'border-slate-200 bg-white shadow-slate-200/10'
              }`}>
                {selectedDoc ? (
                  <DocumentViewer doc={selectedDoc} />
                ) : (
                  <div className={`text-center py-12 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                    <p className="text-lg font-medium">No document selected</p>
                    <p className="text-sm mt-2">Upload a document to get started</p>
                  </div>
                )}
              </section>

              {/* Right: Upload & Chat */}
              <aside className="space-y-4 lg:max-h-[600px] lg:overflow-y-auto">
                {/* Upload Section */}
                <div className={`rounded-3xl border p-6 shadow-xl ${
                  theme === 'dark'
                    ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/10'
                    : 'border-slate-200 bg-white shadow-slate-200/10'
                }`}>
                  <h3 className="text-lg font-semibold mb-4">Upload</h3>
                  <label className={`block rounded-2xl border-2 border-dashed p-4 text-center cursor-pointer transition ${
                    theme === 'dark'
                      ? 'border-slate-700 bg-slate-950/80 hover:border-sky-500'
                      : 'border-slate-300 bg-slate-100 hover:border-sky-500'
                  }`}>
                    <input
                      type="file"
                      multiple
                      accept=".md,.pdf,.txt"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    <span className={theme === 'dark' ? 'text-slate-300 text-sm' : 'text-slate-700 text-sm'}>
                      .md, .pdf, .txt
                    </span>
                    <p className={`text-xs mt-1 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-600'}`}>
                      Max 100MB
                    </p>
                  </label>
                </div>

                {/* Index Button */}
                <button
                  onClick={handleIndexDocument}
                  disabled={!selectedDoc || selectedDoc.indexed || isIndexing}
                  className={`w-full rounded-2xl px-5 py-3 font-semibold transition ${
                    selectedDoc && !selectedDoc.indexed && !isIndexing
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : theme === 'dark'
                      ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isIndexing ? 'Indexing...' : selectedDoc?.indexed ? '✓ Indexed' : 'Index Document'}
                </button>

                {/* Chat Section */}
                <div className={`rounded-3xl border p-6 shadow-xl ${
                  theme === 'dark'
                    ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/10'
                    : 'border-slate-200 bg-white shadow-slate-200/10'
                }`}>
                  <h3 className="text-lg font-semibold mb-4">Chat</h3>
                  <form onSubmit={handleChatWithDoc} className="space-y-3">
                    <input
                      type="text"
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      placeholder="Ask about document..."
                      className={`w-full rounded-2xl border px-4 py-2 text-sm outline-none focus:border-sky-500 ${
                        theme === 'dark'
                          ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
                          : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-600'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={!selectedDoc || !question.trim()}
                      className={`w-full rounded-2xl px-4 py-2 font-semibold text-sm transition ${
                        selectedDoc && question.trim()
                          ? 'bg-sky-500 text-white hover:bg-sky-400'
                          : theme === 'dark'
                          ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                          : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Send
                    </button>
                  </form>
                  <div className="mt-4 space-y-2 max-h-[200px] overflow-y-auto">
                    {messages.map((msg, idx) => (
                      <div key={idx} className={`rounded-lg p-2 text-xs ${
                        msg.role === 'assistant'
                          ? theme === 'dark'
                            ? 'bg-slate-800 text-slate-100'
                            : 'bg-slate-100 text-slate-900'
                          : theme === 'dark'
                          ? 'bg-sky-600/20 text-sky-100'
                          : 'bg-sky-100 text-sky-900'
                      }`}>
                        <strong>{msg.role}:</strong> {msg.text.substring(0, 100)}...
                      </div>
                    ))}
                  </div>
                </div>

                {/* Status */}
                <div className={`rounded-2xl border p-4 text-sm ${
                  theme === 'dark'
                    ? 'border-slate-700 bg-slate-900 text-slate-300'
                    : 'border-slate-200 bg-slate-100 text-slate-700'
                }`}>
                  <p className="font-medium">Status: {status}</p>
                </div>
              </aside>
            </>
          )}

          {view === 'chat' && (
            <section className={`rounded-3xl border p-6 shadow-xl ${
              theme === 'dark'
                ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/10'
                : 'border-slate-200 bg-white shadow-slate-200/10'
            }`}>
              <h2 className="text-2xl font-semibold">Chat</h2>
              <p className={`mt-2 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                Ask questions about your uploaded documents.
              </p>
              <div className="mt-6 space-y-4 max-h-[400px] overflow-y-auto">{chatHistory}</div>
              <form onSubmit={handleChatWithDoc} className="mt-6 flex flex-col gap-3 sm:flex-row">
                <input
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Ask something..."
                  className={`flex-1 rounded-2xl border px-4 py-3 outline-none focus:border-sky-500 ${
                    theme === 'dark'
                      ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
                      : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-600'
                  }`}
                />
                <button
                  type="submit"
                  className="rounded-2xl bg-sky-500 px-5 py-3 font-semibold text-white transition hover:bg-sky-400"
                >
                  Send
                </button>
              </form>
            </section>
          )}

          {view === 'settings' && (
            <section className="space-y-6">
              {/* General Settings */}
              <div className={`rounded-3xl border p-6 shadow-xl ${
                theme === 'dark'
                  ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/10'
                  : 'border-slate-200 bg-white shadow-slate-200/10'
              }`}>
                <h2 className="text-2xl font-semibold">General Settings</h2>
                <p className={`mt-2 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                  Manage appearance and basic API configuration.
                </p>
                <form onSubmit={handleSaveSettings} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium">Theme</label>
                    <select
                      value={theme}
                      onChange={(e) => setTheme(e.target.value)}
                      className={`mt-2 w-full rounded-2xl border px-4 py-3 outline-none focus:border-sky-500 ${
                        theme === 'dark'
                          ? 'border-slate-700 bg-slate-950 text-slate-100'
                          : 'border-slate-300 bg-slate-50 text-slate-900'
                      }`}
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium">API Key (Legacy)</label>
                    <p className={`mt-1 text-xs ${theme === 'dark' ? 'text-slate-500' : 'text-slate-600'}`}>
                      Optional for backward compatibility.
                    </p>
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="Optional external API key"
                      className={`mt-2 w-full rounded-2xl border px-4 py-3 outline-none focus:border-sky-500 ${
                        theme === 'dark'
                          ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
                          : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-600'
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-2xl bg-sky-500 px-5 py-3 font-semibold text-white transition hover:bg-sky-400"
                  >
                    Save General Settings
                  </button>
                </form>
              </div>

              {/* API Configuration */}
              <div className={`rounded-3xl border p-6 shadow-xl ${
                theme === 'dark'
                  ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/10'
                  : 'border-slate-200 bg-white shadow-slate-200/10'
              }`}>
                <button
                  onClick={() => setShowApiConfig(!showApiConfig)}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 font-semibold transition ${
                    theme === 'dark'
                      ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'bg-slate-200 text-slate-900 hover:bg-slate-300'
                  }`}
                >
                  <span>Embedding & LLM API Configuration</span>
                  <span className={`text-xl transition-transform ${showApiConfig ? 'rotate-180' : ''}`}>▼</span>
                </button>

                {showApiConfig && (
                  <div className="mt-6 space-y-4">
                    <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                      Configure endpoints and credentials for your embedding and LLM services.
                    </p>

                    <div>
                      <label className="block text-sm font-medium">JWT Token</label>
                      <input
                        type="password"
                        value={jwtToken}
                        onChange={(e) => setJwtToken(e.target.value)}
                        placeholder="Bearer token for authentication"
                        className={`mt-2 w-full rounded-2xl border px-4 py-3 outline-none focus:border-sky-500 ${
                          theme === 'dark'
                            ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
                            : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium">Embedding API URL</label>
                      <input
                        type="url"
                        value={embedUrl}
                        onChange={(e) => setEmbedUrl(e.target.value)}
                        placeholder="https://api.example.com/v1/embed"
                        className={`mt-2 w-full rounded-2xl border px-4 py-3 outline-none focus:border-sky-500 ${
                          theme === 'dark'
                            ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
                            : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium">Embedding Model Name</label>
                      <input
                        type="text"
                        value={embedModel}
                        onChange={(e) => setEmbedModel(e.target.value)}
                        placeholder="e.g., minilm"
                        className={`mt-2 w-full rounded-2xl border px-4 py-3 outline-none focus:border-sky-500 ${
                          theme === 'dark'
                            ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
                            : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium">LLM API URL</label>
                      <input
                        type="url"
                        value={llmUrl}
                        onChange={(e) => setLlmUrl(e.target.value)}
                        placeholder="https://api.example.com/v1/completions"
                        className={`mt-2 w-full rounded-2xl border px-4 py-3 outline-none focus:border-sky-500 ${
                          theme === 'dark'
                            ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
                            : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium">LLM Model Name</label>
                      <input
                        type="text"
                        value={llmModel}
                        onChange={(e) => setLlmModel(e.target.value)}
                        placeholder="e.g., gpt-like"
                        className={`mt-2 w-full rounded-2xl border px-4 py-3 outline-none focus:border-sky-500 ${
                          theme === 'dark'
                            ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
                            : 'border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-600'
                        }`}
                      />
                    </div>

                    <button
                      onClick={handleSaveApiConfig}
                      className="w-full rounded-2xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-500"
                    >
                      Save API Configuration
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Status Sidebar (always visible) */}
          {view !== 'upload' && (
            <aside className="space-y-6">
              <div className={`rounded-3xl border p-6 shadow-xl ${
                theme === 'dark'
                  ? 'border-slate-800 bg-slate-900/90 shadow-slate-950/10'
                  : 'border-slate-200 bg-white shadow-slate-200/10'
              }`}>
                <h3 className="text-xl font-semibold">Status</h3>
                <p className={`mt-3 ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>{status}</p>
                <div className={`mt-4 space-y-2 rounded-2xl p-4 text-sm ${
                  theme === 'dark'
                    ? 'bg-slate-950/80 text-slate-400'
                    : 'bg-slate-100 text-slate-700'
                }`}>
                  <p><strong>Documents:</strong> {documents.length}</p>
                  <p><strong>Indexed:</strong> {documents.filter((d) => d.indexed).length}</p>
                  <p><strong>Messages:</strong> {messages.length}</p>
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
