import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useStore } from '@/store';
import { useGetDashboard } from '@workspace/api-client-react';

export default function Home() {
  const [, setLocation] = useLocation();
  const { currentUser } = useStore();
  const [time, setTime] = useState(new Date());

  const { data: dashboard, isLoading } = useGetDashboard();

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateStr = time.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr = time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  return (
    <div className="p-4 md:p-8 h-full flex flex-col overflow-y-auto">
      <div className="flex flex-col md:flex-row md:justify-between items-start mb-6 md:mb-8 gap-4 shrink-0">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-bff-text">Good day, {currentUser?.name || 'Staff'}</h1>
          <p className="text-bff-muted text-sm md:text-base font-medium mt-1">What would you like to do?</p>
        </div>
        <div className="text-left md:text-right">
          <div className="text-bff-text font-bold text-sm md:text-base">{dateStr}</div>
          <div className="text-2xl md:text-3xl font-bold text-bff-accent-dark">{timeStr}</div>
        </div>
      </div>
      
      {/* Quick stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8 shrink-0">
        <div className="card p-4 md:p-6 border border-bff-border flex flex-col justify-center">
          <p className="text-bff-muted text-xs md:text-sm font-semibold mb-1">Open Tickets</p>
          <p className="text-xl md:text-3xl font-bold text-bff-text">
            {isLoading ? <span className="text-bff-muted/50 text-base md:text-xl">Loading...</span> : (dashboard?.openTickets ?? '—')}
          </p>
        </div>
        <div className="card p-4 md:p-6 border border-bff-border flex flex-col justify-center">
          <p className="text-bff-muted text-xs md:text-sm font-semibold mb-1">Today's Revenue</p>
          <p className="text-xl md:text-3xl font-bold text-bff-success">
            {isLoading ? <span className="text-bff-muted/50 text-base md:text-xl">Loading...</span> : `$${(dashboard?.todayRevenue || 0).toFixed(2)}`}
          </p>
        </div>
        <div className="card p-4 md:p-6 border border-bff-border flex flex-col justify-center">
          <p className="text-bff-muted text-xs md:text-sm font-semibold mb-1">Ready for Pickup</p>
          <p className="text-xl md:text-3xl font-bold text-bff-text">
            {isLoading ? <span className="text-bff-muted/50 text-base md:text-xl">Loading...</span> : (dashboard?.readyTickets ?? '—')}
          </p>
        </div>
        <div className="card p-4 md:p-6 border border-bff-border flex flex-col justify-center">
          <p className="text-bff-muted text-xs md:text-sm font-semibold mb-1">Scheduled Today</p>
          <p className="text-xl md:text-3xl font-bold text-bff-text">
            {isLoading ? <span className="text-bff-muted/50 text-base md:text-xl">Loading...</span> : (dashboard?.todayTickets ?? '—')}
          </p>
        </div>
      </div>
      
      {/* Feature grid */}
      <h2 className="section-header mb-3 md:mb-4 shrink-0">Quick Actions</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 pb-4 md:pb-0">
        <MenuTile icon="🛍️" label="DROP & PICKUP" onClick={() => setLocation('/pos')} />
        <MenuTile icon="➕" label="NEW TICKET" onClick={() => setLocation('/pos')} />
        <MenuTile icon="🔍" label="SEARCH" onClick={() => setLocation('/ticket-search')} />
        <MenuTile icon="🏷️" label="SALES ITEMS" onClick={() => setLocation('/sales-item')} />
        
        <MenuTile icon="📦" label="RACKING" onClick={() => setLocation('/racking')} />
        <MenuTile icon="📅" label="SCHEDULE" onClick={() => setLocation('/schedule')} />
        <MenuTile icon="💬" label="MESSAGES" onClick={() => setLocation('/message')} />
        <MenuTile icon="⚙️" label="MANAGEMENT" onClick={() => setLocation('/management')} />
      </div>
    </div>
  );
}

function MenuTile({ icon, label, onClick }: { icon: string, label: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className="card p-4 md:p-6 flex flex-col items-center justify-center gap-2 md:gap-4 hover:shadow-md transition-shadow active:scale-95 border border-bff-border hover:border-bff-accent bg-white group min-h-[120px] md:min-h-[160px]"
    >
      <span className="text-4xl md:text-5xl group-hover:scale-110 transition-transform">{icon}</span>
      <span className="font-bold text-xs md:text-sm text-bff-text text-center leading-tight">{label}</span>
    </button>
  );
}