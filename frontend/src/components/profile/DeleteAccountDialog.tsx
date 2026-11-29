import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getMyStats, deleteMyAccount, type UserStats } from '../../services/userService';
import { describeError } from '../../services/apiClient';
import type { MyList } from '../../services/listService';
import { createLogger } from '../../utils/logger';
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
        // Stats endpoint missing: count what we already know from GET /lists/mylists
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
      navigate('/login', { replace: true });
    } catch (err) {
      setError(describeError(err, 'Could not delete your account.'));
      setIsDeleting(false);
    }
  };

  const show = (n: number | null | undefined) => (n === null || n === undefined ? '–' : n);

  return (
    <ConfirmDialog
      open={open}
      title="Delete your account?"
      confirmLabel="Delete my account"
      requireText="confirm"
      isWorking={isDeleting}
      error={error}
      onConfirm={handleDelete}
      onCancel={onClose}
    >
      <p>
        This will permanently delete the account <strong style={{ color: 'var(--text-main)' }}>@{user?.username}</strong> and
        everything that belongs to it:
      </p>

      {summary ? (
        <ul className="stat-list">
          <li>
            <strong>{show(summary.lists_count)}</strong> lists
          </li>
          <li>
            <strong>{show(summary.items_count)}</strong> checklist items
          </li>
          <li>
            <strong>{show(summary.comments_count)}</strong> comments
          </li>
          <li>
            <strong>{show(summary.likes_count)}</strong> likes
          </li>
        </ul>
      ) : (
        <p style={{ margin: '14px 0' }}>Counting your data...</p>
      )}

      {summary && (summary.comments_count === null || summary.likes_count === null) && (
        <p style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginBottom: '8px' }}>
          – = the server could not count these yet, but they will be deleted too.
        </p>
      )}

      <p style={{ color: 'var(--danger-text)', fontWeight: 600 }}>This cannot be undone.</p>
    </ConfirmDialog>
  );
};
