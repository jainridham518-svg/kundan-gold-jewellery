import React, { useState, useEffect } from 'react';
import { FileText, Upload, RefreshCw, Trash2, Send, Plus } from 'lucide-react';
import { adminFetch } from './adminApi.ts';

interface KnowledgeBaseViewProps {
  userRole: 'owner' | 'staff';
  onNotify: (msg: string) => void;
}

export const KnowledgeBaseView: React.FC<KnowledgeBaseViewProps> = ({ userRole, onNotify }) => {
  const [docs, setDocs] = useState<any[]>([]);
  const [ragStatus, setRagStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Add text doc form
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState('policy');
  const [sourceText, setSourceText] = useState('');
  const [savingText, setSavingText] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Chunk Inspector
  const [inspectDocId, setInspectDocId] = useState<string | null>(null);
  const [chunks, setChunks] = useState<any[]>([]);

  // Live RAG Sandbox
  const [testQ, setTestQ] = useState('');
  const [testResult, setTestResult] = useState<any>(null);
  const [testing, setTesting] = useState(false);

  const loadKb = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/kb');
      if (res.ok) {
        const data = await res.json();
        setDocs(data.documents || []);
        setRagStatus(data.ragStatus || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKb();
  }, []);

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', title.trim() || file.name.replace(/\.[^.]+$/, ''));
      fd.append('docType', docType);

      const res = await adminFetch('/api/admin/kb/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      onNotify(`Indexed "${file.name}" into ${data.chunkCount} local RAG chunks (${data.modelUsed}).`);
      setTitle('');
      loadKb();
    } catch (err: any) {
      onNotify(err.message || 'File indexing failed');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSaveText = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingText(true);
    try {
      const res = await adminFetch('/api/admin/kb/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, docType, sourceText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save document');
      onNotify(`Saved & indexed "${title}" (${data.chunkCount} chunks).`);
      setTitle('');
      setSourceText('');
      loadKb();
    } catch (err: any) {
      onNotify(err.message || 'Save failed');
    } finally {
      setSavingText(false);
    }
  };

  const handleReindex = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/kb/reindex', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        onNotify(`Re-indexed ${data.docs} documents (${data.chunks} chunks) using ${data.model}.`);
        loadKb();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInspectChunks = async (docId: string) => {
    if (inspectDocId === docId) {
      setInspectDocId(null);
      return;
    }
    const res = await adminFetch(`/api/admin/kb/${encodeURIComponent(docId)}/chunks`);
    if (res.ok) {
      const data = await res.json();
      setChunks(data.chunks || []);
      setInspectDocId(docId);
    }
  };

  const handleTestQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testQ.trim()) return;
    setTesting(true);
    try {
      const res = await adminFetch('/api/admin/kb/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: testQ.trim() }),
      });
      const data = await res.json();
      if (res.ok) setTestResult(data);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
            Zero-API Local RAG Knowledge Base
          </h2>
          <p className="text-xs text-[#6B635B]">
            Upload showroom policies, gold exchange rules, making charge guides, or FAQs. Powered locally by{' '}
            <strong className="text-[#1C1917]">{ragStatus?.modelId || 'MiniLM'}</strong> + BM25 with{' '}
            <strong className="text-[#166534]">0 external API calls</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReindex}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1C1917] text-[#FAF8F4] text-xs font-semibold rounded-md cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Re-index Embeddings</span>
        </button>
      </div>

      {/* Add / Upload Document */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-lg font-semibold text-[#1C1917]">
              Add Document or Policy Entry
            </h3>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#7D1922] text-[#FAF8F4] text-xs font-semibold rounded-md cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingFile ? 'Indexing File...' : 'Upload PDF / TXT / MD'}</span>
              <input
                type="file"
                accept=".pdf,.txt,.md,.csv"
                className="hidden"
                onChange={(e) => handleUploadFile(e.target.files?.[0])}
              />
            </label>
          </div>

          <form onSubmit={handleSaveText} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Old Gold Exchange & Purity Buyback Policy"
                  className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                >
                  <option value="policy">Policy</option>
                  <option value="faq">FAQ</option>
                  <option value="store_info">Store Info</option>
                  <option value="service">Service Guide</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Document Content (Markdown headings supported) *</label>
              <textarea
                rows={5}
                required
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="# Old Gold Exchange&#10;Customers can exchange hallmarked or non-hallmarked gold after purity testing in-store..."
                className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              />
            </div>

            <button
              type="submit"
              disabled={savingText}
              className="inline-flex items-center gap-1.5 bg-[#1C1917] text-[#FAF8F4] px-4 py-2 rounded-md font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savingText ? 'Indexing...' : 'Save & Index Document'}</span>
            </button>
          </form>
        </div>

        {/* Live RAG Sandbox */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="font-heading text-lg font-semibold text-[#1C1917]">
              RAG Sandbox Tester
            </h3>
            <p className="text-xs text-[#6B635B]">
              Test how the customer assistant answers from your indexed docs and live catalogue without affecting analytics.
            </p>
            <form onSubmit={handleTestQuery} className="flex gap-2">
              <input
                type="text"
                value={testQ}
                onChange={(e) => setTestQ(e.target.value)}
                placeholder="Test e.g. How do old gold exchanges work?"
                className="flex-1 px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
              />
              <button
                type="submit"
                disabled={testing}
                className="px-3 py-2 bg-[#7D1922] text-[#FAF8F4] rounded-md text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            {testResult && (
              <div className="p-3 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md text-xs space-y-2 max-h-64 overflow-y-auto">
                <div className="flex items-center justify-between text-[10px] text-[#6B635B]">
                  <span>Mode: <strong>{testResult.engineMode}</strong></span>
                  <span>Confidence: <strong>{Math.round((testResult.confidence || 0) * 100)}%</strong> · {testResult.latencyMs}ms</span>
                </div>
                <div className="text-[#1C1917] whitespace-pre-line leading-relaxed">{testResult.answer}</div>
              </div>
            )}
          </div>
          <div className="text-[11px] text-[#6B635B] pt-2 border-t border-[#E5DDD0]">
            Active Documents: <strong>{ragStatus?.activeDocuments ?? docs.length}</strong> · Indexed Chunks:{' '}
            <strong>{ragStatus?.indexedChunks ?? 0}</strong>
          </div>
        </div>
      </div>

      {/* Document List */}
      <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg divide-y divide-[#E5DDD0]">
        {docs.map((d) => (
          <div key={d.id} className="p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-[#7D1922] mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#1C1917]">{d.title}</div>
                  <div className="text-[11px] text-[#6B635B]">
                    {d.doc_type} · {d.chunk_count} chunks · {d.embedding_model} {d.filename ? `· ${d.filename}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleInspectChunks(d.id)}
                  className="px-2.5 py-1 border border-[#D4C8B4] rounded-sm bg-[#FAF8F4] font-semibold cursor-pointer"
                >
                  {inspectDocId === d.id ? 'Hide Chunks' : 'Inspect Chunks'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch(`/api/admin/kb/${encodeURIComponent(d.id)}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ isActive: !d.is_active }),
                    });
                    loadKb();
                  }}
                  className={`px-2.5 py-1 rounded-sm font-semibold border cursor-pointer ${
                    d.is_active
                      ? 'bg-[#F0FDF4] text-[#166534] border-[#166534]/30'
                      : 'bg-[#FAF8F4] text-[#6B635B] border-[#E5DDD0]'
                  }`}
                >
                  {d.is_active ? 'Active' : 'Paused'}
                </button>
                {userRole === 'owner' && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete "${d.title}" from the knowledge base?`)) return;
                      await adminFetch(`/api/admin/kb/${encodeURIComponent(d.id)}`, { method: 'DELETE' });
                      onNotify(`Deleted knowledge doc "${d.title}".`);
                      loadKb();
                    }}
                    className="p-1.5 border border-[#E5DDD0] rounded-sm text-[#991B1B] cursor-pointer"
                    aria-label={`Delete ${d.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {inspectDocId === d.id && (
              <div className="bg-[#FAF8F4] border border-[#E5DDD0] rounded-md p-3 space-y-2">
                {chunks.map((c) => (
                  <div key={c.id} className="p-2 bg-[#FFFFFF] border border-[#E5DDD0] rounded-sm text-[11px]">
                    <div className="font-semibold text-[#7D1922] mb-0.5">
                      Chunk #{c.chunk_index + 1}: {c.heading} ({c.hasEmbedding ? 'ONNX Vector + BM25' : 'BM25'})
                    </div>
                    <div className="text-[#44403C] whitespace-pre-line">{c.content}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
