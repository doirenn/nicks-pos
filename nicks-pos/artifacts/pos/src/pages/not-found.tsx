import React from 'react';
import { useLocation } from 'wouter';

export default function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-bff-surface-2 w-full h-full p-4 md:p-8">
      <div className="max-w-lg w-full card border border-bff-border bg-white p-6 md:p-8 text-center shadow-sm">
        <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-bff-surface-2 border border-bff-border flex items-center justify-center text-4xl md:text-5xl mx-auto mb-4 md:mb-5">🧭</div>
        <p className="text-[10px] md:text-xs font-black uppercase tracking-widest text-bff-muted mb-2">Navigation error</p>
        <h1 className="text-2xl md:text-3xl font-bold mb-2 md:mb-3 text-bff-nav">Screen not found</h1>
        <p className="mb-6 text-sm md:text-base text-bff-muted font-medium leading-relaxed">
          That screen is not part of this POS installation, or the link may be outdated. Use one of the shortcuts below to continue.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3">
          <button onClick={() => setLocation('/home')} className="btn-primary py-2.5">🏠 Home</button>
          <button onClick={() => setLocation('/ticket-search')} className="btn-secondary py-2.5">🔎 Ticket Search</button>
          <button onClick={() => setLocation('/pos')} className="btn-secondary py-2.5">👥 Customers</button>
          <button onClick={() => setLocation('/management')} className="btn-secondary py-2.5">⚙️ Management</button>
        </div>
      </div>
    </div>
  );
}