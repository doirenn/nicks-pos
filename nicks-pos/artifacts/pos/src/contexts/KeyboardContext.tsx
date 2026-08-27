import React, { createContext, useContext, useState, useCallback } from 'react';
import { OnScreenKeyboard } from '@/components/OnScreenKeyboard';

export interface KeyboardConfig {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  mode?: 'full' | 'numeric';
  label?: string;
  placeholder?: string;
  mask?: boolean;
}

interface KeyboardCtx {
  open: (config: KeyboardConfig) => void;
  close: () => void;
  isOpen: boolean;
}

const Ctx = createContext<KeyboardCtx>({
  open: () => {},
  close: () => {},
  isOpen: false,
});

export function useKeyboard() {
  return useContext(Ctx);
}

export function KeyboardProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<KeyboardConfig | null>(null);

  const open = useCallback((cfg: KeyboardConfig) => setConfig(cfg), []);
  const close = useCallback(() => setConfig(null), []);

  const handleChange = (v: string) => {
    if (!config) return;
    config.onChange(v);
    setConfig(c => c ? { ...c, value: v } : null);
  };

  const handleSubmit = () => {
    config?.onSubmit?.();
    close();
  };

  return (
    <Ctx.Provider value={{ open, close, isOpen: !!config }}>
      {children}
      {config && (
        <OnScreenKeyboard
          value={config.value}
          onChange={handleChange}
          onSubmit={handleSubmit}
          onClose={close}
          mode={config.mode}
          label={config.label}
          placeholder={config.placeholder}
          mask={config.mask}
        />
      )}
    </Ctx.Provider>
  );
}
