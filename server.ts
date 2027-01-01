import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  ALLOWED_CHART_MIME_TYPES,
  MAX_CHART_IMAGES,
  MAX_NOTE_LENGTH,
  TRADING_STYLES,
  sanitizeAnalysisResult,
} from './src/utils/trendSnap.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_IMAGE_BASE64_LENGTH = 6_000_000; // ~4.5MB binary
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_CHART_MIME_TYPES);
const ALLOWED_STYLE_SET = new Set<string>(TRADING_STYLES);

function getAiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    isChart: { type: 'boolean' },
    trend: { type: 'string', enum: ['Uptrend', 'Downtrend', 'Sideways', 'Unclear'] },
    score: { type: 'number', description: '-100 (strongly bearish) to 100 (strongly bullish)' },
    strength: { type: 'string', enum: ['Weak', 'Moderate', 'Strong'] },
    confidence: { type: 'string', enum: ['Low', 'Medium', 'High'] },
    bias: { type: 'string', enum: ['Bullish', 'Bearish', 'Wait'] },
    symbol: { type: 'string' },
    structure: { type: 'string' },
    pattern: { type: 'string' },
    summary: { type: 'string' },
    timeframes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          timeframe: { type: 'string' },
          trend: { type: 'string', enum: ['Uptrend', 'Downtrend', 'Sideways', 'Unclear'] },
          note: { type: 'string' },
        },
        required: ['timeframe', 'trend', 'note'],
      },
    },
    alignment: { type: 'string' },
    evidence: { type: 'array', items: { type: 'string' } },
    against: { type: 'array', items: { type: 'string' } },
    support: { type: 'array', items: { type: 'string' } },
    resistance: { type: 'array', items: { type: 'string' } },
    plan: {
      anyOf: [
        { type: 'null' },
        {
          type: 'object',
          properties: {
            side: { type: 'string', enum: ['Long', 'Short'] },
            entry: { type: 'number' },
            stop: { type: 'number' },
            target: { type: 'number' },
            trigger: { type: 'string' },
          },
          required: ['side', 'entry', 'stop', 'target', 'trigger'],
        },
      ],
    },
    invalidation: { type: 'string' },
  },
  required: ['isChart', 'summary'],
};

interface UploadedChartInput {
  mimeType: string;
  data: string;
}

function validateImagesPayload(raw: unknown): {
  ok: true;
  images: UploadedChartInput[];
} | {
  ok: false;
  error: string;
} {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: 'Please upload at least 1 chart image.' };
  }
  if (raw.length > MAX_CHART_IMAGES) {
    return { ok: false, error: `Upload at most ${MAX_CHART_IMAGES} chart images.` };
  }

  const images: UploadedChartInput[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `Chart image ${i + 1} is invalid.` };
    }
    const mimeType = String((item as Record<string, unknown>).mimeType ?? '').trim().toLowerCase();
    let data = String((item as Record<string, unknown>).data ?? '').trim();

    if (data.startsWith('data:')) {
      const commaIdx = data.indexOf(',');
      if (commaIdx === -1) {
        return { ok: false, error: `Chart image ${i + 1} has an invalid data URL.` };
      }
      data = data.slice(commaIdx + 1).trim();
    }

    if (!ALLOWED_MIME_SET.has(mimeType)) {
      return { ok: false, error: 'Please use PNG, JPEG, WebP, or GIF images.' };
    }
    if (!data || data.length > MAX_IMAGE_BASE64_LENGTH) {
      return {
        ok: false,
        error: `Chart image ${i + 1} is empty or too large. Please use a smaller screenshot.`,
      };
    }
    const compact = data.replace(/\s+/g, '');
    if (!BASE64_REGEX.test(compact)) {
      return { ok: false, error: `Chart image ${i + 1} could not be decoded.` };
    }
    images.push({ mimeType, data: compact });
  }

  return { ok: true, images };
}

