import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { updateMe } from '../../services/userService';
import { errorText } from '../../i18n/format';

interface EditProfileDialogProps {
  open: boolean;
  onClose: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Change username / email. Backend: PUT /users/me (see the backend to-do). */
export const EditProfileDialog: React.FC<EditProfileDialogProps> = (props) =>
  props.open ? createPortal(<EditProfileContent {...props} />, document.body) : null;

const EditProfileContent: React.FC<EditProfileDialogProps> = ({ onClose }) => {
  const { user, token, updateUser } = useAuth();
  const { t, direction } = useLanguage();
  const { showToast } = useToast();

  const [username, setUsername] = useState(user?.username ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user) return;
    const cleanName = username.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 3) return setError(t.errUsernameShort);
    if (!EMAIL_RE.test(cleanEmail)) return setError(t.errEmailInvalid);

    // Only send what changed
    const changes: { username?: string; email?: string } = {};
    if (cleanName !== user.username) changes.username = cleanName;
    if (cleanEmail !== user.email) changes.email = cleanEmail;
    if (!changes.username && !changes.email) return onClose();

    setError(null);
    setIsSaving(true);
    try {
      const updated = await updateMe(changes, token);
      updateUser({ id: updated.id, username: updated.username, email: updated.email });
      showToast(t.toastProfileSaved);
      onClose();
    } catch (err) {
      setError(errorText(err, t, t.errProfileSave));
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-overlay" dir={direction} onMouseDown={() => !isSaving && onClose()}>
      <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="edit-profile-title" onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 id="edit-profile-title" style={{ fontSize: '1.15rem', fontWeight: 800 }}>{t.editProfile}</h2>
          <button type="button" className="icon-btn" onClick={onClose} disabled={isSaving} aria-label={t.close}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="profile-username">{t.username}</label>
            <input
              id="profile-username"
              ref={firstField}
              className="form-input"
              dir="auto"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={50}
              autoComplete="username"
              disabled={isSaving}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="profile-email">{t.emailAddress}</label>
            <input
              id="profile-email"
              type="email"
              className="form-input"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={100}
              autoComplete="email"
              disabled={isSaving}
            />
          </div>

          {error && (
            <p role="alert" className="alert-error" style={{ marginBottom: '14px' }}>
              {error}
            </p>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={isSaving}>
              {t.cancel}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isSaving}>
              <Save size={14} /> {isSaving ? t.saving : t.saveChanges}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
