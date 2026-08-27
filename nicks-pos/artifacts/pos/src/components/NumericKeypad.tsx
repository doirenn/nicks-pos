import React from 'react';

export function NumericKeypad({ value, onChange, onEnter }: { value: string, onChange: (val: string) => void, onEnter?: () => void }) {
  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'C', '0', 'Enter'];

  const handlePress = (key: string) => {
    if (key === 'C') {
      onChange('');
    } else if (key === 'Enter') {
      onEnter?.();
    } else {
      onChange(value + key);
    }
  };

  return (
    <div className="grid grid-cols-3 gap-2.5 w-full">
      {keys.map(key => (
        <button
          key={key}
          onClick={() => handlePress(key)}
          className={`h-16 rounded-xl font-bold text-xl transition-all shadow-sm active:scale-95 active:shadow-none border border-bff-border
            ${key === 'Enter' 
              ? 'bg-bff-accent text-bff-nav hover:bg-bff-accent-dark' 
              : key === 'C' 
                ? 'bg-white text-bff-danger hover:bg-bff-danger/10' 
                : 'bg-white text-bff-text hover:bg-bff-surface-2 hover:border-bff-nav'
            }`}
        >
          {key === 'Enter' ? '↵' : key}
        </button>
      ))}
    </div>
  );
}
