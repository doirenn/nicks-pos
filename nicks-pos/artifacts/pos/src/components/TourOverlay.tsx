import React, { useEffect } from 'react';
import { useTour } from '@/contexts/TourContext';

export function TourOverlay() {
  const { isOpen, steps, currentIndex, closeTour, goNext, goPrev } = useTour();

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') closeTour(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, closeTour]);

  if (!isOpen || steps.length === 0) return null;

  const step = steps[currentIndex];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === steps.length - 1;
  const total = steps.length;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: 'rgba(10, 25, 52, 0.72)', backdropFilter: 'blur(3px)' }}
      onClick={e => { if (e.target === e.currentTarget) closeTour(); }}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-auto overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Progress bar */}
        <div className="h-1 bg-bff-border shrink-0">
          <div
            className="h-full bg-bff-accent transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
          />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 md:px-6 pt-4 md:pt-5 pb-0 shrink-0">
          <span className="text-[10px] md:text-xs font-bold text-bff-muted uppercase tracking-widest">
            Quick Tour · Step {currentIndex + 1} of {total}
          </span>
          <button
            onClick={closeTour}
            className="w-7 h-7 rounded-full bg-bff-surface-2 text-bff-muted hover:bg-bff-border hover:text-bff-text transition-colors flex items-center justify-center text-lg leading-none"
            aria-label="Close tour"
          >
            ✕
          </button>
        </div>

        {/* Step content */}
        <div className="px-4 md:px-6 py-6 md:py-8 flex flex-col items-center text-center gap-3 md:gap-4 overflow-y-auto">
          {/* Icon */}
          <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-br from-bff-accent/30 to-bff-nav/10 flex items-center justify-center text-4xl md:text-5xl shadow-sm shrink-0">
            {step.icon}
          </div>

          {/* Title */}
          <h2 className="text-lg md:text-xl font-bold text-bff-nav leading-snug">
            {step.title}
          </h2>

          {/* Description */}
          <p className="text-bff-text text-sm leading-relaxed max-w-sm">
            {step.description}
          </p>
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-2 pb-4 shrink-0">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`rounded-full transition-all duration-200 ${
                i === currentIndex
                  ? 'w-5 h-2 bg-bff-nav'
                  : 'w-2 h-2 bg-bff-border hover:bg-bff-muted cursor-pointer'
              }`}
            />
          ))}
        </div>

        {/* Footer actions */}
        <div className="border-t border-bff-border px-4 md:px-6 py-3 md:py-4 flex items-center justify-between gap-3 shrink-0">
          {/* Left: skip */}
          <button
            onClick={closeTour}
            className="text-xs md:text-sm text-bff-muted hover:text-bff-text transition-colors font-medium"
          >
            Skip tour
          </button>

          {/* Right: prev / next / done */}
          <div className="flex gap-2">
            {!isFirst && (
              <button
                onClick={goPrev}
                className="px-4 md:px-5 py-2 rounded-xl border border-bff-border text-bff-text font-semibold text-xs md:text-sm hover:bg-bff-surface-2 transition-colors"
              >
                ← Back
              </button>
            )}
            {!isLast ? (
              <button
                onClick={goNext}
                className="px-4 md:px-5 py-2 rounded-xl bg-bff-nav text-white font-semibold text-xs md:text-sm hover:opacity-90 transition-opacity"
              >
                Next →
              </button>
            ) : (
              <button
                onClick={closeTour}
                className="px-4 md:px-5 py-2 rounded-xl bg-bff-accent text-bff-nav font-bold text-xs md:text-sm hover:opacity-90 transition-opacity"
              >
                ✓ Got it!
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}