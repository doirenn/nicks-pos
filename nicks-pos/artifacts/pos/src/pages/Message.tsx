import React, { useState } from 'react';
import { TouchInput } from '@/components/TouchInput';
import { TouchTextarea } from '@/components/TouchTextarea';
import { CenteredModal } from '@/components/CenteredModal';
import { useListMessages, useCreateMessage, useUpdateMessage, useDeleteMessage, getListMessagesQueryKey, Message as Msg } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';

export default function Message() {
  const queryClient = useQueryClient();
  const { data: messages = [], isLoading } = useListMessages();
  const createMessage = useCreateMessage();
  const updateMessage = useUpdateMessage();
  const deleteMessage = useDeleteMessage();

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<Msg | null>(null);
  const [formData, setFormData] = useState({ title: '', body: '' });

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; title: string } | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const unreadCount = messages.filter(m => !m.read).length;

  const handleOpenCreate = () => {
    setFormData({ title: '', body: '' });
    setModalOpen(true);
  };

  const handleCreate = () => {
    createMessage.mutate({ data: formData }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey() });
        setModalOpen(false);
      }
    });
  };

  const handleView = (msg: Msg) => {
    setSelectedMsg(msg);
    if (!msg.read) {
      updateMessage.mutate({ id: msg.id, data: { read: true } }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey() });
        }
      });
    }
    setViewModalOpen(true);
  };

  // Ask for confirmation instead of calling window.confirm
  const requestDelete = (id: number, title: string) => {
    setDeleteError('');
    setDeleteTarget({ id, title });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError('');
    deleteMessage.mutate({ id: deleteTarget.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey() });
        setDeleteTarget(null);
        // If we were viewing this message, close that modal too
        if (selectedMsg?.id === deleteTarget.id) {
          setViewModalOpen(false);
          setSelectedMsg(null);
        }
      },
      onError: () => {
        setDeleteError('Could not delete the message. Please try again.');
      },
    });
  };

  return (
    <div className="p-3 sm:p-6 flex flex-col gap-4 sm:gap-6 h-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="section-header text-2xl flex items-center gap-2">
          <span>💬</span> Messages
          {unreadCount > 0 && <span className="badge-warning ml-2">{unreadCount} New</span>}
        </h1>
        <button onClick={handleOpenCreate} className="btn-primary shadow-sm">+ New Message</button>
      </div>
      
      <div className="card overflow-hidden border border-bff-border flex-1 flex flex-col shadow-sm">
        <div className="flex-1 overflow-x-auto overflow-y-auto relative bg-white">
          {isLoading && (
            <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-10 flex items-center justify-center font-bold text-bff-muted">
              Loading messages...
            </div>
          )}
          <table className="w-full text-sm text-left min-w-[32rem]">
            <thead className="bg-bff-surface-2 text-bff-muted font-semibold sticky top-0 shadow-sm z-0">
              <tr>
                <th className="p-4 border-b border-bff-border w-16">#</th>
                <th className="p-4 border-b border-bff-border">From</th>
                <th className="p-4 border-b border-bff-border">Subject</th>
                <th className="p-4 border-b border-bff-border">Date</th>
                <th className="p-4 border-b border-bff-border text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {messages.length === 0 && !isLoading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-bff-muted italic border-b border-bff-border">
                    Inbox is empty.
                  </td>
                </tr>
              ) : (
                messages.map(m => (
                  <tr key={m.id} className={`border-b border-bff-border hover:bg-bff-surface-2 transition-colors cursor-pointer ${!m.read ? 'bg-white' : 'bg-bff-surface-2/50'}`} onClick={() => handleView(m)}>
                    <td className="p-4 font-mono text-bff-muted">{m.id}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-bff-nav text-white flex items-center justify-center text-[10px] font-bold">
                          {(m.senderName || 'S').charAt(0)}
                        </div>
                        <span className="font-semibold">{m.senderName || 'System'}</span>
                      </div>
                    </td>
                    <td className={`p-4 ${!m.read ? 'font-bold text-bff-text' : 'font-medium text-bff-muted'}`}>
                      {!m.read && <span className="inline-block w-2 h-2 rounded-full bg-bff-accent-dark mr-2"></span>}
                      {m.title}
                    </td>
                    <td className="p-4 text-bff-muted">{new Date(m.createdAt).toLocaleDateString()}</td>
                    <td className="p-4" onClick={e => e.stopPropagation()}>
                      <div className="flex gap-2 justify-center">
                        <button onClick={() => handleView(m)} className="btn-secondary text-xs px-3 py-1.5 border border-bff-border bg-white">View</button>
                        <button
                          onClick={() => requestDelete(m.id, m.title)}
                          disabled={deleteMessage.isPending && deleteTarget?.id === m.id}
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

      {/* Compose modal */}
      <CenteredModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Compose Message" width="max-w-lg">
        <div className="p-6 flex flex-col gap-5">
          <div>
            <label className="block text-sm font-semibold mb-1.5 text-bff-muted">Subject</label>
            <TouchInput type="text" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} className="w-full rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:border-bff-accent shadow-sm" placeholder="Message subject..." label="Subject" />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1.5 text-bff-muted">Message Body</label>
            <TouchTextarea value={formData.body} onChange={e => setFormData({ ...formData, body: e.target.value })} className="w-full rounded-xl border border-bff-border px-4 py-2.5 outline-none bg-white focus:border-bff-accent resize-none shadow-sm" rows={6} placeholder="Write your message here..." label="Message Body" />
          </div>
          <div className="flex gap-3 mt-2 pt-5 border-t border-bff-border">
            <button onClick={() => setModalOpen(false)} className="btn-secondary flex-1 border border-bff-border bg-white">Cancel</button>
            <button onClick={handleCreate} disabled={createMessage.isPending || !formData.title || !formData.body} className="btn-primary flex-[2] disabled:opacity-50">
              {createMessage.isPending ? 'Sending...' : 'Send Message'}
            </button>
          </div>
        </div>
      </CenteredModal>

      {/* View message modal */}
      <CenteredModal isOpen={viewModalOpen} onClose={() => setViewModalOpen(false)} title="Read Message" width="max-w-lg">
        {selectedMsg && (
          <div className="p-8 flex flex-col bg-white">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-bff-nav text-white flex items-center justify-center font-bold text-lg">
                {(selectedMsg.senderName || 'S').charAt(0)}
              </div>
              <div>
                <div className="font-bold text-bff-text">{selectedMsg.senderName || 'System'}</div>
                <div className="text-xs text-bff-muted">{new Date(selectedMsg.createdAt).toLocaleString()}</div>
              </div>
            </div>
            
            <h3 className="text-xl font-bold mb-4 text-bff-text">{selectedMsg.title}</h3>
            
            <div className="bg-bff-surface-2 p-5 rounded-xl border border-bff-border">
              <p className="whitespace-pre-wrap text-bff-text leading-relaxed">{selectedMsg.body}</p>
            </div>
            
            <div className="mt-8 flex justify-end gap-3">
              <button
                onClick={() => { setViewModalOpen(false); requestDelete(selectedMsg.id, selectedMsg.title); }}
                className="btn-secondary border border-bff-border bg-white text-bff-danger"
              >
                Delete
              </button>
              <button onClick={() => setViewModalOpen(false)} className="btn-primary px-8">Close</button>
            </div>
          </div>
        )}
      </CenteredModal>

      {/* Delete confirmation modal */}
      <CenteredModal
        isOpen={deleteTarget !== null}
        onClose={() => { setDeleteTarget(null); setDeleteError(''); }}
        title="Delete Message"
        width="max-w-sm"
      >
        <div className="p-6 flex flex-col gap-4">
          <p className="text-bff-muted text-sm">
            Delete <span className="font-bold text-bff-text">"{deleteTarget?.title}"</span>?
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
              disabled={deleteMessage.isPending}
              className="flex-1 btn-primary bg-red-600 hover:bg-red-700 border-red-600 disabled:opacity-50"
            >
              {deleteMessage.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </CenteredModal>
    </div>
  );
}
