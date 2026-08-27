import React from 'react';

type Props = {
  value: string;
  onChange: (val: string) => void;
  className?: string;
};

export function DateInput({ value, onChange, className = '' }: Props) {
  return (
    <input 
      type="date" 
      value={value} 
      onChange={(e) => onChange(e.target.value)} 
      className={`rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:ring-2 focus:ring-bff-accent shadow-sm font-mono text-sm ${className}`}
    />
  );
}
