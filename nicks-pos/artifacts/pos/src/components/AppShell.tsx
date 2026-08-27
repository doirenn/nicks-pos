import React, { useEffect } from 'react';
import { useLocation } from 'wouter';
import { useStore, sweepStaleDrafts, clearOrderDraft } from '@/store';
import { useTour } from '@/contexts/TourContext';
// RESTRICTED_TILES lives in @/lib/constants — keeping non-component exports
// out of this file is required for Vite Fast Refresh to work correctly.

// Routes that require the Manager role
const MANAGER_ONLY_ROUTES = ['/management', '/manager-search'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { currentUser, setCurrentUser, sessionReady } = useStore();
  const { startTour } = useTour();

  const isLogin = location === '/login' || location === '/';

  // On first mount, fetch the active staff roster then remove stale/orphaned
  // draft entries — including drafts from accounts that no longer exist.
  useEffect(() => {
    fetch('/api/users', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: unknown) => {
        let activeIds: Set<number> | undefined;
        if (Array.isArray(data)) {
          activeIds = new Set(
            (data as Array<{ id: number }>)
              .map((u) => u.id)
              .filter((id) => typeof id === 'number')
          );
        }
        sweepStaleDrafts(activeIds);
      })
      .catch(() => {
        // If the fetch fails, still sweep by age so the call is never a no-op.
        sweepStaleDrafts();
      });
  }, []);

  // Redirect unauthenticated users to login — but only after the initial
  // session probe completes to avoid a flash redirect on page refresh.
  useEffect(() => {
    if (!sessionReady) return;
    if (!isLogin && !currentUser) {
      setLocation('/login');
    }
  }, [sessionReady, isLogin, currentUser, setLocation]);

  // Redirect employees away from manager-only routes
  useEffect(() => {
    if (currentUser && currentUser.role !== 'Manager') {
      const blocked = MANAGER_ONLY_ROUTES.some((r) => location.startsWith(r));
      if (blocked) setLocation('/home');
    }
  }, [location, currentUser, setLocation]);

  const handleLogout = async () => {
    if (currentUser) {
      clearOrderDraft(currentUser.id);
    }
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      // Server logout failed — surface a notice, but still sign the user out locally.
      // Storing the message in sessionStorage so login page can display it.
      try {
        sessionStorage.setItem(
          'bff-logout-warn',
          'The server could not end your session. You have been signed out locally, but the session cookie may remain active until it expires. Close this browser tab to minimise risk.'
        );
      } catch { /* sessionStorage unavailable */ }
    }
    // Always clear local session so the user is never trapped
    setCurrentUser(null);
    setLocation('/login');
  };

  if (isLogin) {
    return <>{children}</>;
  }

  const navTabs = [
    { label: 'HOME', path: '/home', icon: '🏠' },
    { label: 'CUSTOMERS', path: '/pos', icon: '👥' },
    { label: 'TICKETS', path: '/ticket-search', icon: '🔎' },
    { label: 'SCHEDULE', path: '/schedule', icon: '📅' },
    { label: 'MANAGEMENT', path: '/management', icon: '⚙️' },
  ];

  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center md:p-4 print:p-0 print:block print:min-h-0 print:bg-white"
      style={{ background: 'linear-gradient(135deg, #C5E84B 0%, #7B8FA1 100%)' }}
    >
      <div className="app-shell w-full md:max-w-[1440px] h-[100dvh] md:h-[840px] md:max-h-[98vh] bg-bff-nav md:rounded-2xl shadow-2xl flex flex-col overflow-hidden print:max-w-none print:h-auto print:max-h-none print:rounded-none print:shadow-none print:overflow-visible border-none">

        {/* TOP NAV BAR */}
        <div className="print:hidden flex items-center gap-2 md:gap-3 px-4 md:px-6 py-2 md:py-3 shrink-0 border-b border-white/10">
          {/* Logo */}
          <div
            className="flex items-center gap-2 md:mr-6 cursor-pointer shrink-0"
            onClick={() => setLocation('/home')}
          >
            <span className="text-xl md:text-2xl">👟</span>
            <span className="text-white font-bold text-base md:text-lg leading-tight hidden sm:block">
              Best Foot<br />Forward
            </span>
            <span className="text-white font-bold text-lg leading-tight sm:hidden">
              BFF
            </span>
          </div>

          {/* Nav tabs (Desktop) */}
          <div className="hidden lg:flex items-center gap-2">
            {navTabs.map((tab) => {
              if (
                MANAGER_ONLY_ROUTES.some((r) => tab.path.startsWith(r)) &&
                currentUser?.role !== 'Manager'
              ) {
                return null;
              }
              const isActive = location.startsWith(tab.path);
              return (
                <button
                  key={tab.label}
                  onClick={() => setLocation(tab.path)}
                  className={`px-4 py-1.5 text-sm font-medium rounded-full transition-colors ${
                    isActive
                      ? 'bg-bff-accent text-bff-nav font-semibold'
                      : 'text-white/60 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1" />

          {/* Quick Tour button */}
          <button
            onClick={() => startTour(location)}
            title="Quick Tour — learn how this page works"
            className="flex items-center gap-1.5 px-2 md:px-3 py-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors text-sm font-medium shrink-0"
          >
            <span className="w-5 h-5 rounded-full border border-white/40 flex items-center justify-center text-xs font-bold leading-none">?</span>
            <span className="hidden sm:inline">Tour</span>
          </button>

          {/* User info + logout */}
          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            <span className="hidden sm:block text-white/70 text-sm font-medium truncate max-w-[120px]">
              {currentUser?.name || 'Not logged in'}
            </span>
            <button onClick={handleLogout} className="hover:opacity-80 transition-opacity shrink-0" title="Log out">
              <div className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-bff-accent flex items-center justify-center text-bff-nav font-bold text-xs md:text-sm">
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : '?'}
              </div>
            </button>
          </div>
        </div>

        {/* CONTENT AREA */}
        <div className="app-shell-content flex-1 bg-bff-surface-2 md:rounded-b-2xl overflow-hidden flex flex-col relative print:rounded-none print:overflow-visible print:block print:h-auto print:min-h-0">
          <div className="app-shell-scroll flex-1 overflow-y-auto overflow-x-hidden relative flex flex-col print:overflow-visible print:block print:h-auto print:min-h-0">
            {children}
          </div>
        </div>

        {/* BOTTOM NAV BAR (Mobile) */}
        <div className="print:hidden lg:hidden flex items-center justify-around bg-bff-nav shrink-0 border-t border-white/10 pb-[env(safe-area-inset-bottom,0px)]">
          {navTabs.map((tab) => {
            if (
              MANAGER_ONLY_ROUTES.some((r) => tab.path.startsWith(r)) &&
              currentUser?.role !== 'Manager'
            ) {
              return null;
            }
            const isActive = location.startsWith(tab.path);
            return (
              <button
                key={tab.label}
                onClick={() => setLocation(tab.path)}
                className={`flex flex-col items-center justify-center flex-1 py-2 gap-1 ${
                  isActive ? 'text-bff-accent' : 'text-white/60 hover:text-white/80'
                }`}
              >
                <span className="text-xl leading-none">{tab.icon}</span>
                <span className="text-[10px] font-semibold tracking-wider leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

    </div>
  );
}