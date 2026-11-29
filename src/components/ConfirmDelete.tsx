import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from './Icons';
import { Modal } from './ui';

/**
 * "Are you sure?" dialog used before every delete in the panel.
 * typeToConfirm: the person must type this word first (used for the biggest deletes, e.g. a whole course).
 */
export function ConfirmDelete({
  open,
  title,
  children,
  confirmLabel = 'Delete',
  typeToConfirm,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: ReactNode;
  children: ReactNode;
  confirmLabel?: string;
  typeToConfirm?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTyped('');
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const ready = !typeToConfirm || typed.trim().toUpperCase() === typeToConfirm.toUpperCase();

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title={title}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={() => void confirm()} disabled={busy || !ready}>
            <Icon.Trash size={16} /> {busy ? 'Deleting…' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-delete">
        <span className="confirm-delete-icon"><Icon.Alert size={20} /></span>
        <div className="confirm-delete-text">{children}</div>
      </div>
      {typeToConfirm && (
        <div className="field" style={{ marginTop: 16, marginBottom: 0 }}>
          <label htmlFor="confirm-type">Type <strong>{typeToConfirm}</strong> to confirm</label>
          <input id="confirm-type" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus />
        </div>
      )}
      {error && <div className="confirm-delete-error" role="alert">{error}</div>}
    </Modal>
  );
}
