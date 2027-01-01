import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { HeroAndSessions } from './components/HeroAndSessions';
import { LiveAnalysisSection } from './components/LiveAnalysisSection';
import { RiskCalculator } from './components/RiskCalculator';
import { CourseSection } from './components/CourseSection';
import { JoinAndFooter } from './components/JoinAndFooter';
import { TradingAnalysis } from './types/trading';

export default function App() {
  const [calcPrefill, setCalcPrefill] = useState<{
    pair: string;
    entry: string;
    stop: string;
    target: string;
    nonce: number;
  } | null>(null);

  const prefillCalculator = (payload: {
    pair: string;
    entry: string;
    stop: string;
    target: string;
  }) => {
    setCalcPrefill({
      ...payload,
      nonce: Date.now(),
    });
    document.getElementById('calc')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLoadIntoCalculator = (analysis: TradingAnalysis) => {
    prefillCalculator({
      pair: analysis.pair,
      entry: analysis.entry,
      stop: analysis.stop,
      target: analysis.target,
    });
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#091c27] text-[#eaf0ef]">
        <Navbar />
        <main className="flex-1">
          <HeroAndSessions />
          <LiveAnalysisSection onLoadIntoCalculator={handleLoadIntoCalculator} />
          <RiskCalculator prefillSignal={calcPrefill} />
          <CourseSection />
          <JoinAndFooter />
        </main>
      </div>
    </ErrorBoundary>
  );
}
