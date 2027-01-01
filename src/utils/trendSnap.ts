import type {
  TrendSnapAnalysis,
  TrendSnapBias,
  TrendSnapConfidence,
  TrendSnapJournalEntry,
  TrendSnapPlan,
  TrendSnapStrength,
  TrendSnapTimeframe,
  TrendSnapTrend,
  TrendSnapWatchRow,
} from '../types/trading';

export const ALLOWED_CHART_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

export const TRADING_STYLES = [
  'Scalping (minutes)',
  'Day trading (hours)',
  'Swing trading (days to weeks)',
  'Position (months)',
] as const;

export const MAX_CHART_IMAGES = 3;
export const MAX_NOTE_LENGTH = 500;

const VALID_TRENDS: ReadonlySet<TrendSnapTrend> = new Set([
  'Uptrend',
  'Downtrend',
  'Sideways',
  'Unclear',
]);
const VALID_STRENGTHS: ReadonlySet<TrendSnapStrength> = new Set([
  'Weak',
  'Moderate',
  'Strong',
]);
const VALID_CONFIDENCES: ReadonlySet<TrendSnapConfidence> = new Set([
  'Low',
  'Medium',
  'High',
]);
const VALID_BIASES: ReadonlySet<TrendSnapBias> = new Set([
  'Bullish',
  'Bearish',
  'Wait',
]);

export function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const cleaned = String(value ?? '').replace(/,/g, '').trim();
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatPriceValue(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

export function getTrendTone(trend: string): 'up' | 'down' | 'flat' {
  if (/^up/i.test(trend)) return 'up';
  if (/^down/i.test(trend)) return 'down';
  return 'flat';
}

export function clampScore(value: unknown): number | null {
  const n = parseFiniteNumber(value);
  if (n === null) return null;
  return Math.round(Math.max(-100, Math.min(100, n)));
}

export function normalizeTradePlan(rawPlan: unknown): TrendSnapPlan | null {
  if (!rawPlan || typeof rawPlan !== 'object') return null;
  const p = rawPlan as Record<string, unknown>;
  const side = p.side === 'Long' || p.side === 'Short' ? p.side : null;
  const entry = parseFiniteNumber(p.entry);
  const stop = parseFiniteNumber(p.stop);
  const target = parseFiniteNumber(p.target);

  if (!side || entry === null || stop === null || target === null) {
    return null;
  }

  const validLevels =
    side === 'Long'
      ? stop < entry && entry < target
      : target < entry && entry < stop;

  if (!validLevels) {
    return null;
  }

  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  if (risk <= 0) return null;

  return {
    side,
    entry,
    stop,
    target,
    rr: reward / risk,
    trigger: typeof p.trigger === 'string' ? p.trigger.trim().slice(0, 300) : '',
  };
}

function cleanStringList(raw: unknown, maxItems = 10, maxLen = 240): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => String(item ?? '').trim().slice(0, maxLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function cleanText(raw: unknown, fallback: string, maxLen = 400): string {
  const str = String(raw ?? '').trim();
  return (str || fallback).slice(0, maxLen);
}

function cleanTimeframes(raw: unknown): TrendSnapTimeframe[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 3)
    .map((t) => {
      const trendCandidate = String(t.trend ?? '').trim() as TrendSnapTrend;
      return {
        timeframe: cleanText(t.timeframe, 'Unknown', 40),
        trend: VALID_TRENDS.has(trendCandidate) ? trendCandidate : 'Unclear',
        note: cleanText(t.note, '', 260),
      };
    });
}

export function sanitizeAnalysisResult(raw: unknown): TrendSnapAnalysis {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid analysis payload returned from server.');
  }

  const obj = raw as Record<string, unknown>;
  if (obj.isChart === false) {
    return {
      isChart: false,
      summary: cleanText(
        obj.summary,
        'That does not look like a price chart. Try a clearer screenshot.',
        500
      ),
      trend: 'Unclear',
      score: null,
      strength: 'Weak',
      confidence: 'Low',
      bias: 'Wait',
      symbol: 'Not visible',
      structure: 'Not visible',
      pattern: 'Not visible',
      timeframes: [],
      alignment: '',
      evidence: [],
      against: [],
      support: [],
      resistance: [],
      plan: null,
      invalidation: '',
    };
  }

  const trendVal = String(obj.trend ?? '').trim() as TrendSnapTrend;
  const strengthVal = String(obj.strength ?? '').trim() as TrendSnapStrength;
  const confidenceVal = String(obj.confidence ?? '').trim() as TrendSnapConfidence;
  const biasVal = String(obj.bias ?? '').trim() as TrendSnapBias;

  return {
    isChart: true,
    trend: VALID_TRENDS.has(trendVal) ? trendVal : 'Unclear',
    score: clampScore(obj.score),
    strength: VALID_STRENGTHS.has(strengthVal) ? strengthVal : 'Weak',
    confidence: VALID_CONFIDENCES.has(confidenceVal) ? confidenceVal : 'Low',
    bias: VALID_BIASES.has(biasVal) ? biasVal : 'Wait',
    symbol: cleanText(obj.symbol, 'Not visible', 40),
    structure: cleanText(obj.structure, 'Not visible', 160),
    pattern: cleanText(obj.pattern, 'Not visible', 160),
    summary: cleanText(obj.summary, 'Chart analysis complete.', 600),
    timeframes: cleanTimeframes(obj.timeframes),
    alignment: cleanText(obj.alignment, '', 360),
    evidence: cleanStringList(obj.evidence),
    against: cleanStringList(obj.against),
    support: cleanStringList(obj.support, 8, 80),
    resistance: cleanStringList(obj.resistance, 8, 80),
    plan: normalizeTradePlan(obj.plan),
    invalidation: cleanText(obj.invalidation, '', 300),
  };
}

