export type AnalysisSide = 'Buy' | 'Sell' | 'Wait';

export type AnalysisStatus = 'Analysis ready' | 'Trade active' | 'Closed';

export type AssetCategory = 'Forex' | 'Crypto' | 'Metals';

export interface TradingAnalysis {
  id: string;
  pair: string;
  side: AnalysisSide;
  status: AnalysisStatus;
  entry: string;
  stop: string;
  target: string;
  result: string;
  notes: string;
  chartImage: string;
  isPublished: boolean;
  authorId: string;
  createdAtIso: string;
  updatedAtIso: string;
  isSample?: boolean;
}

export interface CourseStep {
  title: string;
  paragraphs: string[];
  example: string;
}

export interface CourseModule {
  title: string;
  subtitle: string;
  steps: CourseStep[];
}

export interface MarketSessionWindow {
  name: string;
  startHourUtc: number;
  endHourUtc: number;
  isOpen: boolean;
}

export type InstrumentKey = string;

export type TrendSnapTrend = 'Uptrend' | 'Downtrend' | 'Sideways' | 'Unclear';
export type TrendSnapStrength = 'Weak' | 'Moderate' | 'Strong';
export type TrendSnapConfidence = 'Low' | 'Medium' | 'High';
export type TrendSnapBias = 'Bullish' | 'Bearish' | 'Wait';

export interface TrendSnapTimeframe {
  timeframe: string;
  trend: TrendSnapTrend;
  note: string;
}

export interface TrendSnapPlan {
  side: 'Long' | 'Short';
  entry: number;
  stop: number;
  target: number;
  rr: number;
  trigger: string;
}

export interface TrendSnapAnalysis {
  isChart: boolean;
  trend: TrendSnapTrend;
  score: number | null;
  strength: TrendSnapStrength;
  confidence: TrendSnapConfidence;
  bias: TrendSnapBias;
  symbol: string;
  structure: string;
  pattern: string;
  summary: string;
  timeframes: TrendSnapTimeframe[];
  alignment: string;
  evidence: string[];
  against: string[];
  support: string[];
  resistance: string[];
  plan: TrendSnapPlan | null;
  invalidation: string;
}

export interface TrendSnapJournalEntry {
  id: string;
  symbol: string;
  label: string;
  trend: TrendSnapTrend;
  score: number | null;
  rr: number | null;
  when: string;
  result: 'Right' | 'Wrong' | null;
}

export interface TrendSnapWatchRow {
  symbol: string;
  trend: TrendSnapTrend;
  score: number | null;
  when: string;
}

