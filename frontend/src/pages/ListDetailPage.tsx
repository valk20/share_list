import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, GitFork, Lock, Globe, Heart, Pencil, Trash2, Save, X } from 'lucide-react';
import { createLogger } from '../utils/logger';
import { useAuth } from '../context/AuthContext';
import { getListById, updateList, deleteList, forkList, type ListDetail } from '../services/listService';
import { getListLikes, toggleLike } from '../services/socialService';
import { ApiError, describeError } from '../services/apiClient';
import { LIST_CATEGORIES, categoryLabel } from '../constants/categories';
import { ChecklistItems, type ChecklistTask } from '../components/list/ChecklistItems';
import { CommentsSection } from '../components/list/CommentsSection';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

const listLogger = createLogger('ListDetailView');

export const ListDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, token, isLoading: authLoading } = useAuth();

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

    // Promise.allSettled: the list is required, but the page still works if the
    // likes endpoint fails (e.g. it is not built on the backend yet)
    Promise.allSettled([getListById(id, token), getListLikes(id)]).then(([listResult, likesResult]) => {
      if (ignore) return;

      if (listResult.status === 'rejected') {
        const err = listResult.reason;
        listLogger.error('Failed to load list', { listId: id, error: String(err) });
        setLoadError(
          err instanceof ApiError && err.status === 404
            ? 'This list does not exist or is private.'
            : describeError(err, 'Could not load this list.')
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
  }, [id, token, authLoading, user]);

  const isOwner = Boolean(user && list && user.id === list.owner_id);

  const handleLike = async () => {
    if (!token || !list) {
      navigate('/login', { state: { from: { pathname: `/lists/${id}` } } });
      return;
    }
    setActionError(null);
    setIsLiking(true);
    try {
      const result = await toggleLike(list.id, token);
      setHasLiked(result.liked);
      setLikesCount(result.likes_count);
    } catch (err) {
      setActionError(describeError(err, 'Could not update the like.'));
    } finally {
      setIsLiking(false);
    }
  };

  const handleFork = async () => {
    if (!token || !list) {
      navigate('/login', { state: { from: { pathname: `/lists/${id}` } } });
      return;
    }
    setActionError(null);
    setIsForking(true);
    try {
      const result = await forkList(list.id, token);
      listLogger.info('List forked', { sourceListId: list.id, newListId: result.newListId });
      navigate(`/lists/${result.newListId}`);
    } catch (err) {
      setActionError(describeError(err, 'Could not fork this list.'));
    } finally {
      setIsForking(false);
    }
  };

  const startEdit = () => {
    if (!list) return;
    setEditTitle(list.title);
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
      setActionError('Title cannot be empty.');
      return;
    }
    setActionError(null);
    setIsSaving(true);
    try {
      await updateList(list.id, { title, category: editCategory, is_public: editPublic }, token);
      setList({ ...list, title, category: editCategory, is_public: editPublic });
      setIsEditing(false);
    } catch (err) {
      setActionError(describeError(err, 'Could not save the changes.'));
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
      navigate('/profile', { replace: true });
    } catch (err) {
      setDeleteError(describeError(err, 'Could not delete this list.'));
      setIsDeleting(false);
    }
  };

  const backLink = (
    <Link
      to="/feed"
      className="btn btn-ghost btn-sm"
      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '20px' }}
    >
      <ArrowLeft size={16} /> Back to Public Feed
    </Link>
  );

  if (isLoading || loadError || !list) {
    return (
      <div style={{ maxWidth: '840px', margin: '0 auto', padding: '32px 20px' }}>
        {backLink}
        <div
          className="glass-panel"
          style={{ padding: '32px', textAlign: 'center', color: loadError ? 'var(--danger-text)' : 'var(--text-muted)' }}
        >
          {loadError ?? 'Loading list...'}
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '840px', margin: '0 auto', padding: '32px 20px' }}>
      {backLink}

      <div className="glass-panel" style={{ padding: '32px' }}>
        {/* Header */}
        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="inset-panel" style={{ marginBottom: '20px' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="edit-title">List Title</label>
              <input id="edit-title" className="form-input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={150} />
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <div className="form-group" style={{ margin: 0, flex: '1 1 180px' }}>
                <label className="form-label" htmlFor="edit-category">Category</label>
                <select id="edit-category" className="form-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value)}>
                  {LIST_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ margin: 0, flex: '1 1 180px' }}>
                <span className="form-label">Visibility</span>
                <div style={{ display: 'flex', gap: '8px', height: '42px' }}>
                  <button type="button" className={`btn btn-sm ${editPublic ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setEditPublic(true)} style={{ flex: 1 }}>
                    <Globe size={14} /> Public
                  </button>
                  <button type="button" className={`btn btn-sm ${!editPublic ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setEditPublic(false)} style={{ flex: 1 }}>
                    <Lock size={14} /> Private
                  </button>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsEditing(false)} disabled={isSaving}>
                <X size={14} /> Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={isSaving}>
                <Save size={14} /> {isSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                <span className="badge badge-info">{categoryLabel(list.category)}</span>
                {!list.is_public && (
                  <span className="badge" style={{ border: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <Lock size={12} /> Private
                  </span>
                )}
                <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>Owner: @{list.owner_username}</span>
                {list.forked_from_id && (
                  <Link
                    to={`/lists/${list.forked_from_id}`}
                    style={{ fontSize: '0.8rem', color: 'var(--text-dim)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <GitFork size={12} /> Forked from #{list.forked_from_id}
                  </Link>
                )}
              </div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1.3, wordBreak: 'break-word' }}>{list.title}</h1>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${hasLiked ? 'btn-primary' : 'btn-secondary'}`}
                onClick={handleLike}
                disabled={isLiking}
                aria-pressed={hasLiked}
                title={hasLiked ? 'Unlike' : 'Like'}
              >
                <Heart size={14} fill={hasLiked ? 'currentColor' : 'none'} /> {likesCount ?? '–'}
              </button>
              {!isOwner && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleFork} disabled={isForking}>
                  <GitFork size={14} /> {isForking ? 'Forking...' : 'Fork'}
                </button>
              )}
              {isOwner && (
                <>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={startEdit}>
                    <Pencil size={14} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      setDeleteError(null);
                      setShowDelete(true);
                    }}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {actionError && (
          <p role="alert" className="alert-error" style={{ marginBottom: '16px' }}>
            {actionError}
          </p>
        )}

        <ChecklistItems listId={list.id} tasks={tasks} setTasks={setTasks} canEdit={isOwner} token={token} onError={setActionError} />
      </div>

      <CommentsSection listId={list.id} listOwnerId={list.owner_id} />

      <ConfirmDialog
        open={showDelete}
        title="Delete this list?"
        confirmLabel="Delete list"
        isWorking={isDeleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      >
        <strong style={{ color: 'var(--text-main)' }}>"{list.title}"</strong> and its {tasks.length} items, likes and comments will be
        permanently deleted. This cannot be undone.
      </ConfirmDialog>
    </div>
  );
};
