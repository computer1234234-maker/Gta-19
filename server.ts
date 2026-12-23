import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { buildCatalog, type CatalogItem } from './src/shared/catalog.ts';
import { rankBySimilarity, similarityToPercent } from './src/shared/similarity.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '12mb' }));

// Shared Gemini client for embeddings
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const catalogItems: CatalogItem[] = buildCatalog();
const catalogEmbeddingCache = new Map<string, number[]>();

function requireApiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'API-ключ Gemini не настроен на сервере. Добавьте GEMINI_API_KEY в Settings > Secrets.',
    });
    return false;
  }
  return true;
}

async function ensureCatalogEmbeddings(): Promise<Array<{ item: CatalogItem; embedding: number[] }>> {
  const missing = catalogItems.filter((item) => !catalogEmbeddingCache.has(item.id));
  if (missing.length > 0) {
    // Batch embed missing catalog entries in chunks to keep request sizes well within limits
    const chunkSize = 12;
    for (let i = 0; i < missing.length; i += chunkSize) {
      const chunk = missing.slice(i, i + chunkSize);
      const res = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: chunk.map((c) => c.searchText),
      });
      const embeddings = res.embeddings ?? [];
      if (embeddings.length !== chunk.length) {
        throw new Error('Embedding response count mismatch');
      }
      for (let j = 0; j < chunk.length; j++) {
        const vals = embeddings[j]?.values;
        if (!vals || !vals.length) {
          throw new Error(`Missing embedding vector for ${chunk[j].id}`);
        }
        catalogEmbeddingCache.set(chunk[j].id, vals);
      }
    }
  }

  return catalogItems.map((item) => ({
    item,
    embedding: catalogEmbeddingCache.get(item.id)!,
  }));
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, catalogCount: catalogItems.length });
});

app.get('/api/catalog', (_req, res) => {
  res.json({ items: catalogItems });
});

app.post('/api/search/match', async (req, res) => {
  try {
    const queryText = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const imageMimeType = typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType.trim() : '';
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const audioMimeType = typeof req.body?.audioMimeType === 'string' ? req.body.audioMimeType.trim() : '';
    const limit = Math.min(Math.max(Number(req.body?.limit) || 6, 1), 16);

    if (!queryText && !imageBase64 && !audioBase64) {
      res.status(400).json({ error: 'Введите запрос или прикрепите изображение/аудио для поиска.' });
      return;
    }

    if (!requireApiKey(res)) return;

    const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [];
    if (queryText) {
      parts.push(queryText);
    }
    if (imageBase64 && imageMimeType) {
      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      parts.push({
        inlineData: {
          data: cleanBase64,
          mimeType: imageMimeType,
        },
      });
    }
    if (audioBase64 && audioMimeType) {
      const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '');
      parts.push({
        inlineData: {
          data: cleanBase64,
          mimeType: audioMimeType,
        },
      });
    }

    const [queryRes, catalogEntries] = await Promise.all([
      ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: parts.length === 1 ? parts[0] : { parts: parts.map((p) => (typeof p === 'string' ? { text: p } : p)) },
      }),
      ensureCatalogEmbeddings(),
    ]);

    const queryEmbedding = queryRes.embeddings?.[0]?.values;
    if (!queryEmbedding || !queryEmbedding.length) {
      res.status(502).json({ error: 'Не удалось вычислить вектор запроса.' });
      return;
    }

    // Optional category filter
    const typeFilter = typeof req.body?.typeFilter === 'string' ? req.body.typeFilter : 'all';
    const filteredEntries =
      typeFilter && typeFilter !== 'all'
        ? catalogEntries.filter((e) => e.item.type === typeFilter)
        : catalogEntries;

    const ranked = rankBySimilarity(queryEmbedding, filteredEntries, limit).map((r) => ({
      ...r.item,
      similarity: r.score,
      matchPercent: similarityToPercent(r.score),
    }));

    res.json({
      model: 'gemini-embedding-2',
      query: queryText,
      usedImage: Boolean(imageBase64 && imageMimeType),
      usedAudio: Boolean(audioBase64 && audioMimeType),
      results: ranked,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Ошибка семантического поиска.';
    console.error('[Search match error]', message);
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));
  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`СЕКТОР III server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
