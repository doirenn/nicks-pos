import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { useStore } from '@/store';
import { NumericKeypad } from '@/components/NumericKeypad';
import { CenteredModal } from '@/components/CenteredModal';
import { useListUsers, useLogin } from '@workspace/api-client-react';
import type { User } from '@workspace/api-client-react';

type LoginModal = 'changePin' | 'exit' | null;
type PinChangeStep = 'selectUser' | 'currentPin' | 'newPin' | 'confirmPin';

export default function Login() {
  const [, setLocation] = useLocation();
  const { setCurrentUser } = useStore();
  const { data: usersData, isLoading } = useListUsers();
  const users: User[] = (usersData ?? []) as User[];
  const loginMutation = useLogin();
  const [cpLoading, setCpLoading] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [modal, setModal] = useState<LoginModal>(null);
  const [logoutWarn, setLogoutWarn] = React.useState<string>(() => {
    try {
      const msg = sessionStorage.getItem('bff-logout-warn') ?? '';
      if (msg) sessionStorage.removeItem('bff-logout-warn');
      return msg;
    } catch { return ''; }
  });

  const [cpUserId, setCpUserId] = useState<number | null>(null);
  const [cpStep, setCpStep] = useState<PinChangeStep>('selectUser');
  const [cpCurrent, setCpCurrent] = useState('');
  const [cpNew, setCpNew] = useState('');
  const [cpPin, setCpPin] = useState('');
  const [cpError, setCpError] = useState('');
  const [cpSuccess, setCpSuccess] = useState(false);

  const selectedUser = users.find(u => u.id === selectedUserId);
  const cpUser = users.find(u => u.id === cpUserId);

  const handlePinEnter = () => {
    if (pin.length >= 4 && selectedUser) {
      loginMutation.mutate({ data: { userId: selectedUser.id, pin } }, {
        onSuccess: (user: User) => { setCurrentUser(user); setLocation('/home'); },
        onError: () => { setErrorMsg('Invalid PIN'); setPin(''); },
      });
    }
  };

  const openChangePin = () => {
    setCpUserId(null); setCpStep('selectUser');
    setCpCurrent(''); setCpNew(''); setCpPin('');
    setCpError(''); setCpSuccess(false);
    setModal('changePin');
  };
  const closeChangePin = () => { setModal(null); setCpError(''); setCpSuccess(false); };

  const handleCpPinEnter = () => {
    if (cpStep === 'currentPin') {
      if (cpPin.length < 4) { setCpError('PIN must be at least 4 digits.'); return; }
      setCpCurrent(cpPin); setCpPin(''); setCpError(''); setCpStep('newPin');
    } else if (cpStep === 'newPin') {
      if (cpPin.length < 4) { setCpError('New PIN must be at least 4 digits.'); return; }
      setCpNew(cpPin); setCpPin(''); setCpError(''); setCpStep('confirmPin');
    } else if (cpStep === 'confirmPin') {
      if (cpPin !== cpNew) { setCpError('PINs do not match. Try again.'); setCpPin(''); setCpStep('newPin'); return; }
      setCpError('');
      setCpLoading(true);
      fetch('/api/auth/change-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: cpUserId, currentPin: cpCurrent, newPin: cpPin }),
      })
        .then(async (res) => {
          if (res.ok) {
            setCpSuccess(true);
          } else {
            const body = await res.json().catch(() => ({}));
            const msg = (body as any)?.error ?? 'Failed to update PIN.';
            if (msg.toLowerCase().includes('incorrect')) {
              setCpError('Current PIN is incorrect. Start over.');
              setCpStep('currentPin'); setCpPin(''); setCpCurrent('');
            } else { setCpError(msg); }
          }
        })
        .catch(() => setCpError('Network error. Please try again.'))
        .finally(() => setCpLoading(false));
    }
  };

  const handleExit = () => { window.close(); setTimeout(() => setLocation('/closed'), 200); };

  const cpStepLabel: Record<PinChangeStep, string> = {
    selectUser: 'Select your name',
    currentPin: `Enter current PIN for ${cpUser?.name ?? ''}`,
    newPin: 'Enter new PIN',
    confirmPin: 'Confirm new PIN',
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center py-6 md:py-8 overflow-y-auto" style={{ background: 'linear-gradient(135deg, #C5E84B 0%, #7B8FA1 100%)' }}>
      <div className="flex flex-col items-center gap-6 md:gap-8 w-full max-w-5xl px-4 py-4 md:py-0">

        {/* Logout warning */}
        {logoutWarn && (
          <div
            role="alert"
            className="w-full max-w-xl rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-sm font-semibold text-amber-800 flex items-start gap-2 shadow-lg"
          >
            <span className="shrink-0 mt-0.5">⚠️</span>
            <span className="flex-1">{logoutWarn}</span>
            <button
              onClick={() => setLogoutWarn('')}
              className="ml-auto text-amber-500 hover:text-amber-700 font-bold shrink-0"
              aria-label="Dismiss logout warning"
            >×</button>
          </div>
        )}

        {/* Header */}
        <div className="text-center shrink-0">
          <span className="text-5xl md:text-6xl">👟</span>
          <h1 className="text-3xl md:text-4xl font-bold text-white mt-4 drop-shadow-lg">Best Foot Forward</h1>
          <p className="text-white/90 mt-2 text-sm md:text-base font-medium">Shoe Repair Management System</p>
        </div>

        {/* Login card */}
        <div className="card p-4 md:p-8 w-full max-w-sm md:max-w-none flex flex-col md:flex-row gap-6 md:gap-8 shadow-2xl shrink-0 mx-auto">
          {/* User list */}
          <div className="flex-1 flex flex-col h-[250px] md:h-[400px]">
            <h2 className="section-header mb-2 md:mb-4 text-center md:text-left">Select Staff</h2>
            <div className="flex flex-col gap-2 md:gap-3 overflow-y-auto pr-2 pb-2">
              {isLoading ? (
                <div className="p-4 text-center text-bff-muted font-medium">Loading staff...</div>
              ) : users.map(user => (
                <button
                  key={user.id}
                  onClick={() => { setSelectedUserId(user.id); setPin(''); setErrorMsg(''); }}
                  className={`rounded-2xl p-3 md:p-4 text-left transition-all shrink-0 ${
                    selectedUserId === user.id
                      ? 'bg-bff-nav text-white shadow-md'
                      : 'border border-bff-border hover:border-bff-accent hover:bg-bff-surface-2'
                  }`}
                >
                  <div className="font-bold text-base md:text-lg">{user.name}</div>
                  <div className={`text-xs md:text-sm ${selectedUserId === user.id ? 'text-white/70' : 'text-bff-muted'}`}>
                    {user.role}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* PIN pad */}
          <div className="w-full md:w-[320px] flex flex-col items-center gap-4 md:gap-6 pt-2 md:pt-10 shrink-0">
            <div className="w-full text-center">
              <p className="text-bff-muted text-xs md:text-sm font-semibold mb-2 uppercase tracking-wide">
                {selectedUser ? `Enter PIN for ${selectedUser.name}` : 'Select a staff member'}
              </p>
              <div className="bg-bff-surface-2 rounded-xl p-3 md:p-4 w-40 md:w-48 h-12 md:h-14 flex items-center justify-center text-2xl md:text-3xl tracking-[0.5rem] font-bold text-bff-text mx-auto border border-bff-border">
                {pin.replace(/./g, '●')}
              </div>
              {errorMsg && <p className="text-bff-danger text-xs md:text-sm font-bold text-center mt-2 md:mt-3">{errorMsg}</p>}
              {loginMutation.isPending && <p className="text-bff-accent-dark text-xs md:text-sm font-bold text-center mt-2 md:mt-3">Verifying...</p>}
            </div>
            <div className={`w-full max-w-[280px] md:max-w-none mx-auto ${selectedUser ? '' : 'opacity-40 pointer-events-none'}`}>
              <NumericKeypad
                value={pin}
                onChange={v => { setErrorMsg(''); setPin(v); }}
                onEnter={handlePinEnter}
              />
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap justify-center gap-3 md:gap-4 w-full shrink-0">
          <button
            onClick={openChangePin}
            className="bg-white/20 hover:bg-white/30 text-white font-semibold rounded-xl px-4 md:px-6 py-2.5 transition-all text-sm backdrop-blur-sm"
          >
            🔑 Change Password
          </button>
          <button
            onClick={() => setModal('exit')}
            className="bg-white/20 hover:bg-white/30 text-white font-semibold rounded-xl px-4 md:px-6 py-2.5 transition-all text-sm backdrop-blur-sm"
          >
            ⏻ Exit Program
          </button>
        </div>
      </div>

      {/* ── Change PIN Modal ── */}
      <CenteredModal isOpen={modal === 'changePin'} onClose={closeChangePin} title="Change Password" width="max-w-sm">
        {cpSuccess ? (
          <div className="flex flex-col items-center gap-4 md:gap-5 p-2">
            <span className="text-4xl md:text-5xl">✅</span>
            <p className="text-bff-text font-semibold text-center text-sm md:text-base">PIN updated for <strong>{cpUser?.name}</strong>.</p>
            <button onClick={closeChangePin} className="btn-primary px-8">Done</button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 md:gap-4 p-1">
            <p className="text-xs md:text-sm text-bff-muted text-center font-medium">{cpStepLabel[cpStep]}</p>
            {cpStep === 'selectUser' ? (
              <div className="w-full flex flex-col gap-2">
                {users.map(u => (
                  <button
                    key={u.id}
                    onClick={() => { setCpUserId(u.id); setCpStep('currentPin'); setCpPin(''); setCpError(''); }}
                    className="rounded-xl p-2.5 md:p-3 text-left border border-bff-border hover:border-bff-accent hover:bg-bff-surface-2 transition-all"
                  >
                    <div className="font-semibold text-sm md:text-base text-bff-text">{u.name}</div>
                    <div className="text-[10px] md:text-xs text-bff-muted">{u.role}</div>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="bg-bff-surface-2 rounded-xl px-4 md:px-6 py-2 md:py-3 text-xl md:text-2xl tracking-[0.5rem] font-bold text-bff-text min-w-[8rem] md:min-w-[10rem] text-center border border-bff-border">
                  {cpPin.replace(/./g, '●') || <span className="text-bff-border text-lg md:text-xl">····</span>}
                </div>
                {cpError && <p className="text-bff-danger text-xs md:text-sm font-medium text-center">{cpError}</p>}
                <div className="w-full max-w-[280px]">
                  <NumericKeypad value={cpPin} onChange={v => { setCpError(''); setCpPin(v); }} onEnter={handleCpPinEnter} />
                </div>
                <button onClick={() => { setCpStep('selectUser'); setCpPin(''); setCpError(''); }} className="text-xs text-bff-muted hover:text-bff-text underline mt-2">
                  ← Back to staff selection
                </button>
              </>
            )}
          </div>
        )}
      </CenteredModal>

      {/* ── Exit Modal ── */}
      <CenteredModal isOpen={modal === 'exit'} onClose={() => setModal(null)} title="Exit Program" width="max-w-sm">
        <div className="flex flex-col items-center gap-4 md:gap-5 p-2">
          <span className="text-4xl md:text-5xl">⏻</span>
          <p className="text-center text-bff-text font-medium text-sm md:text-base">Exit Best Foot Forward POS?</p>
          <p className="text-center text-bff-muted text-xs md:text-sm">Make sure all tickets and payments are saved.</p>
          <div className="flex gap-2 md:gap-3 w-full">
            <button onClick={() => setModal(null)} className="btn-secondary flex-1 py-2 md:py-2.5">Cancel</button>
            <button onClick={handleExit} className="btn-danger flex-1 py-2 md:py-2.5">Exit</button>
          </div>
        </div>
      </CenteredModal>
    </div>
  );
}