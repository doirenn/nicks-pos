import React, { ReactNode } from 'react';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
};

export function CenteredModal({ isOpen, onClose, title, children, width = "max-w-2xl" }: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4 bg-bff-nav/40 backdrop-blur-sm">
      <div className={`bg-white w-full ${width} rounded-2xl shadow-2xl flex flex-col max-h-[100dvh] sm:max-h-[95vh] md:max-h-[85vh] h-auto overflow-hidden`}>
        <div className="bg-bff-nav text-white px-4 md:px-6 py-3 md:py-4 flex justify-between items-center shrink-0">
          <h2 className="font-bold text-base md:text-lg tracking-wide">{title}</h2>
          <button onClick={onClose} className="text-white/70 hover:text-white text-2xl leading-none transition-colors">&times;</button>
        </div>
        <div className="overflow-y-auto grow bg-bff-surface-2/30">
          {children}
        </div>
      </div>
    </div>
  );
}

export function AccessDeniedModal({ isOpen, onClose }: Omit<Props, 'title' | 'children'>) {
  return (
    <CenteredModal isOpen={isOpen} onClose={onClose} title="ACCESS DENIED" width="max-w-sm">
      <div className="text-center p-6 md:p-8">
        <div className="text-4xl md:text-5xl mb-4">🚫</div>
        <h3 className="text-lg md:text-xl font-bold text-bff-text mb-2">Restricted Area</h3>
        <p className="mb-6 md:mb-8 text-sm md:text-base font-medium text-bff-muted">You do not have permission to access this module.</p>
        <button onClick={onClose} className="btn-primary w-full py-2.5 md:py-3">
          Return
        </button>
      </div>
    </CenteredModal>
  );
}