export function normalizeSymbolForCalculator(symbol: string): string {
  const cleaned = symbol.trim().toUpperCase().replace(/[^A-Z0-9/]/g, '');
  if (!cleaned || cleaned === 'NOTVISIBLE') return 'EUR/USD';
  if (cleaned.includes('/')) return cleaned;
  // Normalize common 6-letter FX / metals or crypto pairs like EURUSD, XAUUSD, BTCUSDT
  if (/^[A-Z]{6}$/.test(cleaned)) {
    return `${cleaned.slice(0, 3)}/${cleaned.slice(3)}`;
  }
  if (cleaned.endsWith('USDT') && cleaned.length > 4) {
    return `${cleaned.slice(0, -4)}/USD`;
  }
  if (cleaned.endsWith('USD') && cleaned.length > 3) {
    return `${cleaned.slice(0, -3)}/USD`;
  }
  return cleaned;
}

export function buildJournalEntry(
  analysis: TrendSnapAnalysis,
  whenLabel: string,
  id: string = `ts_${Date.now()}`
): TrendSnapJournalEntry {
  const tfLabels = analysis.timeframes
    .map((t) => t.timeframe)
    .filter((v) => v && v !== 'Not visible' && v !== 'Unknown');
  const labelParts = [
    analysis.symbol && analysis.symbol !== 'Not visible' ? analysis.symbol : '',
    ...tfLabels,
  ].filter(Boolean);

  return {
    id,
    symbol: analysis.symbol || 'Not visible',
    label: labelParts.join(' ') || 'Chart',
    trend: analysis.trend,
    score: analysis.score,
    rr: analysis.plan ? analysis.plan.rr : null,
    when: whenLabel,
    result: null,
  };
}

export interface JournalMetrics {
  totalReads: number;
  markedCount: number;
  wins: number;
  losses: number;
  hitRatePct: number | null;
  totalR: number | null;
  curvePoints: number[];
  watchlist: TrendSnapWatchRow[];
}

export function computeJournalMetrics(entries: TrendSnapJournalEntry[]): JournalMetrics {
  const marked = entries.filter((e) => e.result === 'Right' || e.result === 'Wrong');
  const wins = marked.filter((e) => e.result === 'Right').length;
  const losses = marked.filter((e) => e.result === 'Wrong').length;

  const rValues = marked
    .filter((e): e is TrendSnapJournalEntry & { rr: number } => typeof e.rr === 'number' && e.rr > 0)
    .slice()
    .reverse()
    .map((e) => (e.result === 'Right' ? e.rr : -1));

  const curvePoints: number[] = [];
  if (rValues.length >= 2) {
    let sum = 0;
    curvePoints.push(0);
    for (const r of rValues) {
      sum += r;
      curvePoints.push(sum);
    }
  }

  const totalR = rValues.length > 0 ? rValues.reduce((acc, v) => acc + v, 0) : null;

  const seenSymbols = new Set<string>();
  const watchlist: TrendSnapWatchRow[] = [];
  for (const entry of entries) {
    const sym = entry.symbol?.trim();
    if (!sym || sym === 'Not visible' || seenSymbols.has(sym.toUpperCase())) continue;
    seenSymbols.add(sym.toUpperCase());
    watchlist.push({
      symbol: sym,
      trend: entry.trend,
      score: entry.score,
      when: entry.when,
    });
  }

  return {
    totalReads: entries.length,
    markedCount: marked.length,
    wins,
    losses,
    hitRatePct: marked.length > 0 ? Math.round((wins / marked.length) * 100) : null,
    totalR,
    curvePoints,
    watchlist,
  };
}
