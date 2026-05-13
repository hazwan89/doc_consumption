const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { ensureDatabase, saveDocumentChunks, getAllDocumentChunks, fetchSetting, saveSetting } = require('./db');
const { parseMarkdownToChunks } = require('./utils/markdown');

const app = express();
const PORT = process.env.PORT || 4000;
const EXTERNAL_API_URL = process.env.EXTERNAL_API_URL;
const EXTERNAL_API_KEY = process.env.EXTERNAL_API_KEY;
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../uploads'));

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.\-_.]/g, '_')}`;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'text/markdown' && path.extname(file.originalname).toLowerCase() !== '.md') {
      return cb(new Error('Only Markdown (.md) files are allowed')); 
    }
    cb(null, true);
  }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));

async function getEmbedding(text) {
  if (!EXTERNAL_API_URL || !EXTERNAL_API_KEY) {
    throw new Error('Missing EXTERNAL_API_URL or EXTERNAL_API_KEY');
  }

  const response = await fetch(EXTERNAL_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${EXTERNAL_API_KEY}`
    },
    body: JSON.stringify({ type: 'embedding', input: text })
  });

  const payload = await response.json();
  if (!response.ok || !payload?.data?.[0]?.embedding) {
    throw new Error(`Embedding API error: ${payload?.error || response.statusText}`);
  }

  return payload.data[0].embedding;
}

async function getLLMAnswer(question, contextChunks) {
  if (!EXTERNAL_API_URL || !EXTERNAL_API_KEY) {
    throw new Error('Missing EXTERNAL_API_URL or EXTERNAL_API_KEY');
  }

  const contextText = contextChunks.map((chunk, index) => `Chunk ${index + 1}:
${chunk.chunk_text}`).join('\n\n---\n\n');
  const prompt = `You are a helpful assistant. Use the following document chunks to answer the user question.\n\n${contextText}\n\nUser question: ${question}`;

  const response = await fetch(EXTERNAL_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${EXTERNAL_API_KEY}`
    },
    body: JSON.stringify({ type: 'completion', prompt })
  });

  const payload = await response.json();
  if (!response.ok || !payload?.data?.[0]?.text) {
    throw new Error(`LLM API error: ${payload?.error || response.statusText}`);
  }

  return payload.data[0].text.trim();
}

function cosineSimilarity(a, b) {
  const dot = a.reduce((sum, value, index) => sum + value * b[index], 0);
  const aNorm = Math.sqrt(a.reduce((sum, value) => sum + value * value, 0));
  const bNorm = Math.sqrt(b.reduce((sum, value) => sum + value * value, 0));
  return dot / (Math.max(aNorm * bNorm, 1e-10));
}

async function searchRelevantChunks(queryEmbedding, topK = 4) {
  const rows = await getAllDocumentChunks();
  const scored = rows
    .map((row) => ({
      ...row,
      embedding: JSON.parse(row.embedding),
      score: cosineSimilarity(queryEmbedding, JSON.parse(row.embedding))
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored;
}

app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const filePath = path.join(UPLOAD_DIR, req.file.filename);
    const markdown = fs.readFileSync(filePath, 'utf-8');
    const chunks = parseMarkdownToChunks(markdown);
    const enrichedChunks = [];

    for (const chunk of chunks) {
      const embedding = await getEmbedding(chunk);
      enrichedChunks.push({ chunk_text: chunk, embedding });
    }

    await saveDocumentChunks(req.file.filename, enrichedChunks);

    res.json({ success: true, uploadedFile: req.file.filename, chunkCount: enrichedChunks.length });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/chat', async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) {
      return res.status(400).json({ error: 'Question is required.' });
    }

    const queryEmbedding = await getEmbedding(question);
    const topChunks = await searchRelevantChunks(queryEmbedding, 4);
    const answer = await getLLMAnswer(question, topChunks);

    res.json({ answer, context: topChunks.map(({ file_name, chunk_text, score }) => ({ file_name, chunk_text, score })) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/settings', async (req, res) => {
  try {
    const theme = await fetchSetting('theme');
    const apiKey = await fetchSetting('apiKey');
    res.json({ theme, apiKey });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/settings', async (req, res) => {
  try {
    const { theme, apiKey } = req.body;
    if (theme) await saveSetting('theme', theme);
    if (apiKey) await saveSetting('apiKey', apiKey);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

(async () => {
  await ensureDatabase();
  app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
  });
})();
