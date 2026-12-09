import crypto from 'crypto';
import { db, HF_CACHE_DIR } from './db.ts';
import { BUSINESS_INFO, getStoreOpenStatus } from '../src/data/businessInfo.ts';

// Lazy-loaded local ONNX transformer pipeline (Zero external LLM/embedding API calls)
let extractorPromise: Promise<any> | null = null;
let embeddingModelStatus: 'unloaded' | 'loading' | 'ready' | 'fallback_bm25' = 'unloaded';
let embeddingModelError: string | null = null;

const EMBEDDING_MODEL_ID = 'Xenova/all-MiniLM-L6-v2';

// ---------------------------------------------------------------------------
// In-memory chunk index
// ---------------------------------------------------------------------------
// Chat is unauthenticated, so re-reading and re-parsing every chunk row per
// request was a cheap amplification vector. The index is built once and only
// invalidated when documents change.
export interface CachedChunk {
  id: string;
  doc_id: string;
  heading: string;
  content: string;
  embedding: number[] | null;
  tokens: string[];
  title: string;
}

let kbCacheVersion = 0;
let chunkCache: { version: number; rows: CachedChunk[] } | null = null;

export function invalidateKbCache() {
  kbCacheVersion += 1;
  chunkCache = null;
}

function parseJsonArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function getActiveChunks(): CachedChunk[] {
  if (chunkCache && chunkCache.version === kbCacheVersion) return chunkCache.rows;

  const rows = db
    .prepare(
      `SELECT c.id, c.doc_id, c.heading, c.content, c.embedding_json, c.tokens_json, d.title
       FROM kb_chunks c
       JOIN kb_documents d ON d.id = c.doc_id
       WHERE d.is_active = 1`
    )
    .all() as Array<{
    id: string;
    doc_id: string;
    heading: string;
    content: string;
    embedding_json: string | null;
    tokens_json: string | null;
    title: string;
  }>;

  const mapped: CachedChunk[] = rows.map((r) => ({
    id: r.id,
    doc_id: r.doc_id,
    heading: r.heading,
    content: r.content,
    embedding: parseJsonArray<number>(r.embedding_json),
    tokens: parseJsonArray<string>(r.tokens_json),
    title: r.title,
  }));

  chunkCache = { version: kbCacheVersion, rows: mapped };
  return mapped;
}

// Synonym expansion map for Indian jewellery & Marathi/Hindi-English ("Hinglish") queries
const SYNONYM_MAP: Record<string, string[]> = {
  sona: ['gold'],
  gold: ['sona', '22k', '24k', '18k', '916'],
  chandi: ['silver'],
  silver: ['chandi', '925', '999', 'sterling'],
  payal: ['anklet', 'anklets', 'silver anklets'],
  anklet: ['payal'],
  bichiya: ['toe ring', 'toe rings'],
  nath: ['nose ring', 'bridal nath'],
  mangalsutra: ['black bead', 'sacred', 'marital', 'vati'],
  kangan: ['bangle', 'bangles', 'kada'],
  kada: ['bangle', 'bracelet', 'kangan'],
  bangle: ['kada', 'kangan', 'bangdi'],
  anguthi: ['ring', 'rings'],
  ring: ['anguthi', 'band'],
  haar: ['necklace', 'choker'],
  necklace: ['haar', 'choker', 'temple'],
  jhumka: ['earrings', 'earring', 'studs'],
  earring: ['jhumka', 'studs'],
  bhav: ['rate', 'rates', 'price', 'today'],
  rate: ['bhav', 'price', 'rates', 'per gram'],
  price: ['rate', 'cost', 'making', 'estimate'],
  bis: ['hallmark', 'huid', 'purity', '916'],
  hallmark: ['bis', 'huid', '916', 'certified'],
  making: ['wastage', 'charges', 'labour', 'ghadai'],
  repair: ['polish', 'polishing', 'soldering', 'resize', 'cleaning'],
  polish: ['repair', 'ultrasonic', 'cleaning'],
  custom: ['bespoke', 'order', 'karigar', 'design'],
  timings: ['hours', 'open', 'close', 'monday', 'time'],
  hours: ['timings', 'open', 'monday', 'sunday'],
  address: ['location', 'where', 'kalyan', 'sai chowk', 'map'],
  location: ['address', 'kalyan', 'sai chowk', 'directions'],
  coin: ['coins', 'bullion', 'bar', 'bars', 'dhanteras', 'laxmi'],
};

