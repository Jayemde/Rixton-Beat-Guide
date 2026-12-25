import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface YouTubeSearchItem {
  videoId: string;
  title: string;
  artist: string;
  durationSec: number;
  thumbnail: string;
  detectedBpm: number | null;
}

function parseDurationText(text: string): number {
  const parts = text
    .trim()
    .split(':')
    .map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 210;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 210;
}

function detectBpmFromTitle(title: string): number | null {
  const match = title.match(/\b(\d{2,3})\s*bpm\b/i);
  if (!match) return null;
  const val = Number(match[1]);
  return val >= 55 && val <= 200 ? val : null;
}

function collectVideoRenderers(node: unknown, out: YouTubeSearchItem[], seen: Set<string>): void {
  if (!node || typeof node !== 'object' || out.length >= 16) return;

  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, seen);
      if (out.length >= 16) return;
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (record.videoRenderer && typeof record.videoRenderer === 'object') {
    const vr = record.videoRenderer as Record<string, unknown>;
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';

    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) && !seen.has(videoId)) {
      const titleObj = vr.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
      const title =
        titleObj?.runs?.map((r) => r.text ?? '').join('').trim() ||
        titleObj?.simpleText?.trim() ||
        '';

      const ownerObj = (vr.ownerText || vr.shortBylineText || vr.longBylineText) as
        | { runs?: Array<{ text?: string }>; simpleText?: string }
        | undefined;
      const artist =
        ownerObj?.runs?.map((r) => r.text ?? '').join('').trim() ||
        ownerObj?.simpleText?.trim() ||
        'YouTube Music';

      const lengthObj = vr.lengthText as { simpleText?: string } | undefined;
      // Skip livestreams (no lengthText)
      if (title && lengthObj?.simpleText) {
        const durationSec = parseDurationText(lengthObj.simpleText);
        // Filter out ultra-long multi-hour compilations (> 18 min) so drum charts stay crisp
        if (durationSec >= 25 && durationSec <= 1080) {
          seen.add(videoId);
          out.push({
            videoId,
            title,
            artist,
            durationSec,
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            detectedBpm: detectBpmFromTitle(title),
          });
        }
      }
    }
  }

  for (const val of Object.values(record)) {
    if (val && typeof val === 'object') {
      collectVideoRenderers(val, out, seen);
      if (out.length >= 16) return;
    }
  }
}

function extractBalancedJsonObject(str: string, startBraceIdx: number): string | null {
  if (str[startBraceIdx] !== '{') return null;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startBraceIdx; i < str.length; i++) {
    const ch = str[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return str.slice(startBraceIdx, i + 1);
      }
    }
  }
  return null;
}

async function searchYouTubeVideos(query: string): Promise<YouTubeSearchItem[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
      Cookie: 'CONSENT=YES+cb; SOCS=CAI',
    },
  });

  if (!response.ok) {
    throw new Error(`YouTube search HTTP ${response.status}`);
  }

  const html = await response.text();
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  let jsonStr: string | null = null;

  for (const marker of markers) {
    const startIdx = html.indexOf(marker);
    if (startIdx !== -1) {
      const braceIdx = html.indexOf('{', startIdx + marker.length);
      if (braceIdx !== -1) {
        jsonStr = extractBalancedJsonObject(html, braceIdx);
        if (jsonStr) break;
      }
    }
  }

  if (!jsonStr) {
    return [];
  }

  const data = JSON.parse(jsonStr) as unknown;
  const results: YouTubeSearchItem[] = [];
  collectVideoRenderers(data, results, new Set<string>());
  return results;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json());

  // Live YouTube Music search endpoint (no API key required)
  app.get('/api/youtube/search', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const drumlessOnly = req.query.drumless === '1';

    if (!rawQuery || rawQuery.length > 120) {
      res.status(400).json({ error: 'Please provide a search query.' });
      return;
    }

    const searchQuery = drumlessOnly
      ? `${rawQuery} drumless backing track`
      : rawQuery.toLowerCase().includes('drumless') || rawQuery.toLowerCase().includes('audio')
        ? rawQuery
        : `${rawQuery} audio`;

    try {
      const items = await searchYouTubeVideos(searchQuery);
      res.json({ query: rawQuery, items });
    } catch (err) {
      console.error('YouTube search failed:', err);
      res.status(502).json({ error: 'Could not reach YouTube search right now.', items: [] });
    }
  });

  // Official public YouTube oEmbed metadata lookup for pasted URLs
  app.get('/api/youtube/oembed', async (req, res) => {
    const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
      res.status(400).json({ error: 'Invalid YouTube video ID.' });
      return;
    }

    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${id}`,
      )}&format=json`;
      const response = await fetch(oembedUrl);
      if (!response.ok) {
        res.status(404).json({ error: 'Video metadata unavailable.' });
        return;
      }
      const data = (await response.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      res.json({
        videoId: id,
        title: data.title ?? `YouTube Track (${id})`,
        artist: data.author_name ?? 'YouTube Music',
        thumbnail: data.thumbnail_url ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      });
    } catch {
      res.status(502).json({ error: 'Failed to fetch YouTube metadata.' });
    }
  });

  if (!isProduction) {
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
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output missing.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Rixton Music server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
