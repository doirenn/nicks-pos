import React, { useState } from 'react';

export interface OnScreenKeyboardProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  mode?: 'full' | 'numeric';
  label?: string;
  placeholder?: string;
  mask?: boolean;
}

const QWERTY_ROWS = [
  ['q','w','e','r','t','y','u','i','o','p'],
  ['a','s','d','f','g','h','j','k','l'],
  ['z','x','c','v','b','n','m'],
];
const SYMBOLS = ['!','@','#','$','%','&','*','(',')','-','_','=','+',',','.','?','/'];

export function OnScreenKeyboard({
  value, onChange, onSubmit, onClose,
  mode = 'full', label, placeholder, mask = false,
}: OnScreenKeyboardProps) {
  const [caps, setCaps] = useState(false);
  const [shift, setShift] = useState(false);
  const [showSymbols, setShowSymbols] = useState(false);

  const active = caps || shift;

  const press = (key: string) => {
    onChange(value + (active ? key.toUpperCase() : key));
    if (shift) setShift(false);
  };

  const backspace = () => onChange(value.slice(0, -1));
  const clear = () => onChange('');

  const displayValue = mask ? '●'.repeat(value.length) : (value || '');

  const keyBase = `rounded-xl font-semibold transition-all select-none flex items-center justify-center active:scale-95 cursor-pointer`;
  const keyDefault = `${keyBase} bg-white text-gray-800 border border-gray-300 shadow-sm hover:bg-gray-50`;
  const keyAction  = `${keyBase} bg-gray-700 text-white border border-gray-600 hover:bg-gray-600`;
  const keySpecial = `${keyBase} bg-bff-accent text-white hover:bg-bff-accent/90`;

  /* ── Shared display bar ────────────────────────────────────── */
  const DisplayBar = () => (
    <div className="flex items-center gap-2 mb-2 w-full max-w-[1000px] mx-auto">
      {label && (
        <span className="shrink-0 text-[10px] md:text-xs font-bold text-bff-accent uppercase tracking-widest bg-bff-accent/10 px-2 py-1 rounded-lg">
          {label}
        </span>
      )}
      <button onClick={clear} className="shrink-0 px-2 md:px-3 py-1.5 md:py-2 rounded-xl bg-red-600 text-white text-[10px] md:text-xs font-bold hover:bg-red-700">
        Clear
      </button>
      <div className="flex-1 bg-white rounded-xl px-3 md:px-4 py-1.5 md:py-2 font-mono text-sm md:text-base text-gray-900 min-h-[2.5rem] border-2 border-bff-accent truncate flex items-center">
        {displayValue || <span className="text-gray-400 text-xs md:text-sm">{placeholder || 'Type…'}</span>}
      </div>
      <button onClick={backspace} className="shrink-0 px-3 md:px-4 py-1.5 md:py-2 rounded-xl bg-gray-600 text-white text-xs md:text-sm font-bold hover:bg-gray-500">
        ←
      </button>
      <button onClick={onClose} className="shrink-0 px-3 md:px-4 py-1.5 md:py-2 rounded-xl bg-red-700 text-white text-xs md:text-sm font-bold hover:bg-red-800">
        ✕
      </button>
    </div>
  );

  /* ── NUMERIC-ONLY layout ───────────────────────────────────── */
  if (mode === 'numeric') {
    return (
      <div className="fixed inset-0 z-[200] flex flex-col justify-end">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-gray-900 border-t-2 border-bff-accent shadow-2xl px-2 md:px-4 pt-3 pb-[env(safe-area-inset-bottom,1rem)] md:pb-4">
          <DisplayBar />
          <div className="flex gap-2 md:gap-3 justify-center">
            {/* 3-column numpad */}
            <div className="flex flex-col gap-1.5 md:gap-2 w-full max-w-[280px]">
              {[['7','8','9'],['4','5','6'],['1','2','3'],['.',  '0', '⌫']].map((row, ri) => (
                <div key={ri} className="flex gap-1.5 md:gap-2">
                  {row.map(k => (
                    <button
                      key={k}
                      onClick={() => {
                        if (k === '⌫') backspace();
                        else onChange(value + k);
                      }}
                      className={`${k === '⌫' ? keyAction : keyDefault} flex-1 h-12 md:h-14 text-lg md:text-xl font-bold`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              ))}
              <button onClick={onSubmit} className={`${keySpecial} w-full h-12 md:h-12 text-base font-bold mt-0.5 md:mt-0`}>
                Enter ↵
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── FULL QWERTY layout ────────────────────────────────────── */
  return (
    <div className="fixed inset-0 z-[200] flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-gray-900 border-t-2 border-bff-accent shadow-2xl px-1.5 md:px-3 pt-3 pb-[env(safe-area-inset-bottom,1rem)] md:pb-4 flex flex-col gap-2">
        <DisplayBar />

        <div className="flex flex-col lg:flex-row gap-2 md:gap-3 items-center lg:items-end w-full max-w-[1000px] mx-auto">
          {/* QWERTY side */}
          <div className="flex-1 w-full flex flex-col gap-1.5">
            {!showSymbols ? (
              <>
                {QWERTY_ROWS.map((row, ri) => (
                  <div key={ri} className={`flex gap-1 md:gap-1.5 ${ri === 1 ? 'ml-2 md:ml-4' : ri === 2 ? 'ml-6 md:ml-10' : ''}`}>
                    {row.map(k => (
                      <button key={k} onClick={() => press(k)} className={`${keyDefault} h-10 md:h-12 flex-1 text-xs md:text-sm px-0`}>
                        {active ? k.toUpperCase() : k}
                      </button>
                    ))}
                  </div>
                ))}
              </>
            ) : (
              <div className="flex flex-wrap gap-1 md:gap-1.5 justify-center">
                {SYMBOLS.map(s => (
                  <button key={s} onClick={() => press(s)} className={`${keyDefault} w-8 h-10 md:w-10 md:h-12 text-xs md:text-sm`}>{s}</button>
                ))}
              </div>
            )}
            {/* Bottom row */}
            <div className="flex gap-1 md:gap-1.5 mt-0.5 w-full">
              <button onClick={() => { setCaps(!caps); setShift(false); }} className={`${caps ? keySpecial : keyAction} flex-[0.5] md:px-3 text-[10px] md:text-xs h-10 md:h-12`}>CAPS</button>
              <button onClick={() => { setShift(!shift); setCaps(false); }} className={`${shift ? keySpecial : keyAction} flex-[0.5] md:px-3 text-[10px] md:text-xs h-10 md:h-12`}>SHIFT</button>
              <button onClick={() => onChange(value + ' ')} className={`${keyDefault} flex-[2] h-10 md:h-12 text-xs md:text-sm`}>SPACE</button>
              <button onClick={() => setShowSymbols(!showSymbols)} className={`${keyAction} flex-[0.5] md:px-3 text-[10px] md:text-xs h-10 md:h-12`}>{showSymbols ? 'ABC' : 'SYM'}</button>
              <button onClick={onSubmit} className={`${keySpecial} flex-[1] md:px-5 h-10 md:h-12 font-bold text-xs md:text-sm hidden lg:block`}>Enter ↵</button>
            </div>
          </div>

          {/* Numpad side (hidden on portrait phones, shown on md screens or landscape) */}
          <div className="hidden sm:flex lg:flex flex-col gap-1 md:gap-1.5 w-full sm:w-[280px] lg:w-32 mt-2 lg:mt-0">
            {[['7','8','9'],['4','5','6'],['1','2','3'],['0','.','-']].map((row, ri) => (
              <div key={ri} className="flex gap-1 md:gap-1.5">
                {row.map(k => (
                  <button key={k} onClick={() => onChange(value + k)} className={`${keyDefault} flex-1 h-10 md:h-12 text-sm`}>{k}</button>
                ))}
              </div>
            ))}
          </div>

          {/* Compact submit button (shown below the keyboard until desktop layout) */}
          <div className="w-full flex lg:hidden mt-1">
             <button onClick={onSubmit} className={`${keySpecial} w-full h-12 font-bold text-sm`}>Enter ↵</button>
          </div>
        </div>
      </div>
    </div>
  );
}