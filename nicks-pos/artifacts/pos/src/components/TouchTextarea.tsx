import React, { useState } from 'react';
import { useKeyboard } from '@/contexts/KeyboardContext';

export interface TouchTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  onChange?: React.ChangeEventHandler<HTMLTextAreaElement>;
  label?: string;
  onEnterSubmit?: () => void;
}

export function TouchTextarea({
  value,
  defaultValue,
  onChange,
  name,
  label,
  onEnterSubmit,
  className = '',
  placeholder,
  rows,
  ...rest
}: TouchTextareaProps) {
  const { open } = useKeyboard();

  const [localValue, setLocalValue] = useState(String(defaultValue ?? ''));
  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value ?? '') : localValue;

  const handleOpen = () => {
    open({
      value: currentValue,
      onChange: (v) => {
        if (!isControlled) setLocalValue(v);
        onChange?.({
          target: { value: v, name: name ?? '' },
          currentTarget: { value: v, name: name ?? '' },
        } as React.ChangeEvent<HTMLTextAreaElement>);
      },
      onSubmit: onEnterSubmit,
      mode: 'full',
      label: label ?? placeholder,
    });
  };

  return (
    <textarea
      {...rest}
      name={name}
      value={currentValue}
      readOnly
      rows={rows}
      placeholder={placeholder}
      onClick={handleOpen}
      onFocus={handleOpen}
      className={`cursor-pointer ${className}`}
    />
  );
}
