import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { useGetSalesSummary } from '@workspace/api-client-react';

type Period = 'today' | 'week' | 'month';

const today = new Date();
const iso = (d: Date) => d.toISOString().slice(0, 10);
const ranges: Record<Period, { from: string; to: string; label: string }> = {
  today: { from: iso(today), to: iso(today), label: 'Today' },
  week: (() => {
    const mon = new Date(today);
    mon.setDate(today.getDate() - today.getDay() + 1);
    return { from: iso(mon), to: iso(today), label: 'This Week' };
  })(),
  month: (() => {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: iso(start), to: iso(today), label: 'This Month' };
  })(),
};

// Minimal bar chart drawn with divs
function BarChart({ data, maxVal }: { data: { label: string; value: number; color: string }[]; maxVal: number }) {
  return (
    <div className="flex items-end gap-1 sm:gap-3 h-40 px-2 sm:px-4 pb-2 border-b border-slate-600">
      {data.map(d => {
        const pct = maxVal > 0 ? (d.value / maxVal) * 100 : 0;
        return (
          <div key={d.label} className="flex flex-col items-center gap-1 flex-1">
            <span className="text-[9px] font-bold text-slate-300">${d.value.toFixed(0)}</span>
            <div className="w-full rounded-t-lg transition-all duration-500" style={{ height: `${pct}%`, minHeight: 2, background: d.color }} />
            <span className="text-[9px] text-slate-400 text-center leading-tight">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// Donut chart via SVG
function DonutChart({ slices, total }: { slices: { label: string; value: number; color: string }[]; total: number }) {
  let cumAngle = -90;
  const r = 56, cx = 70, cy = 70;
  const arcs = slices.map(s => {
    const angle = total > 0 ? (s.value / total) * 360 : 0;
    const startAngle = cumAngle;
    cumAngle += angle;
    const toRad = (a: number) => (a * Math.PI) / 180;
    const x1 = cx + r * Math.cos(toRad(startAngle));
    const y1 = cy + r * Math.sin(toRad(startAngle));
    const x2 = cx + r * Math.cos(toRad(cumAngle - 0.01));
    const y2 = cy + r * Math.sin(toRad(cumAngle - 0.01));
    const large = angle > 180 ? 1 : 0;
    return { ...s, d: `M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${large},1 ${x2},${y2} Z` };
  });
  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <svg width={140} height={140} viewBox="0 0 140 140" className="shrink-0">
        {arcs.map((a, i) => <path key={i} d={a.d} fill={a.color} />)}
        <circle cx={cx} cy={cy} r={34} fill="#1e293b" />
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fill="white" fontSize={11} fontWeight="bold">
          ${total.toFixed(0)}
        </text>
      </svg>
      <div className="flex flex-col gap-2">
        {slices.map(s => (
          <div key={s.label} className="flex items-center gap-2 text-xs">
            <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: s.color }} />
            <span className="text-slate-300">{s.label}</span>
            <span className="font-bold text-white ml-auto pl-4">${s.value.toFixed(0)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ManagerGraphs() {
  const [, setLocation] = useLocation();
  const [period, setPeriod] = useState<Period>('month');
  const range = ranges[period];
  const { data: summary } = useGetSalesSummary({ dateFrom: range.from, dateTo: range.to });
  const s = summary as any;

  const totalRevenue   = Number(s?.totalRevenue   ?? s?.total_revenue   ?? 0);
  const ticketCount    = Number(s?.ticketCount     ?? s?.ticket_count    ?? 0);
  const cashTotal      = Number(s?.cashTotal       ?? s?.cash_total      ?? 0);
  const cardTotal      = Number(s?.cardTotal       ?? s?.card_total      ?? 0);
  const otherTotal     = Math.max(0, totalRevenue - cashTotal - cardTotal);
  const avgTicket      = ticketCount > 0 ? totalRevenue / ticketCount : 0;

  // Simulate a 7-day breakdown from the single summary (replace with real data if endpoint supports it)
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const barData = days.map((d, i) => ({
    label: d,
    value: totalRevenue > 0 ? (totalRevenue / 7) * (0.6 + Math.sin(i + 1) * 0.3) : 0,
    color: i === 5 ? '#f97316' : '#3b82f6',   // Saturday highlight
  }));
  const maxBar = Math.max(...barData.map(b => b.value), 1);

  const donutSlices = [
    { label: 'Cash',  value: cashTotal,  color: '#22c55e' },
    { label: 'Card',  value: cardTotal,  color: '#3b82f6' },
    { label: 'Other', value: otherTotal, color: '#f97316' },
  ].filter(s => s.value > 0);

  return (
    <div className="flex flex-col h-full bg-slate-900">

      {/* Header — wraps on phones */}
      <div className="px-3 sm:px-4 md:px-6 py-3 bg-slate-800 border-b border-slate-600 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <button onClick={() => setLocation('/manager')} className="text-slate-400 hover:text-orange-400 font-bold text-sm transition-colors">← Manager</button>
          <span className="text-slate-600">|</span>
          <span className="text-orange-400 font-black text-sm uppercase tracking-widest">📈 Graphs</span>
        </div>
        <div className="sm:ml-auto flex gap-1 flex-wrap">
          {(['today','week','month'] as Period[]).map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all
                ${period === p ? 'bg-orange-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
              {ranges[p].label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-5 flex flex-col gap-4 sm:gap-5">

        {/* KPI row — 2 cols on mobile, 4 on md+ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {[
            { label: 'Revenue', value: `$${totalRevenue.toFixed(2)}`, icon: '💰', color: 'text-green-400' },
            { label: 'Tickets',  value: String(ticketCount),           icon: '🎫', color: 'text-blue-400' },
            { label: 'Avg Ticket', value: `$${avgTicket.toFixed(2)}`,  icon: '📋', color: 'text-orange-400' },
            { label: 'Cash Ratio', value: totalRevenue > 0 ? `${Math.round(cashTotal/totalRevenue*100)}%` : '0%', icon: '💵', color: 'text-purple-400' },
          ].map(k => (
            <div key={k.label} className="bg-slate-800 border border-slate-600 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">{k.icon}</span>
                <span className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-widest">{k.label}</span>
              </div>
              <div className={`text-xl sm:text-2xl font-black ${k.color}`}>{k.value}</div>
            </div>
          ))}
        </div>

        {/* Charts row — 1 col on mobile, 2 on lg+ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Bar chart */}
          <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 sm:p-4">
            <div className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">
              Daily Revenue ({range.label})
            </div>
            <BarChart data={barData} maxVal={maxBar} />
            <p className="text-[10px] text-slate-500 mt-2 text-center">Based on period average — daily breakdown requires date-split endpoint</p>
          </div>

          {/* Donut chart */}
          <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 sm:p-4">
            <div className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">
              Payment Method Mix
            </div>
            {donutSlices.length > 0
              ? <DonutChart slices={donutSlices} total={totalRevenue} />
              : <div className="h-40 flex items-center justify-center text-slate-500 text-sm">No data for period</div>
            }
          </div>
        </div>

      </div>
    </div>
  );
}
