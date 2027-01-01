import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJournalEntry,
  clampScore,
  computeJournalMetrics,
  getTrendTone,
  normalizeSymbolForCalculator,
  normalizeTradePlan,
  parseFiniteNumber,
  sanitizeAnalysisResult,
} from './trendSnap';

test('parseFiniteNumber handles commas, whitespace, and rejects malformed text', () => {
  assert.equal(parseFiniteNumber('94,500.25'), 94500.25);
  assert.equal(parseFiniteNumber(' -12.5 '), -12.5);
  assert.equal(parseFiniteNumber(1.085), 1.085);
  assert.equal(parseFiniteNumber('1.08abc'), null);
  assert.equal(parseFiniteNumber(''), null);
});

test('clampScore bounds scores within -100 to 100', () => {
  assert.equal(clampScore(145), 100);
  assert.equal(clampScore(-180), -100);
  assert.equal(clampScore(42.6), 43);
  assert.equal(clampScore('bad'), null);
});

test('getTrendTone maps directional labels cleanly', () => {
  assert.equal(getTrendTone('Uptrend'), 'up');
  assert.equal(getTrendTone('Downtrend'), 'down');
  assert.equal(getTrendTone('Sideways'), 'flat');
  assert.equal(getTrendTone('Unclear'), 'flat');
});

test('normalizeTradePlan validates level ordering and computes reward-to-risk', () => {
  const longPlan = normalizeTradePlan({
    side: 'Long',
    entry: '1.0850',
    stop: '1.0830',
    target: '1.0890',
    trigger: 'Break above London high',
  });
  assert.ok(longPlan);
  assert.equal(longPlan.side, 'Long');
  assert.ok(Math.abs(longPlan.rr - 2) < 1e-6);

  const shortPlan = normalizeTradePlan({
    side: 'Short',
    entry: '2640',
    stop: '2650',
    target: '2615',
  });
  assert.ok(shortPlan);
  assert.ok(Math.abs(shortPlan.rr - 2.5) < 1e-6);

  // Invalid stop side returns null
  assert.equal(
    normalizeTradePlan({ side: 'Long', entry: 100, stop: 105, target: 110 }),
    null
  );
  assert.equal(
    normalizeTradePlan({ side: 'Short', entry: 100, stop: 95, target: 90 }),
    null
  );
});

test('sanitizeAnalysisResult handles non-chart payloads and sanitizes invalid enums', () => {
  const nonChart = sanitizeAnalysisResult({
    isChart: false,
    summary: 'This appears to be a photo of a desk.',
  });
  assert.equal(nonChart.isChart, false);
  assert.equal(nonChart.plan, null);
  assert.equal(nonChart.trend, 'Unclear');

  const chart = sanitizeAnalysisResult({
    isChart: true,
    trend: 'Mooning',
    score: 250,
    strength: 'Extreme',
    confidence: 'High',
    bias: 'Bullish',
    symbol: 'EURUSD',
    summary: 'Higher highs forming on H4.',
    timeframes: [{ timeframe: '4H', trend: 'Uptrend', note: 'Clean structure' }],
    evidence: ['Higher highs', '  ', 'RSI above 50'],
    against: ['Approaching resistance'],
    support: ['1.0820'],
    resistance: ['1.0910'],
    plan: { side: 'Long', entry: 1.085, stop: 1.082, target: 1.091 },
    invalidation: 'Close below 1.0820',
  });
  assert.equal(chart.isChart, true);
  assert.equal(chart.trend, 'Unclear'); // invalid enum normalized
  assert.equal(chart.strength, 'Weak'); // invalid enum normalized
  assert.equal(chart.score, 100); // clamped
  assert.deepEqual(chart.evidence, ['Higher highs', 'RSI above 50']);
  assert.ok(chart.plan);
  assert.ok(Math.abs(chart.plan.rr - 2) < 1e-6);
});

test('normalizeSymbolForCalculator converts common raw chart tickers', () => {
  assert.equal(normalizeSymbolForCalculator('EURUSD'), 'EUR/USD');
  assert.equal(normalizeSymbolForCalculator('BTCUSDT'), 'BTC/USD');
  assert.equal(normalizeSymbolForCalculator('XAU/USD'), 'XAU/USD');
  assert.equal(normalizeSymbolForCalculator('Not visible'), 'EUR/USD');
});

test('computeJournalMetrics tracks hit rate, cumulative R curve, and unique watchlist', () => {
  const analysis = sanitizeAnalysisResult({
    isChart: true,
    trend: 'Uptrend',
    score: 65,
    symbol: 'EUR/USD',
    timeframes: [{ timeframe: '4H', trend: 'Uptrend', note: 'HH/HL' }],
    plan: { side: 'Long', entry: 1.085, stop: 1.083, target: 1.089 },
  });

  const e1 = { ...buildJournalEntry(analysis, 'Dec 30, 10:00', '1'), result: 'Right' as const };
  const e2 = {
    ...buildJournalEntry({ ...analysis, symbol: 'BTC/USD', score: -40, trend: 'Downtrend' }, 'Dec 29, 09:00', '2'),
    rr: 1.5,
    result: 'Wrong' as const,
  };
  const e3 = {
    ...buildJournalEntry({ ...analysis, symbol: 'EUR/USD', score: 20, trend: 'Sideways' }, 'Dec 28, 08:00', '3'),
    result: null,
  };

  const metrics = computeJournalMetrics([e1, e2, e3]);
  assert.equal(metrics.totalReads, 3);
  assert.equal(metrics.markedCount, 2);
  assert.equal(metrics.wins, 1);
  assert.equal(metrics.losses, 1);
  assert.equal(metrics.hitRatePct, 50);
  // Oldest marked first: e2 (-1R) then e1 (+2R) => cumulative [0, -1, 1]
  assert.deepEqual(metrics.curvePoints, [0, -1, 1]);
  assert.equal(metrics.totalR, 1);
  // Watchlist deduplicates EUR/USD keeping newest (e1)
  assert.equal(metrics.watchlist.length, 2);
  assert.equal(metrics.watchlist[0].symbol, 'EUR/USD');
  assert.equal(metrics.watchlist[0].score, 65);
  assert.equal(metrics.watchlist[1].symbol, 'BTC/USD');
});
