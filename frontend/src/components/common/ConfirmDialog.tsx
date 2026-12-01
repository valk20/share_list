import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { fmt } from '../../i18n/format';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children?: React.ReactNode;    // the message / details shown in the popup
  confirmLabel: string;          // say exactly what happens: "Delete list", not "OK"
  /** If set, the user must type this exact word before the confirm button unlocks */
  requireText?: string;
  isWorking?: boolean;           // request in progress: disable buttons
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Reusable "are you sure?" popup.
 * - Closes with Escape or by clicking the dark background (unless a request is running)
 * - With `requireText`, it becomes a "type confirm to continue" dialog
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = (props) =>
  // Render the inside ONLY while open: every time it opens it is a brand-new
  // component, so the "type confirm" input automatically starts empty.
  // createPortal moves the popup to the end of <body>. Without it, a parent with
  // `backdrop-filter` (every .glass-panel card) traps `position: fixed` inside
  // that card, so the overlay would cover only the card instead of the screen.
  props.open ? createPortal(<DialogContent {...props} />, document.body) : null;

const DialogContent: React.FC<ConfirmDialogProps> = ({
  title,
  children,
  confirmLabel,
  requireText,
  isWorking = false,
  error,
  onConfirm,
  onCancel,
}) => {
  const { t, direction } = useLanguage();
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Keep the latest props in a ref, so the keyboard listener below does not
  // need to be re-created (parents usually pass a new onCancel on every render)
  const latest = useRef({ onCancel, isWorking });
  useEffect(() => {
    latest.current = { onCancel, isWorking };
  });

  // When the popup opens: move keyboard focus into it
  useEffect(() => {
    const focusTimer = setTimeout(() => (inputRef.current ?? cancelRef.current)?.focus(), 0);
    return () => clearTimeout(focusTimer);
  }, []);

  // Escape closes the popup
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !latest.current.isWorking) latest.current.onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const canConfirm = !isWorking && (!requireText || typed.trim() === requireText);
  // The word to type is split around {word} so it can be styled on its own
  const [typeBefore, typeAfter] = t.typeToConfirm.split('{word}');

  return (
    // dir: the popup is moved to <body>, so it repeats the page direction itself
    <div className="modal-overlay" dir={direction} onMouseDown={() => !isWorking && onCancel()}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        // stop clicks inside the panel from reaching the overlay (which would close it)
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '8px' }}>
          <h2
            id="confirm-dialog-title"
            style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger-text)' }}
          >
            <AlertTriangle size={20} /> {title}
          </h2>
          <button type="button" className="icon-btn" onClick={onCancel} disabled={isWorking} aria-label={t.close}>
            <X size={16} />
          </button>
        </div>

        <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>{children}</div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canConfirm) onConfirm();
          }}
          style={{ marginTop: '16px' }}
        >
          {requireText && (
            <div className="form-group">
              <label className="form-label" htmlFor="confirm-dialog-input">
                <span>
                  {typeBefore}
                  <strong dir="ltr" style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{requireText}</strong>
                  {typeAfter}
                </span>
              </label>
              <input
                id="confirm-dialog-input"
                ref={inputRef}
                className="form-input"
                dir="ltr"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={isWorking}
                aria-label={fmt(t.typeToConfirm, { word: requireText })}
              />
            </div>
          )}

          {error && (
            <p role="alert" className="alert-error" style={{ marginBottom: '14px' }}>
              {error}
            </p>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button ref={cancelRef} type="button" className="btn btn-secondary btn-sm" onClick={onCancel} disabled={isWorking}>
              {t.cancel}
            </button>
            <button type="submit" className="btn btn-danger-solid btn-sm" disabled={!canConfirm}>
              {isWorking ? t.working : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