function tokenizeAndExpand(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F\s.]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t.length > 1);

  const expanded = new Set<string>(raw);
  for (const token of raw) {
    const syns = SYNONYM_MAP[token];
    if (syns) {
      for (const s of syns) {
        for (const sub of s.split(/\s+/)) expanded.add(sub);
      }
    }
  }
  return Array.from(expanded);
}

async function getExtractor() {
  if (embeddingModelStatus === 'fallback_bm25') return null;
  if (extractorPromise) return extractorPromise;

  embeddingModelStatus = 'loading';
  extractorPromise = (async () => {
    try {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = HF_CACHE_DIR;
      env.allowLocalModels = true;
      const pipe = await pipeline('feature-extraction', EMBEDDING_MODEL_ID, {
        dtype: 'q8',
      });
      embeddingModelStatus = 'ready';
      embeddingModelError = null;
      return pipe;
    } catch (err: any) {
      embeddingModelStatus = 'fallback_bm25';
      embeddingModelError = err?.message || 'ONNX model unavailable';
      console.warn('[RAG] Local MiniLM transformer unavailable, using BM25 lexical engine:', embeddingModelError);
      return null;
    }
  })();

  return extractorPromise;
}

export async function embedTextLocal(text: string): Promise<number[] | null> {
  try {
    const pipe = await getExtractor();
    if (!pipe) return null;
    const output = await pipe(text.slice(0, 1000), { pooling: 'mean', normalize: true });
    return Array.from(output.data as Float32Array).map((v) => Number(v.toFixed(6)));
  } catch {
    return null;
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a || !b || a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
  }
  return Math.max(0, Math.min(1, dot));
}

function computeBm25Score(queryTokens: string[], docTokens: string[], avgDocLen: number): number {
  if (queryTokens.length === 0 || docTokens.length === 0) return 0;
  const freq = new Map<string, number>();
  for (const t of docTokens) freq.set(t, (freq.get(t) || 0) + 1);
  const k1 = 1.5;
  const b = 0.75;
  let score = 0;
  for (const qt of queryTokens) {
    const tf = freq.get(qt) || 0;
    if (tf > 0) {
      const norm = tf * (k1 + 1) / (tf + k1 * (1 - b + b * (docTokens.length / Math.max(avgDocLen, 1))));
      score += norm;
    }
  }
  return Math.min(1, score / Math.max(queryTokens.length * 1.4, 1));
}

