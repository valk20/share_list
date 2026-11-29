import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LogOut,
  PlusCircle,
  ListFilter,
  Lock,
  Globe,
  Trash2,
  AlertTriangle,
  UserX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getMyLists, deleteList, type MyList } from '../services/listService';
import { ApiError, describeError } from '../services/apiClient';
import { categoryLabel } from '../constants/categories';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DeleteAccountDialog } from '../components/profile/DeleteAccountDialog';

export const ProfilePage: React.FC = () => {
  const { user, token, logout, isAuthenticated, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [myLists, setMyLists] = useState<MyList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Delete one list (popup)
  const [listToDelete, setListToDelete] = useState<MyList | null>(null);
  const [isDeletingList, setIsDeletingList] = useState(false);
  const [deleteListError, setDeleteListError] = useState<string | null>(null);

  // Delete account: step 1 = the button below, step 2 = this popup
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);

  // Load my lists from GET /lists/mylists (needs the token)
  useEffect(() => {
    if (!token) return;
    let ignore = false;
    setIsLoading(true);
    setError(null);

    getMyLists(token)
      .then((data) => {
        if (!ignore) setMyLists(data);
      })
      .catch((err: unknown) => {
        if (ignore) return;
        if (err instanceof ApiError && err.status === 401) {
          // Token expired while browsing: sign out and go to login
          logout();
          navigate('/login');
          return;
        }
        setError(err instanceof Error ? err.message : 'Could not load your lists.');
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // While the saved login is still being checked, don't flash "Sign In Required"
  if (authLoading) {
    return <p style={{ textAlign: 'center', padding: '80px 20px', color: 'var(--text-muted)' }}>Loading...</p>;
  }

  if (!isAuthenticated || !user) {
    return (
      <div style={{ maxWidth: '480px', margin: '80px auto', padding: '0 20px', textAlign: 'center' }}>
        <div className="glass-panel" style={{ padding: '36px' }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '8px' }}>Sign In Required</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
            Please log in to view your dashboard and saved checklists.
          </p>
          <Link to="/login" className="btn btn-primary" style={{ width: '100%', textDecoration: 'none' }}>
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const confirmDeleteList = async () => {
    if (!listToDelete || !token) return;
    setDeleteListError(null);
    setIsDeletingList(true);
    try {
      await deleteList(listToDelete.id, token);
      // Remove it from the screen without reloading everything
      setMyLists((prev) => prev.filter((l) => l.id !== listToDelete.id));
      setListToDelete(null);
    } catch (err) {
      setDeleteListError(describeError(err, 'Could not delete the list.'));
    } finally {
      setIsDeletingList(false);
    }
  };

  // Stats are computed from the real lists returned by the API
  const createdCount = myLists.filter((l) => !l.forked_from_id).length;
  const forkedCount = myLists.filter((l) => l.forked_from_id).length;
  const totalItems = myLists.reduce((sum, l) => sum + Number(l.items_count), 0);

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '32px 20px' }}>
      {/* Profile Header Card */}
      <div className="glass-panel" style={{ padding: '32px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #6366f1 0%, #06b6d4 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.6rem',
                fontWeight: 800,
                color: '#ffffff',
                boxShadow: '0 0 20px rgba(99, 102, 241, 0.4)',
              }}
            >
              {user.username[0].toUpperCase()}
            </div>
            <div>
              <h1 style={{ fontSize: '1.4rem', fontWeight: 800 }}>{user.username}</h1>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{user.email}</p>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                User ID: #{user.id}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <Link to="/create" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
              <PlusCircle size={14} /> New List
            </Link>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
              style={{ color: '#fb7185' }}
            >
              <LogOut size={14} /> Log Out
            </button>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
          <div className="progress-text" style={{ fontSize: '1.6rem', fontWeight: 800 }}>{createdCount}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Lists Created</div>
        </div>
        <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#10b981' }}>{forkedCount}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Lists Cloned / Forked</div>
        </div>
        <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#c084fc' }}>{totalItems}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Total Checklist Items</div>
        </div>
      </div>

      {/* My Lists Section */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ListFilter size={18} color="#6366f1" /> My Checklists
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {isLoading && <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading your lists...</p>}
          {!isLoading && error && <p className="alert-error">{error}</p>}
          {!isLoading && !error && myLists.length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              You have no lists yet. <Link to="/create">Create your first one</Link>.
            </p>
          )}

          {!isLoading &&
            !error &&
            myLists.map((list) => (
              <div key={list.id} className="checklist-row" style={{ padding: '14px 18px', justifyContent: 'space-between' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--row-text)', wordBreak: 'break-word' }}>{list.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {list.is_public ? <Globe size={12} /> : <Lock size={12} />}
                    {list.is_public ? 'Public' : 'Private'} • {categoryLabel(list.category)} •{' '}
                    {list.forked_from_id ? `Forked from #${list.forked_from_id}` : 'Created by you'} • {list.items_count} items
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <Link to={`/lists/${list.id}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                    Open Checklist
                  </Link>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete list ${list.title}`}
                    title="Delete list"
                    onClick={() => {
                      setDeleteListError(null);
                      setListToDelete(list);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* Danger zone: delete account (step 1 of 2) */}
      <div className="glass-panel danger-zone" style={{ padding: '24px', marginTop: '24px' }}>
        <h2 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger-text)', marginBottom: '6px' }}>
          <AlertTriangle size={18} /> Danger Zone
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '560px' }}>
            Delete your account and all your lists, items, comments and likes. You will be asked to confirm.
          </p>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setShowDeleteAccount(true)}>
            <UserX size={15} /> Delete Account
          </button>
        </div>
      </div>

      {/* Step 2: popup with summary + type "confirm" */}
      <DeleteAccountDialog open={showDeleteAccount} onClose={() => setShowDeleteAccount(false)} myLists={myLists} />

      <ConfirmDialog
        open={listToDelete !== null}
        title="Delete this list?"
        confirmLabel="Delete list"
        isWorking={isDeletingList}
        error={deleteListError}
        onConfirm={confirmDeleteList}
        onCancel={() => setListToDelete(null)}
      >
        <strong style={{ color: 'var(--text-main)' }}>"{listToDelete?.title}"</strong> and its {listToDelete?.items_count} items,
        likes and comments will be permanently deleted. This cannot be undone.
      </ConfirmDialog>
    </div>
  );
};
