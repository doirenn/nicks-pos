import React, { useState } from 'react';
import { useKeyboard, KeyboardConfig } from '@/contexts/KeyboardContext';

export interface TouchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  /** Override keyboard mode. Defaults to 'numeric' for type=number|tel|password, 'full' otherwise. */
  keyboardMode?: 'full' | 'numeric';
  /** Label shown in the keyboard's display bar. Falls back to placeholder. */
  label?: string;
  /** Called when the user presses Enter on the keyboard. */
  onEnterSubmit?: () => void;
}

export function TouchInput({
  value,
  defaultValue,
  onChange,
  type,
  name,
  keyboardMode,
  label,
  onEnterSubmit,
  className = '',
  placeholder,
  ...rest
}: TouchInputProps) {
  const { open } = useKeyboard();

  // Support uncontrolled usage
  const [localValue, setLocalValue] = useState(String(defaultValue ?? ''));
  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value ?? '') : localValue;

  const mode: KeyboardConfig['mode'] =
    keyboardMode ?? (type === 'number' || type === 'tel' || type === 'password' ? 'numeric' : 'full');
  const isMasked = type === 'password';

  const handleOpen = () => {
    open({
      value: currentValue,
      onChange: (v) => {
        const sanitized =
          type === 'number'   ? v.replace(/[^\d.-]/g, '') :
          type === 'tel'      ? v.replace(/[^\d+\-(). ]/g, '') :
          type === 'password' ? v.replace(/\D/g, '') :
          v;
        if (!isControlled) setLocalValue(sanitized);
        onChange?.({
          target: { value: sanitized, name: name ?? '' },
          currentTarget: { value: sanitized, name: name ?? '' },
        } as React.ChangeEvent<HTMLInputElement>);
      },
      onSubmit: onEnterSubmit,
      mode,
      label: label ?? placeholder,
      mask: isMasked,
    });
  };

  return (
    <input
      {...rest}
      type={type}
      name={name}
      value={currentValue}
      readOnly
      tabIndex={0}
      placeholder={placeholder}
      onClick={handleOpen}
      onFocus={handleOpen}
      className={`cursor-pointer ${className}`}
    />
  );
}
