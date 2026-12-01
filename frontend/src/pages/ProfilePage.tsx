import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, PlusCircle, Lock, Globe, Trash2, AlertTriangle, UserX, Pencil, Heart, ListChecks, GitFork } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { getMyLists, deleteList, type MyList, type FeedList } from '../services/listService';
import { getCurrentUser, getMyLikedLists } from '../services/userService';
import { ApiError } from '../services/apiClient';
import { categoryLabel } from '../constants/categories';
import { fmt, plural, formatDate, errorText } from '../i18n/format';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { SkeletonRows } from '../components/common/Skeleton';
import { DeleteAccountDialog } from '../components/profile/DeleteAccountDialog';
import { EditProfileDialog } from '../components/profile/EditProfileDialog';

type Tab = 'mine' | 'liked';
type Visibility = 'all' | 'public' | 'private';

export const ProfilePage: React.FC = () => {
  const { user, token, logout, isAuthenticated, isLoading: authLoading } = useAuth();
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('mine');
  const [visibility, setVisibility] = useState<Visibility>('all');

  const [myLists, setMyLists] = useState<MyList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Liked lists load the first time the tab is opened
  const [liked, setLiked] = useState<FeedList[] | null>(null);
  const [likedError, setLikedError] = useState<string | null>(null);

  const [listToDelete, setListToDelete] = useState<MyList | null>(null);
  const [isDeletingList, setIsDeletingList] = useState(false);
  const [deleteListError, setDeleteListError] = useState<string | null>(null);

  // Delete account: step 1 = the button below, step 2 = this popup
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);

  // Load my lists (GET /lists/mylists) and my join date (GET /users/me)
  useEffect(() => {
    if (!token) return;
    let ignore = false;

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
        setError(errorText(err, t, t.errMyListsLoad));
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    getCurrentUser(token)
      .then((profile) => {
        if (!ignore) setMemberSince(profile.created_at);
      })
      .catch(() => {
        /* the date is optional */
      });

    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (tab !== 'liked' || liked !== null || !token) return;
    getMyLikedLists(token)
      .then(setLiked)
      .catch((err) => {
        setLiked([]);
        setLikedError(errorText(err, t, t.errLikedLoad));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, token]);

  // While the saved login is still being checked, don't flash "Sign In Required"
  if (authLoading) {
    return <p className="page-loading">{t.loading}</p>;
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="page page-auth-gate">
        <div className="glass-panel empty-state">
          <h1 className="empty-title">{t.signInRequired}</h1>
          <p className="muted-text">{t.signInToProfile}</p>
          <Link to="/login" state={{ from: { pathname: '/profile' } }} className="btn btn-primary">
            {t.goToSignIn}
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
      showToast(t.toastListDeleted);
    } catch (err) {
      setDeleteListError(errorText(err, t, t.errListDelete));
    } finally {
      setIsDeletingList(false);
    }
  };

  // Stats are computed from the real lists returned by the API
  const publicCount = myLists.filter((l) => l.is_public).length;
  const totalItems = myLists.reduce((sum, l) => sum + Number(l.items_count), 0);
  const shownLists = myLists.filter((l) =>
    visibility === 'all' ? true : visibility === 'public' ? Boolean(l.is_public) : !l.is_public
  );

  return (
    <div className="page page-medium">
      {/* Profile header */}
      <section className="glass-panel profile-header">
        <div className="profile-identity">
          <div className="avatar avatar-lg" aria-hidden="true">
            {user.username[0].toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 className="page-title" dir="auto">{user.username}</h1>
            <p className="muted-text">{user.email}</p>
            {memberSince && <p className="muted-text small">{fmt(t.memberSince, { date: formatDate(memberSince, t.locale) })}</p>}
          </div>
        </div>

        <div className="action-row">
          <Link to="/create" className="btn btn-primary btn-sm">
            <PlusCircle size={14} /> {t.newList}
          </Link>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowEditProfile(true)}>
            <Pencil size={14} /> {t.editProfile}
          </button>
          <button type="button" className="btn btn-secondary btn-sm danger-text" onClick={handleLogout}>
            <LogOut size={14} className="flip-rtl" /> {t.logOut}
          </button>
        </div>
      </section>

      {/* Stats */}
      <dl className="stat-row">
        <div className="glass-panel stat">
          <dt>{t.statLists}</dt>
          <dd>{myLists.length}</dd>
        </div>
        <div className="glass-panel stat">
          <dt>{t.statPublic}</dt>
          <dd>{publicCount}</dd>
        </div>
        <div className="glass-panel stat">
          <dt>{t.statItems}</dt>
          <dd>{totalItems}</dd>
        </div>
      </dl>

      {/* Lists */}
      <section className="glass-panel" style={{ padding: '24px' }}>
        <div className="tabs" role="tablist" aria-label={t.myListsTabs}>
          <button type="button" role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'active' : ''} onClick={() => setTab('mine')}>
            <ListChecks size={16} /> {t.tabMyLists}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'liked'} className={tab === 'liked' ? 'active' : ''} onClick={() => setTab('liked')}>
            <Heart size={16} /> {t.tabLiked}
          </button>
        </div>

        {tab === 'mine' && (
          <div role="tabpanel">
            {myLists.length > 0 && (
              <div className="chip-scroll" role="group" aria-label={t.fieldVisibility} style={{ marginBottom: '14px' }}>
                {(['all', 'public', 'private'] as const).map((v) => (
                  <button key={v} type="button" className={`filter-chip ${visibility === v ? 'active' : ''}`} aria-pressed={visibility === v} onClick={() => setVisibility(v)}>
                    {v === 'all' ? t.catAll : v === 'public' ? t.public : t.private}
                  </button>
                ))}
              </div>
            )}

            {isLoading && <SkeletonRows count={3} />}
            {!isLoading && error && <p className="alert-error">{error}</p>}
            {!isLoading && !error && myLists.length === 0 && (
              <div className="empty-state compact">
                <p className="empty-title">{t.noMyLists}</p>
                <Link to="/create" className="btn btn-primary btn-sm">
                  <PlusCircle size={14} /> {t.createFirstList}
                </Link>
              </div>
            )}
            {!isLoading && !error && myLists.length > 0 && shownLists.length === 0 && <p className="empty-hint">{t.noListsInFilter}</p>}

            <ul className="item-list">
              {shownLists.map((list) => {
                const total = Number(list.items_count);
                const hasProgress = typeof list.completed_count === 'number' && total > 0;
                const percent = hasProgress ? Math.round(((list.completed_count as number) / total) * 100) : 0;
                return (
                  <li key={list.id} className="checklist-row my-list-row">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <Link to={`/lists/${list.id}`} className="row-link" dir="auto">
                        {list.title}
                      </Link>
                      <div className="meta-row small">
                        {list.is_public ? <Globe size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
                        <span>{list.is_public ? t.public : t.private}</span>
                        <span>{categoryLabel(list.category, language)}</span>
                        <span>{plural(total, t.itemOne, t.itemMany)}</span>
                        {list.forked_from_id && (
                          <span>
                            <GitFork size={12} aria-hidden="true" /> {t.forked}
                          </span>
                        )}
                      </div>
                      {/* Shown once the backend sends completed_count (see backend to-do) */}
                      {hasProgress && (
                        <div className="progress-track thin" aria-label={fmt(t.progressPercent, { n: percent })}>
                          <div className="progress-fill" style={{ width: `${percent}%` }} />
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={fmt(t.deleteListNamed, { title: list.title })}
                      title={t.deleteList}
                      onClick={() => {
                        setDeleteListError(null);
                        setListToDelete(list);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {tab === 'liked' && (
          <div role="tabpanel">
            {liked === null && <SkeletonRows count={3} />}
            {likedError && <p className="muted-text">{likedError}</p>}
            {liked !== null && !likedError && liked.length === 0 && (
              <div className="empty-state compact">
                <p className="empty-title">{t.noLiked}</p>
                <Link to="/feed" className="btn btn-secondary btn-sm">{t.browseFeed}</Link>
              </div>
            )}
            <ul className="item-list">
              {(liked ?? []).map((list) => (
                <li key={list.id} className="checklist-row my-list-row">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Link to={`/lists/${list.id}`} className="row-link" dir="auto">
                      {list.title}
                    </Link>
                    <div className="meta-row small">
                      <bdi>@{list.owner_username}</bdi>
                      <span>{categoryLabel(list.category, language)}</span>
                      <span>{plural(Number(list.items_count), t.itemOne, t.itemMany)}</span>
                    </div>
                  </div>
                  <Heart size={16} fill="currentColor" className="liked-heart" aria-hidden="true" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Danger zone: delete account (step 1 of 2) */}
      <section className="glass-panel danger-zone" style={{ padding: '24px', marginTop: '24px' }}>
        <h2 className="section-title danger-text">
          <AlertTriangle size={18} /> {t.dangerZone}
        </h2>
        <div className="danger-body">
          <p className="muted-text">{t.dangerZoneText}</p>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setShowDeleteAccount(true)}>
            <UserX size={15} /> {t.deleteAccount}
          </button>
        </div>
      </section>

      {/* Step 2: popup with summary + type "confirm" */}
      <DeleteAccountDialog open={showDeleteAccount} onClose={() => setShowDeleteAccount(false)} myLists={myLists} />
      <EditProfileDialog open={showEditProfile} onClose={() => setShowEditProfile(false)} />

      <ConfirmDialog
        open={listToDelete !== null}
        title={t.deleteListTitle}
        confirmLabel={t.deleteList}
        isWorking={isDeletingList}
        error={deleteListError}
        onConfirm={confirmDeleteList}
        onCancel={() => setListToDelete(null)}
      >
        {fmt(t.deleteListBody, {
          title: listToDelete?.title ?? '',
          items: plural(Number(listToDelete?.items_count ?? 0), t.itemOne, t.itemMany),
        })}
      </ConfirmDialog>
    </div>
  );
};
