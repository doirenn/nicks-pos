import React, { useState } from 'react';
import { TouchInput } from '@/components/TouchInput';
import { useLocation } from 'wouter';
import { CenteredModal } from '@/components/CenteredModal';
import { NumericKeypad } from '@/components/NumericKeypad';
import {
  useListUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { getListUsersQueryKey } from '@workspace/api-client-react';
import { clearOrderDraft } from '@/store';

type ModalMode = 'add' | 'edit' | 'delete' | 'pin' | null;

interface UserForm {
  name: string;
  role: string;
  pin: string;
  confirmPin: string;
}

const ROLES = ['Manager', 'Employee'];

export default function Staff() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: users = [], isLoading } = useListUsers();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  const [modal, setModal] = useState<ModalMode>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<UserForm>({ name: '', role: 'Employee', pin: '', confirmPin: '' });
  const [pinStep, setPinStep] = useState<'new' | 'confirm'>('new');
  const [pinEntry, setPinEntry] = useState('');
  const [pinNew, setPinNew] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const selectedUser = users.find(u => u.id === selectedId);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });

  const openAdd = () => {
    setForm({ name: '', role: 'Employee', pin: '', confirmPin: '' });
    setPinStep('new');
    setPinEntry('');
    setPinNew('');
    setError('');
    setModal('add');
  };

  const openEdit = (id: number) => {
    const u = users.find(u => u.id === id)!;
    setSelectedId(id);
    setForm({ name: u.name, role: u.role, pin: '', confirmPin: '' });
    setError('');
    setModal('edit');
  };

  const openDelete = (id: number) => {
    setSelectedId(id);
    setError('');
    setModal('delete');
  };

  const openPin = (id: number) => {
    setSelectedId(id);
    setPinStep('new');
    setPinEntry('');
    setPinNew('');
    setError('');
    setModal('pin');
  };

  const closeModal = () => { setModal(null); setError(''); setSuccess(''); };

  /* ── ADD ── */
  const handleAdd = () => {
    if (!form.name.trim()) { setError('Name is required.'); return; }
    if (form.pin.length < 4) { setError('PIN must be at least 4 digits.'); return; }
    if (form.pin !== form.confirmPin) { setError('PINs do not match.'); return; }
    createUser.mutate(
      { data: { name: form.name.trim(), role: form.role, pin: form.pin } },
      {
        onSuccess: () => { invalidate(); closeModal(); },
        onError: () => setError('Failed to create user. Please try again.'),
      }
    );
  };

  /* ── EDIT ── */
  const handleEdit = () => {
    if (!form.name.trim()) { setError('Name is required.'); return; }
    updateUser.mutate(
      { id: selectedId!, data: { name: form.name.trim(), role: form.role } },
      {
        onSuccess: () => { invalidate(); closeModal(); },
        onError: () => setError('Failed to update user.'),
      }
    );
  };

  /* ── DELETE ── */
  const handleDelete = () => {
    deleteUser.mutate(
      { id: selectedId! },
      {
        onSuccess: () => {
          // Clear the deleted user's order draft from localStorage immediately
          // so it doesn't linger until the next startup sweep.
          if (selectedId !== null) clearOrderDraft(selectedId);
          invalidate();
          closeModal();
        },
        onError: () => setError('Failed to delete user.'),
      }
    );
  };

  /* ── PIN RESET (two-step keypad) ── */
  const handlePinKeypad = (val: string) => {
    if (pinStep === 'new') setPinEntry(val);
    else setPinNew(val);   // reuse field for confirm
  };

  const handlePinEnter = () => {
    if (pinStep === 'new') {
      if (pinEntry.length < 4) { setError('PIN must be at least 4 digits.'); return; }
      setPinNew(pinEntry);
      setPinEntry('');
      setPinStep('confirm');
      setError('');
    } else {
      // confirm step
      if (pinEntry !== pinNew) { setError('PINs do not match. Try again.'); setPinStep('new'); setPinEntry(''); setPinNew(''); return; }
      updateUser.mutate(
        { id: selectedId!, data: { pin: pinNew } },
        {
          onSuccess: () => { invalidate(); closeModal(); setSuccess('PIN updated successfully.'); },
          onError: () => setError('Failed to update PIN.'),
        }
      );
    }
  };

  return (
    <div className="p-3 sm:p-6 flex flex-col gap-4 sm:gap-6 max-w-3xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button onClick={() => setLocation('/management')} className="text-bff-muted hover:text-bff-text transition-colors text-sm">← Management</button>
          <span className="text-bff-border">|</span>
          <h1 className="text-xl sm:text-2xl font-bold text-bff-text">Staff Management</h1>
        </div>
        <button onClick={openAdd} className="btn-primary px-5">+ Add Staff</button>
      </div>

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-800 rounded-xl px-4 py-3 text-sm font-medium">
          {success}
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm min-w-[28rem]">
          <thead className="bg-bff-surface-2">
            <tr>
              <th className="text-left p-4 font-semibold text-bff-muted">Name</th>
              <th className="text-left p-4 font-semibold text-bff-muted">Role</th>
              <th className="text-left p-4 font-semibold text-bff-muted">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={3} className="p-8 text-center text-bff-muted">Loading staff...</td></tr>
            ) : users.map(user => (
              <tr key={user.id} className="border-t border-bff-border hover:bg-bff-surface-2 transition-colors">
                <td className="p-4 font-semibold text-bff-text">{user.name}</td>
                <td className="p-4">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${user.role === 'Manager' ? 'bg-bff-nav text-white' : 'bg-bff-surface-2 text-bff-muted'}`}>
                    {user.role}
                  </span>
                </td>
                <td className="p-4">
                  <div className="flex gap-2">
                    <button onClick={() => openEdit(user.id)} className="btn-secondary text-xs px-3 py-1.5">Edit</button>
                    <button onClick={() => openPin(user.id)} className="btn-secondary text-xs px-3 py-1.5">Reset PIN</button>
                    <button onClick={() => openDelete(user.id)} className="btn-danger text-xs px-3 py-1.5">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── ADD MODAL ── */}
      <CenteredModal isOpen={modal === 'add'} onClose={closeModal} title="Add New Staff Member" width="max-w-md">
        <div className="flex flex-col gap-4 p-1">
          <div>
            <label className="block text-sm font-medium text-bff-text mb-1">Full Name</label>
            <TouchInput
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full rounded-xl border border-bff-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
              placeholder="e.g. Sam"
              label="Staff Name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-bff-text mb-1">Role</label>
            <select
              value={form.role}
              onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
              className="w-full rounded-xl border border-bff-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
            >
              {ROLES.map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-bff-text mb-1">PIN (4+ digits)</label>
            <TouchInput
              type="password"
              value={form.pin}
              onChange={e => setForm(f => ({ ...f, pin: e.target.value }))}
              className="w-full rounded-xl border border-bff-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent tracking-widest"
              placeholder="····"
              maxLength={8}
              label="New PIN"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-bff-text mb-1">Confirm PIN</label>
            <TouchInput
              type="password"
              value={form.confirmPin}
              onChange={e => setForm(f => ({ ...f, confirmPin: e.target.value }))}
              className="w-full rounded-xl border border-bff-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent tracking-widest"
              placeholder="····"
              maxLength={8}
              label="Confirm PIN"
            />
          </div>
          {error && <p className="text-bff-danger text-sm font-medium">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={closeModal} className="btn-secondary px-6">Cancel</button>
            <button onClick={handleAdd} disabled={createUser.isPending} className="btn-primary px-6">
              {createUser.isPending ? 'Creating...' : 'Create Staff'}
            </button>
          </div>
        </div>
      </CenteredModal>

      {/* ── EDIT MODAL ── */}
      <CenteredModal isOpen={modal === 'edit'} onClose={closeModal} title="Edit Staff Member" width="max-w-md">
        <div className="flex flex-col gap-4 p-1">
          <div>
            <label className="block text-sm font-medium text-bff-text mb-1">Full Name</label>
            <TouchInput
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full rounded-xl border border-bff-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
              label="Staff Name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-bff-text mb-1">Role</label>
            <select
              value={form.role}
              onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
              className="w-full rounded-xl border border-bff-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent"
            >
              {ROLES.map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
          <p className="text-xs text-bff-muted">To change the PIN, use the Reset PIN button instead.</p>
          {error && <p className="text-bff-danger text-sm font-medium">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={closeModal} className="btn-secondary px-6">Cancel</button>
            <button onClick={handleEdit} disabled={updateUser.isPending} className="btn-primary px-6">
              {updateUser.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </CenteredModal>

      {/* ── PIN RESET MODAL ── */}
      <CenteredModal isOpen={modal === 'pin'} onClose={closeModal} title={`Reset PIN — ${selectedUser?.name}`} width="max-w-sm">
        <div className="flex flex-col items-center gap-4 p-1">
          <p className="text-sm text-bff-muted text-center">
            {pinStep === 'new' ? 'Enter a new PIN (4+ digits)' : 'Enter the new PIN again to confirm'}
          </p>
          <div className="bg-bff-surface-2 rounded-xl px-6 py-3 text-2xl tracking-[0.5rem] font-bold text-bff-text min-w-[10rem] text-center border border-bff-border">
            {pinEntry.replace(/./g, '●') || <span className="text-bff-border">····</span>}
          </div>
          {error && <p className="text-bff-danger text-sm font-medium text-center">{error}</p>}
          <NumericKeypad value={pinEntry} onChange={val => { setError(''); setPinEntry(val); }} onEnter={handlePinEnter} />
        </div>
      </CenteredModal>

      {/* ── DELETE MODAL ── */}
      <CenteredModal isOpen={modal === 'delete'} onClose={closeModal} title="Delete Staff Member" width="max-w-sm">
        <div className="flex flex-col items-center gap-5 p-2">
          <p className="text-center text-bff-text">
            Are you sure you want to delete <strong>{selectedUser?.name}</strong>?<br />
            <span className="text-bff-muted text-sm">This action cannot be undone.</span>
          </p>
          {error && <p className="text-bff-danger text-sm font-medium">{error}</p>}
          <div className="flex gap-3 w-full">
            <button onClick={closeModal} className="btn-secondary flex-1">Cancel</button>
            <button onClick={handleDelete} disabled={deleteUser.isPending} className="btn-danger flex-1">
              {deleteUser.isPending ? 'Deleting...' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      </CenteredModal>
    </div>
  );
}
