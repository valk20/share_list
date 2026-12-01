import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, GitFork, Lock, Globe, Heart, Pencil, Trash2, Save, X, Link2 } from 'lucide-react';
import { createLogger } from '../utils/logger';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { getListById, updateList, deleteList, forkList, type ListDetail } from '../services/listService';
import { getListLikes, toggleLike } from '../services/socialService';
import { ApiError } from '../services/apiClient';
import { LIST_CATEGORIES, categoryLabel } from '../constants/categories';
import { fmt, plural, formatDate, errorText } from '../i18n/format';
import { ChecklistItems, type ChecklistTask } from '../components/list/ChecklistItems';
import { CommentsSection } from '../components/list/CommentsSection';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { SkeletonLine, SkeletonRows } from '../components/common/Skeleton';

const listLogger = createLogger('ListDetailView');

export const ListDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, token, isLoading: authLoading } = useAuth();
  const { t, language } = useLanguage();
  const { showToast } = useToast();

  const [list, setList] = useState<ListDetail | null>(null);
  const [tasks, setTasks] = useState<ChecklistTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Likes
  const [likesCount, setLikesCount] = useState<number | null>(null); // null = unknown
  const [hasLiked, setHasLiked] = useState(false);
  const [isLiking, setIsLiking] = useState(false);

  // Fork
  const [isForking, setIsForking] = useState(false);

  // Edit list
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<string>(LIST_CATEGORIES[0]);
  const [editPublic, setEditPublic] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Delete list
  const [showDelete, setShowDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    // Wait until AuthContext restored the token, otherwise a private list would 404
    if (!id || authLoading) return;

    let ignore = false;
    setIsLoading(true);
    setLoadError(null);

    // Promise.allSettled: the list is required, but the page still works if likes fail
    Promise.allSettled([getListById(id, token), getListLikes(id, token)]).then(([listResult, likesResult]) => {
      if (ignore) return;

      if (listResult.status === 'rejected') {
        const err = listResult.reason;
        listLogger.error('Failed to load list', { listId: id, error: String(err) });
        setLoadError(
          err instanceof ApiError && err.status === 404 && typeof err.data !== 'string'
            ? t.listNotFound
            : errorText(err, t, t.errListLoad)
        );
      } else {
        const data = listResult.value;
        setList(data);
        // Backend shape (snake_case, 0/1) -> UI shape (camelCase, boolean)
        setTasks(data.items.map((item) => ({ id: item.id, title: item.title, isCompleted: Boolean(item.is_completed) })));
      }

      if (likesResult.status === 'fulfilled') {
        setLikesCount(likesResult.value.length);
        setHasLiked(Boolean(user && likesResult.value.some((like) => like.id === user.id)));
      } else {
        setLikesCount(null);
      }

      setIsLoading(false);
    });

    return () => {
      ignore = true;
    };
    // t is left out on purpose: switching language should not reload the list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, token, authLoading, user]);

  const isOwner = Boolean(user && list && user.id === list.owner_id);
  const goToLogin = () => navigate('/login', { state: { from: { pathname: `/lists/${id}` } } });

  const handleLike = async () => {
    if (!token || !list) return goToLogin();
    setActionError(null);
    setIsLiking(true);
    try {
      const result = await toggleLike(list.id, token);
      setHasLiked(result.liked);
      setLikesCount(result.likes_count);
    } catch (err) {
      setActionError(errorText(err, t, t.errLike));
    } finally {
      setIsLiking(false);
    }
  };

  const handleFork = async () => {
    if (!token || !list) return goToLogin();
    setActionError(null);
    setIsForking(true);
    try {
      const result = await forkList(list.id, token);
      listLogger.info('List forked', { sourceListId: list.id, newListId: result.newListId });
      showToast(t.toastForked);
      navigate(`/lists/${result.newListId}`);
    } catch (err) {
      setActionError(errorText(err, t, t.errFork));
    } finally {
      setIsForking(false);
    }
  };

  const handleCopyLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.toastLinkCopied);
    } catch {
      // Clipboard blocked (old browser / http): show the link so it can be copied by hand
      window.prompt(t.copyLinkManual, url);
    }
  };

  const startEdit = () => {
    if (!list) return;
    setEditTitle(list.title);
    setEditDescription(list.description ?? '');
    setEditCategory(list.category ?? LIST_CATEGORIES[0]);
    setEditPublic(Boolean(list.is_public));
    setActionError(null);
    setIsEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !list) return;
    const title = editTitle.trim();
    if (!title) {
      setActionError(t.errTitleRequired);
      return;
    }
    const description = editDescription.trim();
    setActionError(null);
    setIsSaving(true);
    try {
      await updateList(list.id, { title, description, category: editCategory, is_public: editPublic }, token);
      setList({ ...list, title, description, category: editCategory, is_public: editPublic });
      setIsEditing(false);
      showToast(t.toastListSaved);
    } catch (err) {
      setActionError(errorText(err, t, t.errListSave));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !list) return;
    setDeleteError(null);
    setIsDeleting(true);
    try {
      await deleteList(list.id, token);
      listLogger.info('List deleted', { listId: list.id });
      showToast(t.toastListDeleted);
      navigate('/profile', { replace: true });
    } catch (err) {
      setDeleteError(errorText(err, t, t.errListDelete));
      setIsDeleting(false);
    }
  };

  const backLink = (
    <Link to="/feed" className="btn btn-ghost btn-sm back-link">
      <ArrowLeft size={16} className="flip-rtl" /> {t.backToFeed}
    </Link>
  );

  if (isLoading) {
    return (
      <div className="page page-narrow">
        {backLink}
        <div className="glass-panel" style={{ padding: '32px', display: 'grid', gap: '16px' }} aria-busy="true">
          <SkeletonLine width="120px" height={20} />
          <SkeletonLine width="70%" height={28} />
          <SkeletonLine width="100%" height={48} />
          <SkeletonRows count={4} />
        </div>
      </div>
    );
  }

  if (loadError || !list) {
    return (
      <div className="page page-narrow">
        {backLink}
        <div className="glass-panel empty-state">
          <p className="alert-error">{loadError ?? t.errListLoad}</p>
          <Link to="/feed" className="btn btn-primary">{t.browseFeed}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page page-narrow">
      {backLink}

      <article className="glass-panel" style={{ padding: 'clamp(20px, 4vw, 32px)' }}>
        {/* Header */}
        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="inset-panel" style={{ marginBottom: '20px' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="edit-title">{t.fieldTitle}</label>
              <input id="edit-title" className="form-input" dir="auto" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={150} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="edit-description">
                <span>{t.fieldDescription}</span>
                <span className="optional">{t.optional}</span>
              </label>
              <textarea
                id="edit-description"
                className="form-input"
                dir="auto"
                rows={3}
                maxLength={500}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder={t.descriptionPlaceholder}
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="edit-category">{t.fieldCategory}</label>
                <select id="edit-category" className="form-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value)}>
                  {LIST_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c, language)}
                    </option>
                  ))}
                </select>
              </div>
              <fieldset className="form-group visibility-field">
                <legend className="form-label">{t.fieldVisibility}</legend>
                <div className="segmented">
                  <button type="button" className={editPublic ? 'active' : ''} aria-pressed={editPublic} onClick={() => setEditPublic(true)}>
                    <Globe size={14} /> {t.public}
                  </button>
                  <button type="button" className={!editPublic ? 'active' : ''} aria-pressed={!editPublic} onClick={() => setEditPublic(false)}>
                    <Lock size={14} /> {t.private}
                  </button>
                </div>
              </fieldset>
            </div>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsEditing(false)} disabled={isSaving}>
                <X size={14} /> {t.cancel}
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={isSaving}>
                <Save size={14} /> {isSaving ? t.saving : t.saveChanges}
              </button>
            </div>
          </form>
        ) : (
          <header className="list-header">
            <div style={{ minWidth: 0 }}>
              <div className="meta-row">
                <span className="badge badge-info">{categoryLabel(list.category, language)}</span>
                {!list.is_public && (
                  <span className="badge badge-muted">
                    <Lock size={12} /> {t.private}
                  </span>
                )}
                <span>
                  {t.byAuthor} <Link to={`/users/${list.owner_id}`}><bdi>@{list.owner_username}</bdi></Link>
                </span>
                {list.created_at && <time dateTime={list.created_at}><bdi>{formatDate(list.created_at, t.locale)}</bdi></time>}
                {list.forked_from_id && (
                  <Link to={`/lists/${list.forked_from_id}`} className="meta-link">
                    <GitFork size={12} /> {t.forkedFrom}
                  </Link>
                )}
              </div>
              <h1 className="list-title" dir="auto">{list.title}</h1>
              {list.description && (
                <p className="list-description" dir="auto">{list.description}</p>
              )}
              <p className="muted-text" style={{ fontSize: '0.85rem' }}>
                {plural(tasks.length, t.itemOne, t.itemMany)}
              </p>
            </div>

            <div className="action-row">
              <button
                type="button"
                className={`btn btn-sm ${hasLiked ? 'btn-primary' : 'btn-secondary'}`}
                onClick={handleLike}
                disabled={isLiking}
                aria-pressed={hasLiked}
                aria-label={hasLiked ? t.unlike : t.like}
                title={hasLiked ? t.unlike : t.like}
              >
                <Heart size={14} fill={hasLiked ? 'currentColor' : 'none'} /> {likesCount ?? '–'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyLink}>
                <Link2 size={14} /> {t.copyLink}
              </button>
              {!isOwner && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleFork} disabled={isForking} title={t.forkHint}>
                  <GitFork size={14} /> {isForking ? t.forking : t.fork}
                </button>
              )}
              {isOwner && (
                <>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={startEdit}>
                    <Pencil size={14} /> {t.edit}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      setDeleteError(null);
                      setShowDelete(true);
                    }}
                  >
                    <Trash2 size={14} /> {t.delete}
                  </button>
                </>
              )}
            </div>
          </header>
        )}

        {actionError && (
          <p role="alert" className="alert-error" style={{ marginBottom: '16px' }}>
            {actionError}
          </p>
        )}

        <ChecklistItems listId={list.id} tasks={tasks} setTasks={setTasks} canEdit={isOwner} token={token} onError={setActionError} />

        {!isOwner && tasks.length > 0 && <p className="muted-text hint">{t.forkToTrack}</p>}
      </article>

      <CommentsSection listId={list.id} listOwnerId={list.owner_id} />

      <ConfirmDialog
        open={showDelete}
        title={t.deleteListTitle}
        confirmLabel={t.deleteList}
        isWorking={isDeleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      >
        {fmt(t.deleteListBody, { title: list.title, items: plural(tasks.length, t.itemOne, t.itemMany) })}
      </ConfirmDialog>
    </div>
  );
};