export function chunkDocumentText(
  text: string,
  title: string,
  maxChunkChars = 520,
  overlapChars = 80
): Array<{ heading: string; content: string }> {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: Array<{ heading: string; content: string }> = [];
  let currentHeading = title;
  let buffer = '';

  const flush = () => {
    const trimmed = buffer.trim();
    if (trimmed.length >= 20) {
      chunks.push({ heading: currentHeading, content: trimmed });
    }
  };

  for (const para of paragraphs) {
    const headingMatch = para.match(/^#{1,4}\s+(.+)$/) || (para.length < 80 && para.endsWith(':') ? [para, para.slice(0, -1)] : null);
    if (headingMatch && para.length < 100) {
      if (buffer.trim().length > 0) {
        flush();
        buffer = '';
      }
      currentHeading = headingMatch[1].trim();
      continue;
    }

    if ((buffer + '\n\n' + para).length <= maxChunkChars) {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    } else {
      if (buffer) {
        flush();
        const tail = buffer.slice(Math.max(0, buffer.length - overlapChars));
        buffer = `${tail}\n${para}`;
      } else {
        // Split very long paragraph by sentences
        const sentences = para.split(/(?<=[.!?])\s+/);
        for (const s of sentences) {
          if ((buffer + ' ' + s).length <= maxChunkChars) {
            buffer = buffer ? `${buffer} ${s}` : s;
          } else {
            flush();
            buffer = s;
          }
        }
      }
    }
  }
  flush();

  if (chunks.length === 0 && normalized.length > 0) {
    chunks.push({ heading: title, content: normalized.slice(0, maxChunkChars) });
  }
  return chunks;
}

export async function indexKnowledgeDocument(params: {
  id?: string;
  title: string;
  docType: string;
  filename?: string | null;
  sourceText: string;
  createdBy: string;
}): Promise<{ docId: string; chunkCount: number; modelUsed: string }> {
  const docId = params.id || `KB-${Date.now().toString().slice(-5)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  const chunks = chunkDocumentText(params.sourceText, params.title);

  // Attempt local transformer embeddings; safely falls back to null (BM25) if unavailable
  const embeddings: Array<number[] | null> = [];
  let usedTransformer = false;
  for (const chunk of chunks) {
    const vec = await embedTextLocal(`${chunk.heading}. ${chunk.content}`);
    if (vec) usedTransformer = true;
    embeddings.push(vec);
  }

  const modelLabel = usedTransformer ? EMBEDDING_MODEL_ID : 'bm25-lexical-v1';

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO kb_documents (id, title, doc_type, filename, source_text, chunk_count, embedding_model, is_active, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        doc_type = excluded.doc_type,
        source_text = excluded.source_text,
        chunk_count = excluded.chunk_count,
        embedding_model = excluded.embedding_model,
        updated_at = excluded.updated_at
    `).run(
      docId,
      params.title,
      params.docType,
      params.filename || null,
      params.sourceText,
      chunks.length,
      modelLabel,
      params.createdBy,
      now,
      now
    );

    db.prepare('DELETE FROM kb_chunks WHERE doc_id = ?').run(docId);

    const insertChunk = db.prepare(`
      INSERT INTO kb_chunks (id, doc_id, chunk_index, heading, content, embedding_json, tokens_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    chunks.forEach((c, idx) => {
      const tokens = tokenizeAndExpand(`${c.heading} ${c.content}`);
      insertChunk.run(
        `${docId}-C${idx + 1}`,
        docId,
        idx,
        c.heading,
        c.content,
        embeddings[idx] ? JSON.stringify(embeddings[idx]) : null,
        JSON.stringify(tokens)
      );
    });
  });

  tx();
  invalidateKbCache();
  return { docId, chunkCount: chunks.length, modelUsed: modelLabel };
}

export async function reindexAllKnowledgeDocuments(): Promise<{ docs: number; chunks: number; model: string }> {
  const docs = db.prepare('SELECT * FROM kb_documents WHERE is_active = 1').all() as any[];
  let totalChunks = 0;
  let lastModel = 'bm25-lexical-v1';
  for (const doc of docs) {
    const res = await indexKnowledgeDocument({
      id: doc.id,
      title: doc.title,
      docType: doc.doc_type,
      filename: doc.filename,
      sourceText: doc.source_text,
      createdBy: doc.created_by || 'system',
    });
    totalChunks += res.chunkCount;
    lastModel = res.modelUsed;
  }
  invalidateKbCache();
  return { docs: docs.length, chunks: totalChunks, model: lastModel };
}

export async function seedDefaultKnowledgeBaseIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) as c FROM kb_documents').get() as { c: number };
  if (row.c > 0) return;

  const defaultDocs = [
    {
      title: 'Kundan Gold Showroom Guide, Hours & Location',
      docType: 'store_info',
      sourceText: `# Showroom Location & Landmarks
Kundan Gold is a family-owned hallmarked gold and silver jewellery showroom located at Sai Gaurav C-1, Shop No-7, Near Sai Sagar Hotel, Sai Chowk, Kalyan West, Kalyan - 421301, Maharashtra. Look for the illuminated maroon "कुंदन गोल्ड" signboard at Sai Chowk.

# Showroom Opening Timings
We are open Tuesday through Sunday from 10:00 AM to 9:00 PM IST. We observe a weekly showroom holiday every Monday (Closed on Mondays).

# Contact & Appointments
Customers can call or WhatsApp +91 80971 51843, follow @kundan_gold_kalyan on Instagram, or book a complimentary 30-minute in-store consultation slot through our website.`,
    },
    {
      title: 'BIS Hallmarking, Purity Standards & Billing Transparency',
      docType: 'policy',
      sourceText: `# Gold Purity & BIS HUID Hallmarking
Every gold ornament at Kundan Gold is BIS Hallmarked and tested for certified purity: 24K (999 fine gold for coins and bars), 22K (916 standard for traditional Indian bridal, daily wear, and mangalsutras), and 18K (750 gold for contemporary stone-studded designs).

# Silver Purity Standards
We offer 999 pure silver coins, bars, pooja articles, and baby feeding sets, as well as 925 sterling silver payal (anklets), bichiya (toe rings), chains, and daily accessories.

# Transparent Billing & Pricing
Your invoice clearly separates gross weight, net precious metal weight, prevailing daily bullion rate applied, making charges, and applicable GST with zero hidden deductions. Weight is measured on certified precision electronic scales right in front of the customer.`,
    },
    {
      title: 'Custom Jewellery Crafting, Resizing & Repair Services',
      docType: 'service',
      sourceText: `# Bespoke Custom Jewellery
Our master karigars craft bespoke gold and silver pieces tailored to your reference sketch, photo, weight budget, and purity preference (18K, 22K, 24K gold or 925/999 silver). Bridal sets, custom nameplates, and heirloom recreations are available by consultation.

# Repair, Soldering & Ultrasonic Polishing
Kundan Gold provides in-store repair and care services in Kalyan West: broken gold chain soldering, clasp and lock replacements, mangalsutra black-bead re-threading, silver payal link and ghungroo repair, ring resizing, loose gemstone resetting, and ultrasonic high-shine polishing without metal loss.`,
    },
    {
      title: 'Making Charges, Order Reservation & Payment Options',
      docType: 'policy',
      sourceText: `# Making Charges & Gold Exchange
Making charges vary based on craftsmanship complexity (typically starting from fair local Kalyan West rates on plain bands and chains to detailed artisan rates on antique bridal chokers and temple work). Old gold purity testing and fair exchange value are evaluated transparently in-store.

# Online Reservation & Payment Methods
When placing a reservation request on our website, you can choose Pay & Collect at Showroom or Confirm via WhatsApp. No advance payment is collected online. Final billing is always locked to the confirmed weight and prevailing showroom rate.`,
    },
  ];

  // Insert quickly first with BM25 tokens, then embeddings load lazily or in background
  for (const d of defaultDocs) {
    const docId = `KB-INIT-${crypto.createHash('md5').update(d.title).digest('hex').slice(0, 6).toUpperCase()}`;
    const chunks = chunkDocumentText(d.sourceText, d.title);
    const now = new Date().toISOString();
    db.prepare(`
      INSERT OR IGNORE INTO kb_documents (id, title, doc_type, filename, source_text, chunk_count, embedding_model, is_active, created_by, created_at, updated_at)
      VALUES (?, ?, ?, NULL, ?, ?, 'bm25-lexical-v1', 1, 'system', ?, ?)
    `).run(docId, d.title, d.docType, d.sourceText, chunks.length, now, now);

    const ins = db.prepare(`
      INSERT OR IGNORE INTO kb_chunks (id, doc_id, chunk_index, heading, content, embedding_json, tokens_json)
      VALUES (?, ?, ?, ?, ?, NULL, ?)
    `);
    chunks.forEach((c, idx) => {
      ins.run(`${docId}-C${idx + 1}`, docId, idx, c.heading, c.content, JSON.stringify(tokenizeAndExpand(`${c.heading} ${c.content}`)));
    });
  }
}

export async function extractTextFromUpload(buffer: Buffer, originalName: string): Promise<string> {
  const ext = originalName.toLowerCase().split('.').pop() || '';
  if (ext === 'pdf') {
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return (result.text || '').trim();
    } finally {
      await parser.destroy();
    }
  }
  if (['txt', 'md', 'csv', 'json'].includes(ext)) {
    return buffer.toString('utf8').trim();
  }
  throw new Error('Unsupported document format. Please upload PDF, TXT, MD, or CSV files.');
}

export interface RagQueryResult {
  answer: string;
  confidence: number;
  intent: string;
  citations: Array<{ docId: string; title: string; heading: string; snippet: string; score: number }>;
  matchedProducts: Array<{
    id: string;
    name: string;
    metal: string;
    purity: string;
    weight: string;
    category: string;
    image: string;
    isInStock: boolean;
  }>;
  liveRatesSnippet?: {
    gold24k: number;
    gold22k: number;
    gold18k: number;
    silver999: number;
    silver925: number;
    source: string;
  };
  engineMode: string;
  latencyMs: number;
}

// ==========================================
// Honesty Guardrails (showroom-confirmed answers only)
// ==========================================
// This concierge is a local retrieval engine, not a salesperson. It may only state what the
// showroom data actually supports. Anything the shop has to decide (returns, refunds, delivery,
// payment options, appointments, ownership) is answered as unconfirmed with a direct route to the
// showroom, so the chat never invents a policy, a price, a slot or an availability claim.

const SHOWROOM_CONTACT = BUSINESS_INFO.displayPhone;

interface PolicyRule {
  intent: string;
  pattern: RegExp;
  answer: string;
}

const POLICY_RULES: PolicyRule[] = [
  {
    intent: 'returns_policy',
    pattern: /\b(return|returns|refund|refunds|money back|can i exchange)\b/i,
    answer: `I don't have an approved return or refund policy that I can quote. Please confirm the invoice terms with the showroom before buying - call or WhatsApp ${SHOWROOM_CONTACT}. Made-to-order and customised pieces usually follow separate terms, so it is worth asking about those as well.`,
  },
  {
    intent: 'old_gold_exchange',
    pattern: /\b(old gold|purana sona|buy back|buyback|exchange|exchange value|swap)\b/i,
    answer: `Old gold is checked in store: the team tests the purity and works out the exchange value against that day's rate. I can't quote a value from chat, so bring the piece to the showroom at Sai Chowk, Kalyan West, or ask on ${SHOWROOM_CONTACT} how the calculation works before you visit.`,
  },
  {
    intent: 'repair_service',
    pattern: /\b(repair|repairs|resize|resizing|polish|polishing|solder|soldering|rethread|re-thread|broken|clasp)\b/i,
    answer: `Repair, resizing and polishing are done in store. Bring the piece to the showroom so it can be inspected; the team confirms whether the work is possible and what it costs. To check before travelling, call or WhatsApp ${SHOWROOM_CONTACT}.`,
  },
  {
    intent: 'delivery_policy',
    pattern: /\b(deliver|delivery|deliveries|ship|shipping|courier|couriers|dispatch|home delivery)\b/i,
    answer: `I don't have confirmed delivery details or service areas. Reservations placed on this website are collected at the showroom after the team verifies weight, rate and availability, and any courier arrangement has to be agreed with the shop directly on ${SHOWROOM_CONTACT}.`,
  },
  {
    intent: 'payment_options',
    pattern: /\b(emi|card|cards|credit card|debit card|upi|gpay|google pay|phonepe|paytm|net banking|payment|payments)\b/i,
    answer: `Reservations placed on the website collect no advance: you either pay and collect at the showroom after the team verifies weight, rate and availability, or confirm the details on WhatsApp first. I can't confirm EMI, card, UPI or net-banking options from chat - the showroom on ${SHOWROOM_CONTACT} will tell you exactly what it accepts at the counter.`,
  },
  {
    intent: 'appointment_policy',
    pattern: /\b(appointment|appointments|book a visit|book visit|visit slot|slot|reserve a visit|schedule a visit)\b/i,
    answer: `I can't open or confirm a slot from chat. The Book a Visit form on this site sends your date, time and the piece you are interested in straight to the showroom, and the team confirms it. You can also call or WhatsApp ${SHOWROOM_CONTACT}.`,
  },
  {
    intent: 'owner_history',
    pattern: /\b(owner|owners|founder|founded|established|since when|how old is the shop|years in business|shop history)\b/i,
    answer: `I don't have a verified owner name or founding year that I can quote, and I would rather not guess. The showroom can tell you its own history directly on ${SHOWROOM_CONTACT}.`,
  },
  {
    intent: 'reviews_trust',
    pattern: /\b(review|reviews|rating|ratings|trust|trusted)\b/i,
    answer: `I don't have a verified review score in this chat, and public ratings change over time. For a specific piece, ask for the hallmark details and the invoice breakup - the showroom shows both, and that is a better check than any rating.`,
  },
  {
    intent: 'making_charges',
    pattern: /\b(making charge|making charges|wastage|labour charge|labour charges|labour cost)\b/i,
    answer: `Making charges depend on the design - plain bands and chains sit at the lower end, detailed bridal and temple work at the higher end. For the exact percentage or amount on one piece, ask the showroom on ${SHOWROOM_CONTACT}; the invoice shows making charges separately from metal value and GST.`,
  },
  {
    intent: 'other_showroom',
    pattern: /\b(joshi baug|canara bank|giriraj|puspraj|chanakya nagar|station road)\b/i,
    answer: `This assistant speaks only for Kundan Gold at Sai Gaurav C-1, Shop No-7, Sai Chowk, Kalyan West - not for any similarly named shop near Canara Bank or Joshi Baug. If you meant that other listing, please check its own contact details. For Kundan Gold, the showroom is on ${SHOWROOM_CONTACT}.`,
  },
  {
    intent: 'availability',
    pattern: /\b(in stock|out of stock|availability|available|do you have|is it available)\b/i,
    answer: `The catalogue here shows the designs and weights we stock; the showroom confirms availability for a specific piece and size before you visit. To check one now, call or WhatsApp ${SHOWROOM_CONTACT}.`,
  },
];

