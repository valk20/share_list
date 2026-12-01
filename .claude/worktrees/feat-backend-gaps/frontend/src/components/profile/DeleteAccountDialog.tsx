import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { getMyStats, deleteMyAccount, type UserStats } from '../../services/userService';
import type { MyList } from '../../services/listService';
import { createLogger } from '../../utils/logger';
import { fmt, errorText } from '../../i18n/format';
import { ConfirmDialog } from '../common/ConfirmDialog';

const accountLogger = createLogger('DeleteAccount');

/** Counts shown in the popup. null = the server could not tell us */
type Summary = { [K in keyof UserStats]: number | null };

interface DeleteAccountDialogProps {
  open: boolean;
  onClose: () => void;
  /** Already loaded on the profile page; used as a fallback for the counts */
  myLists: MyList[];
}

/**
 * Step 2 of deleting an account (step 1 is the "Delete account" button):
 * show what will be lost, and only allow deleting after the user types "confirm".
 */
export const DeleteAccountDialog: React.FC<DeleteAccountDialogProps> = ({ open, onClose, myLists }) => {
  const { token, user, logout } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<Summary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the counts every time the popup opens
  useEffect(() => {
    if (!open || !token) return;
    let ignore = false;
    setSummary(null);
    setError(null);

    getMyStats(token)
      .then((stats) => {
        if (!ignore) setSummary(stats);
      })
      .catch((err) => {
        if (ignore) return;
        // Stats unavailable: count what we already know from GET /lists/mylists
        accountLogger.warn('Stats endpoint unavailable, using local counts', { error: String(err) });
        setSummary({
          lists_count: myLists.length,
          items_count: myLists.reduce((sum, l) => sum + Number(l.items_count), 0),
          comments_count: null,
          likes_count: null,
        });
      });

    return () => {
      ignore = true;
    };
  }, [open, token, myLists]);

  const handleDelete = async () => {
    if (!token) return;
    setError(null);
    setIsDeleting(true);
    try {
      await deleteMyAccount(token);
      accountLogger.info('Account deleted', { userId: user?.id });
      logout(); // forget the token: it belongs to a user that no longer exists
      showToast(t.toastAccountDeleted);
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorText(err, t, t.errAccountDelete));
      setIsDeleting(false);
    }
  };

  const show = (n: number | null | undefined) => (n === null || n === undefined ? '–' : n);

  return (
    <ConfirmDialog
      open={open}
      title={t.deleteAccountTitle}
      confirmLabel={t.deleteMyAccount}
      requireText="confirm"
      isWorking={isDeleting}
      error={error}
      onConfirm={handleDelete}
      onCancel={onClose}
    >
      <p>{fmt(t.deleteAccountBody, { username: user?.username ?? '' })}</p>

      {summary ? (
        <ul className="stat-list">
          <li>
            <strong>{show(summary.lists_count)}</strong> {t.statLists}
          </li>
          <li>
            <strong>{show(summary.items_count)}</strong> {t.statItems}
          </li>
          <li>
            <strong>{show(summary.comments_count)}</strong> {t.statComments}
          </li>
          <li>
            <strong>{show(summary.likes_count)}</strong> {t.statLikes}
          </li>
        </ul>
      ) : (
        <p style={{ margin: '14px 0' }}>{t.countingData}</p>
      )}

      {summary && (summary.comments_count === null || summary.likes_count === null) && (
        <p style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginBottom: '8px' }}>{t.countsUnavailable}</p>
      )}

      <p style={{ color: 'var(--danger-text)', fontWeight: 600 }}>{t.cannotUndo}</p>
    </ConfirmDialog>
  );
};