function getUpstreamStatus(err: unknown): number {
  const status = (err as { status?: number; code?: number })?.status;
  if (typeof status === 'number' && status >= 400 && status < 600) {
    return status;
  }
  const message = err instanceof Error ? err.message : String(err);
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(message)) return 429;
  if (/UNAUTHENTICATED|ACCESS_TOKEN_TYPE_UNSUPPORTED|API key not valid|AuthenticationError|401/i.test(message)) return 401;
  if (/PERMISSION_DENIED|API_KEY_INVALID|403/i.test(message)) return 403;
  if (/INVALID_ARGUMENT|400/i.test(message)) return 400;
  return 502;
}

function buildChartPrompt(count: number, style: string, note: string): string {
  return `The ${count} image(s) are screenshots or photos of trading charts (usually TradingView), ideally one symbol on different timeframes. Analyze the price trend for this trading style: ${style}.
User note (context only): ${note || 'none'}

Rules:
- Use only what is clearly visible. Never invent a symbol, timeframe, price, or indicator; write "Not visible" instead.
- Examine market structure (swing highs/lows, breaks of structure), chart and candle patterns, moving averages, volume, RSI, MACD, and other indicators if shown.
- Weight the higher timeframe for overall direction and the lower timeframe for entry timing.
- If the images show different symbols, state that in summary, set trend to "Unclear", and set plan to null.
- score is an integer from -100 (strongly bearish) to 100 (strongly bullish).
- Return a trade plan ONLY if there is a clear setup and the price scale is readable, using plain numbers for entry, stop, and target (Long requires stop < entry < target; Short requires target < entry < stop). Otherwise set plan to null.
- Always list signals against your read.
- If signals conflict or the screenshot is blurry, use "Sideways" or "Unclear" with "Low" confidence.
- Write in plain, direct language.
- If the image is not a price chart, return {"isChart": false, "summary": "brief reason"}.`;
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  const handleAnalyzeRequest = async (
    req: Request,
    res: Response,
    format: 'wrapped' | 'flat'
  ) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Chart reading is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawImages = Array.isArray(body.images)
      ? body.images.map((item) =>
          typeof item === 'string' ? { mimeType: 'image/jpeg', data: item } : item
        )
      : body.images;

    const validation = validateImagesPayload(rawImages);
    if (validation.ok === false) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const requestedStyle = String(body.style ?? '').trim();
    const style = ALLOWED_STYLE_SET.has(requestedStyle)
      ? requestedStyle
      : 'Day trading (hours)';
    const note = String(body.note ?? '').trim().slice(0, MAX_NOTE_LENGTH);

    const inputBlocks = [
      ...validation.images.map((img) => ({
        type: 'image' as const,
        mime_type: img.mimeType,
        data: img.data,
      })),
      {
        type: 'text' as const,
        text: buildChartPrompt(validation.images.length, style, note),
      },
    ];

    try {
      const ai = getAiClient(apiKey);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are TrendSnap, an objective technical chart analyst for Key of Forex Academy. Report only what is visible on the chart screenshot(s) and return strict JSON matching the schema.',
        input: inputBlocks,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RESPONSE_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'No analysis was returned for this image. Please try a clearer screenshot.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'The chart analysis could not be parsed. Please try again.',
        });
        return;
      }

      const sanitized = sanitizeAnalysisResult(parsed);
      res.json(format === 'wrapped' ? { analysis: sanitized } : sanitized);
    } catch (error) {
      const status = getUpstreamStatus(error);
      if (status === 429) {
        res.status(429).json({
          error: 'Usage limit reached. Please wait a moment and try again.',
        });
        return;
      }
      if (status === 401 || status === 403) {
        res.status(status).json({
          error:
            'Your GEMINI_API_KEY could not be authenticated. Please select or update a valid Gemini API key in Settings > Secrets.',
        });
        return;
      }
      if (status === 400) {
        res.status(400).json({
          error: 'That image could not be processed. Try a smaller or clearer chart screenshot.',
        });
        return;
      }
      console.error('Chart analysis error:', error instanceof Error ? error.message : error);
      res.status(502).json({
        error: 'Unable to analyze the chart right now. Please try again.',
      });
    }
  };

  // Prevent browsers from caching stale standalone TrendSnap and Journal HTML
  app.use(['/trendsnap.html', '/journal.html'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.post('/api/analyze', (req, res) => {
    void handleAnalyzeRequest(req, res, 'flat');
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Key of Forex Academy server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
