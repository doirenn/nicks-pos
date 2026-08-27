import React, { useState } from 'react';
import { TouchTextarea } from '@/components/TouchTextarea';
import { CenteredModal } from '@/components/CenteredModal';
import { DateInput } from '@/components/DateInput';
import { useListSchedules, useCreateSchedule, useUpdateSchedule, useDeleteSchedule, getListSchedulesQueryKey, Schedule as ScheduleType } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';

export default function Schedule() {
  const queryClient = useQueryClient();
  const { data: appts = [], isLoading } = useListSchedules();
  const createSchedule = useCreateSchedule();
  const updateSchedule = useUpdateSchedule();
  const deleteSchedule = useDeleteSchedule();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ date: '', time: '', note: '' });

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; date: string } | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const handleOpenAdd = () => {
    setSelectedId(null);
    setFormData({ date: new Date().toISOString().split('T')[0], time: '10:00', note: '' });
    setModalOpen(true);
  };

  const handleOpenEdit = (appt: ScheduleType) => {
    setSelectedId(appt.id);
    setFormData({ date: appt.scheduledDate.split('T')[0], time: appt.scheduledTime, note: appt.note || '' });
    setModalOpen(true);
  };

  const handleSave = () => {
    const data = { scheduledDate: formData.date, scheduledTime: formData.time, note: formData.note };
    if (selectedId) {
      updateSchedule.mutate({ id: selectedId, data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() });
          setModalOpen(false);
        }
      });
    } else {
      createSchedule.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() });
          setModalOpen(false);
        }
      });
    }
  };

  // Ask for confirmation instead of calling window.confirm
  const requestDelete = (id: number, date: string) => {
    setDeleteError('');
    setDeleteTarget({ id, date });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError('');
    deleteSchedule.mutate({ id: deleteTarget.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSchedulesQueryKey() });
        setDeleteTarget(null);
      },
      onError: () => {
        setDeleteError('Could not delete the appointment. Please try again.');
      },
    });
  };

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-6 h-full">
      {/* Header row — stacks on mobile, inline on sm+ */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="section-header text-2xl flex items-center gap-2">
          <span>📅</span> Schedule & Appointments
        </h1>
        <button onClick={handleOpenAdd} className="btn-primary shadow-sm w-full sm:w-auto">+ Add Appointment</button>
      </div>
      
      {/* Table card — horizontal scroll so table stays readable on small screens */}
      <div className="card overflow-hidden border border-bff-border flex-1 flex flex-col shadow-sm">
        <div className="flex-1 overflow-auto relative bg-white">
          {isLoading && (
            <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-10 flex items-center justify-center font-bold text-bff-muted">
              Loading schedule...
            </div>
          )}
          {/* overflow-x-auto lets the table scroll horizontally; min-w keeps columns readable */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left" style={{ minWidth: '560px' }}>
              <thead className="bg-bff-surface-2 text-bff-muted font-semibold sticky top-0 shadow-sm z-0">
                <tr>
                  <th className="p-3 sm:p-4 border-b border-bff-border">Date</th>
                  <th className="p-3 sm:p-4 border-b border-bff-border">Time</th>
                  <th className="p-3 sm:p-4 border-b border-bff-border">Customer</th>
                  <th className="p-3 sm:p-4 border-b border-bff-border">Note</th>
                  <th className="p-3 sm:p-4 border-b border-bff-border text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {appts.length === 0 && !isLoading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-bff-muted italic border-b border-bff-border">
                      No appointments scheduled.
                    </td>
                  </tr>
                ) : (
                  appts.map(s => (
                    <tr key={s.id} className="border-b border-bff-border hover:bg-bff-surface-2 transition-colors">
                      <td className="p-3 sm:p-4 font-bold">{new Date(s.scheduledDate).toLocaleDateString()}</td>
                      <td className="p-3 sm:p-4 font-mono">{s.scheduledTime}</td>
                      <td className="p-3 sm:p-4 font-medium">{s.customerName || <span className="text-bff-muted italic">Walk-in</span>}</td>
                      <td className="p-3 sm:p-4 text-bff-muted">{s.note || '—'}</td>
                      <td className="p-3 sm:p-4">
                        <div className="flex gap-2 justify-center flex-wrap">
                          <button onClick={() => handleOpenEdit(s)} className="btn-secondary text-xs px-3 py-1.5 border border-bff-border bg-white">Edit</button>
                          <button
                            onClick={() => requestDelete(s.id, new Date(s.scheduledDate).toLocaleDateString())}
                            disabled={deleteSchedule.isPending && deleteTarget?.id === s.id}
                            className="btn-secondary text-xs px-3 py-1.5 border border-bff-border bg-white text-bff-danger hover:bg-bff-danger hover:text-white disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add / Edit appointment modal */}
      <CenteredModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={selectedId ? "Edit Schedule" : "Add Schedule"} width="max-w-md">
        <div className="p-4 sm:p-6 flex flex-col gap-5">
          <div>
            <label className="block text-sm font-semibold mb-1.5 text-bff-muted">Date</label>
            <DateInput value={formData.date} onChange={v => setFormData({ ...formData, date: v })} className="w-full rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:border-bff-accent" />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1.5 text-bff-muted">Time</label>
            <input type="time" value={formData.time} onChange={e => setFormData({ ...formData, time: e.target.value })} className="w-full rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:border-bff-accent" />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1.5 text-bff-muted">Note</label>
            <TouchTextarea value={formData.note} onChange={e => setFormData({ ...formData, note: e.target.value })} className="w-full rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:border-bff-accent resize-none" rows={3} placeholder="Add any details here..." label="Note" />
          </div>
          <div className="flex flex-col sm:flex-row gap-3 mt-4 pt-4 border-t border-bff-border">
            <button onClick={() => setModalOpen(false)} className="btn-secondary flex-1 border border-bff-border bg-white order-2 sm:order-1">Cancel</button>
            <button onClick={handleSave} disabled={createSchedule.isPending || updateSchedule.isPending} className="btn-primary flex-[2] order-1 sm:order-2">
              {(createSchedule.isPending || updateSchedule.isPending) ? 'Saving...' : 'Save Appointment'}
            </button>
          </div>
        </div>
      </CenteredModal>

      {/* Delete confirmation modal */}
      <CenteredModal
        isOpen={deleteTarget !== null}
        onClose={() => { setDeleteTarget(null); setDeleteError(''); }}
        title="Delete Appointment"
        width="max-w-sm"
      >
        <div className="p-6 flex flex-col gap-4">
          <p className="text-bff-muted text-sm">
            Delete the appointment on{' '}
            <span className="font-bold text-bff-text">{deleteTarget?.date}</span>?
            This cannot be undone.
          </p>

          {deleteError && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 flex items-center gap-2">
              <span className="shrink-0">✕</span>
              <span className="flex-1">{deleteError}</span>
              <button onClick={() => setDeleteError('')} className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0" aria-label="Dismiss">×</button>
            </div>
          )}

          <div className="flex gap-3 pt-2 border-t border-bff-border">
            <button
              onClick={() => { setDeleteTarget(null); setDeleteError(''); }}
              className="flex-1 btn-secondary border border-bff-border bg-white"
            >
              Cancel
            </button>
            <button
              onClick={confirmDelete}
              disabled={deleteSchedule.isPending}
              className="flex-1 btn-primary bg-red-600 hover:bg-red-700 border-red-600 disabled:opacity-50"
            >
              {deleteSchedule.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </CenteredModal>
    </div>
  );
}