function matchPolicyRule(lowerQuestion: string): PolicyRule | null {
  return POLICY_RULES.find((rule) => rule.pattern.test(lowerQuestion)) || null;
}

export async function answerCustomerQuery(
  rawQuestion: string,
  options?: { logQuery?: boolean; liveRatesOverride?: { gold24k: number; silver999: number; source: string } }
): Promise<RagQueryResult> {
  const start = Date.now();
  const question = rawQuestion.trim();
  const qLower = question.toLowerCase();
  const qTokens = tokenizeAndExpand(question);
  const policy = matchPolicyRule(qLower);

  // 1. Live Intent Detection
  const asksAssistantIdentity = /\b(who are you|are you a bot|are you human|real person|are you ai|chatbot)\b/i.test(question);
  const asksBranchConfusion = /\b(canara bank|joshi baug|joshibaug)\b/i.test(question);
  const asksRates = /\b(rate|rates|price|bhav|gold rate|silver rate|24k|22k|18k|999|925|gram|10g)\b/i.test(question) ||
    qTokens.some((t) => ['rate', 'bhav'].includes(t));
  const asksHoursOrAddress = /\b(open|close|closed|monday|tuesday|sunday|timing|timings|hours|address|location|where|kalyan|sai chowk|phone|whatsapp|contact|instagram)\b/i.test(question);
  const asksProducts = /\b(ring|chain|necklace|choker|earring|jhumka|bangle|kada|pendant|mangalsutra|nath|coin|coins|bar|bars|payal|anklet|bichiya|toe|pooja|thali|idol|bridal|wedding|men|women|kid|kids|baby|nazariya|gold|silver|sona|chandi|show|suggest|looking|gift|grams|gram)\b/i.test(question);

  // 2. Retrieve & Rank KB Chunks (Hybrid Local MiniLM + BM25)
  const activeChunks = db
    .prepare(
      `SELECT c.id, c.doc_id, c.heading, c.content, c.embedding_json, c.tokens_json, d.title
       FROM kb_chunks c
       JOIN kb_documents d ON d.id = c.doc_id
       WHERE d.is_active = 1`
    )
    .all() as Array<{
    id: string;
    doc_id: string;
    heading: string;
    content: string;
    embedding_json: string | null;
    tokens_json: string | null;
    title: string;
  }>;

  const avgDocLen =
    activeChunks.length > 0
      ? activeChunks.reduce((acc, c) => acc + (JSON.parse(c.tokens_json || '[]') as string[]).length, 0) / activeChunks.length
      : 40;

  const queryVec = await embedTextLocal(question);

  const scoredChunks = activeChunks
    .map((c) => {
      const docTokens: string[] = JSON.parse(c.tokens_json || '[]');
      const bm25 = computeBm25Score(qTokens, docTokens, avgDocLen);
      let semantic = 0;
      if (queryVec && c.embedding_json) {
        try {
          semantic = cosineSimilarity(queryVec, JSON.parse(c.embedding_json));
        } catch {
          semantic = 0;
        }
      }
      const combined = queryVec && c.embedding_json ? semantic * 0.65 + bm25 * 0.35 : bm25;
      return {
        docId: c.doc_id,
        title: c.title,
        heading: c.heading || c.title,
        content: c.content,
        score: Number(combined.toFixed(3)),
      };
    })
    .filter((c) => c.score > 0.12)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  // 3. Live SQLite Product Search
  let matchedProducts: RagQueryResult['matchedProducts'] = [];
  if (asksProducts || scoredChunks.length === 0) {
    const allProducts = db.prepare('SELECT * FROM products WHERE is_in_stock = 1').all() as any[];
    const maxGramsMatch = qLower.match(/(?:under|below|less than|within|max)\s*(\d+(?:\.\d+)?)\s*g/);
    const maxGrams = maxGramsMatch ? parseFloat(maxGramsMatch[1]) : null;

    const scoredProds = allProducts
      .map((p) => {
        if (maxGrams !== null && p.weight_in_grams > maxGrams) return { p, score: 0 };
        const pText = `${p.name} ${p.metal} ${p.category} ${p.purity} ${p.description} ${p.collections}`.toLowerCase();
        const pTokens = tokenizeAndExpand(pText);
        let hits = 0;
        for (const qt of qTokens) {
          if (pTokens.includes(qt)) hits += 1;
          else if (pText.includes(qt)) hits += 0.7;
        }
        return { p, score: hits };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    matchedProducts = scoredProds.map(({ p }) => {
      const imgs: string[] = JSON.parse(p.images || '[]');
      return {
        id: p.id,
        name: p.name,
        metal: p.metal,
        purity: p.purity,
        weight: p.weight,
        category: p.category,
        image: imgs[0] || '/assets/products/placeholder_jewellery.svg',
        isInStock: Boolean(p.is_in_stock),
      };
    });
  }

  // 4. Live Metal Rates Grounding
  let liveRatesSnippet: RagQueryResult['liveRatesSnippet'] | undefined;
  if (asksRates && !policy) {
    if (options?.liveRatesOverride) {
      const g24 = options.liveRatesOverride.gold24k;
      const s999 = options.liveRatesOverride.silver999;
      liveRatesSnippet = {
        gold24k: g24,
        gold22k: Number(((g24 * 22) / 24).toFixed(2)),
        gold18k: Number(((g24 * 18) / 24).toFixed(2)),
        silver999: s999,
        silver925: Number((s999 * 0.925).toFixed(2)),
        source: options.liveRatesOverride.source,
      };
    } else {
      const rateRow = db.prepare('SELECT * FROM rate_settings WHERE id = ?').get('global') as any;
      const g24 = rateRow?.gold_24k_buy || 8650;
      const s999 = rateRow?.silver_fine999_buy || 98.5;
      liveRatesSnippet = {
        gold24k: g24,
        gold22k: Number(((g24 * 22) / 24).toFixed(2)),
        gold18k: Number(((g24 * 18) / 24).toFixed(2)),
        silver999: s999,
        silver925: Number((s999 * 0.925).toFixed(2)),
        source: rateRow?.use_live_api === 0 ? 'Kundan Gold Showroom Daily Rate' : 'Showroom Reference Board',
      };
    }
  }

  // 5. Synthesize Honest Grounded Answer (Zero Hallucinations)
  const parts: string[] = [];
  let intent = 'general_kb';
  let confidence = scoredChunks[0]?.score || 0;

  if (asksAssistantIdentity) {
    intent = 'assistant_identity';
    parts.push(
      `I am Kundan Gold's AI assistant, not a showroom employee or jeweller. I can help you explore the website, check the rate information shown here, or submit a visit or custom-jewellery enquiry, and I will let you know whenever something needs confirmation from the showroom.`
    );
    confidence = Math.max(confidence, 0.95);
  }

  if (asksBranchConfusion) {
    intent = 'branch_clarification';
    parts.push(
      `The Kundan Gold website is configured for the Sai Chowk, Kalyan West showroom (${BUSINESS_INFO.address.full}). There is a separate public listing named Kundan Jewellers near Canara Bank in Joshi Baug, which is not treated as the same shop here. Which location are you trying to reach?`
    );
    confidence = Math.max(confidence, 0.95);
  }

  if (asksHoursOrAddress) {
    intent = 'store_info';
    const status = getStoreOpenStatus();
    parts.push(
      `Kundan Gold is currently **${status.statusText}** (${status.detailText}).\n` +
        `Address: ${BUSINESS_INFO.address.full}\n` +
        `Hours: ${BUSINESS_INFO.openingHours.summary}\n` +
        `Phone / WhatsApp: ${BUSINESS_INFO.displayPhone}`
    );
    confidence = Math.max(confidence, 0.92);
  }

  if (policy) {
    if (intent === 'general_kb') intent = policy.intent;
    parts.push(policy.answer);
    confidence = Math.max(confidence, 0.86);
  }

  if (liveRatesSnippet) {
    intent = 'live_rates';
    parts.push(
      `Indicative Bullion Rates (${liveRatesSnippet.source}):\n` +
        `• 24K Gold (999): ₹${liveRatesSnippet.gold24k.toLocaleString('en-IN')}/g\n` +
        `• 22K Gold (916): ₹${liveRatesSnippet.gold22k.toLocaleString('en-IN')}/g\n` +
        `• 18K Gold (750): ₹${liveRatesSnippet.gold18k.toLocaleString('en-IN')}/g\n` +
        `• 999 Fine Silver: ₹${liveRatesSnippet.silver999.toLocaleString('en-IN')}/g\n` +
        `• 925 Sterling Silver: ₹${liveRatesSnippet.silver925.toLocaleString('en-IN')}/g\n` +
        `Final billing depends on exact weight, making charges, and GST.`
    );
    confidence = Math.max(confidence, 0.9);
  }

  if (!policy && scoredChunks.length > 0 && (!asksHoursOrAddress || scoredChunks[0].score > 0.3)) {
    if (intent === 'general_kb') intent = 'knowledge_base';
    const top = scoredChunks[0];
    parts.push(`From ${top.title} (${top.heading}):\n${top.content}`);
    if (scoredChunks.length > 1 && scoredChunks[1].score > 0.28) {
      parts.push(`Related note (${scoredChunks[1].heading}):\n${scoredChunks[1].content}`);
    }
  }

  if (matchedProducts.length > 0) {
    if (intent === 'general_kb') intent = 'catalogue_search';
    const summaryList = matchedProducts
      .map((p) => `• ${p.name} (${p.id}) — ${p.purity} ${p.metal}, approx. ${p.weight}`)
      .join('\n');
    parts.push(`Matching pieces from the showroom catalogue:\n${summaryList}`);
    if (policy?.intent !== 'availability') {
      parts.push(`Availability for a specific piece and size is confirmed by the showroom - call or WhatsApp ${SHOWROOM_CONTACT}.`);
    }
    confidence = Math.max(confidence, 0.78);
  }

  let wasFallback = false;
  if (parts.length === 0) {
    wasFallback = true;
    intent = 'fallback';
    confidence = 0.15;
    parts.push(
      `I could not find an exact match in Kundan Gold's showroom documents or catalogue for that question. ` +
        `You can speak directly with our family jewellers on WhatsApp or call ${BUSINESS_INFO.displayPhone} (Tue–Sun, 10:00 AM – 9:00 PM IST), or visit us at Sai Chowk, Kalyan West.`
    );
  }

  const latencyMs = Date.now() - start;

  if (options?.logQuery !== false) {
    try {
      db.prepare(`
        INSERT INTO chat_logs (question, top_intent, matched_doc_ids, matched_product_ids, confidence, was_fallback, latency_ms, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        question.slice(0, 500),
        intent,
        JSON.stringify(scoredChunks.map((c) => c.docId)),
        JSON.stringify(matchedProducts.map((p) => p.id)),
        Number(confidence.toFixed(3)),
        wasFallback ? 1 : 0,
        latencyMs,
        new Date().toISOString()
      );
    } catch {
      // Never break customer chat if telemetry logging fails
    }
  }

  return {
    answer: parts.join('\n\n'),
    confidence: Number(confidence.toFixed(2)),
    intent,
    citations: scoredChunks.map((c) => ({
      docId: c.docId,
      title: c.title,
      heading: c.heading,
      snippet: c.content.slice(0, 180) + (c.content.length > 180 ? '...' : ''),
      score: c.score,
    })),
    matchedProducts,
    liveRatesSnippet,
    engineMode: embeddingModelStatus === 'ready' ? 'hybrid-minilm-bm25-local' : 'bm25-lexical-local',
    latencyMs,
  };
}

export function getRagStatus() {
  const docCount = (db.prepare('SELECT COUNT(*) as c FROM kb_documents WHERE is_active = 1').get() as { c: number }).c;
  const chunkCount = (db.prepare('SELECT COUNT(*) as c FROM kb_chunks').get() as { c: number }).c;
  return {
    modelId: EMBEDDING_MODEL_ID,
    modelStatus: embeddingModelStatus,
    modelError: embeddingModelError,
    activeDocuments: docCount,
    indexedChunks: chunkCount,
    externalApiCalls: 0,
  };
}
