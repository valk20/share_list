import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { getComments, addComment, deleteComment, type ListComment } from '../../services/socialService';
import { fmt, formatDate, errorText } from '../../i18n/format';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { SkeletonRows } from '../common/Skeleton';

interface CommentsSectionProps {
  listId: number;
  listOwnerId: number;
}

const MAX_COMMENT = 1000;

export const CommentsSection: React.FC<CommentsSectionProps> = ({ listId, listOwnerId }) => {
  const { user, token } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [comments, setComments] = useState<ListComment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ListComment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    // Send the token: the backend only shows comments of a private list to its owner
    getComments(listId, token)
      .then((data) => {
        if (!ignore) setComments(data);
      })
      .catch((err) => {
        if (!ignore) setLoadError(errorText(err, t, t.errCommentsLoad));
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });
    return () => {
      ignore = true;
    };
    // t is left out on purpose: switching language should not reload the comments
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listId, token]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || !token || !user) return;
    setPostError(null);
    setIsPosting(true);
    try {
      const created = await addComment(listId, content, token);
      // The POST response has no username, so fill it in from the logged-in user
      setComments((prev) => [
        ...prev,
        {
          id: created.id,
          content: created.content ?? content,
          created_at: created.created_at ?? new Date().toISOString(),
          user_id: created.user_id ?? user.id,
          username: created.username ?? user.username,
        },
      ]);
      setText('');
      showToast(t.toastCommentPosted);
    } catch (err) {
      setPostError(errorText(err, t, t.errCommentPost));
    } finally {
      setIsPosting(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || !token) return;
    setDeleteError(null);
    setIsDeleting(true);
    try {
      await deleteComment(toDelete.id, token);
      setComments((prev) => prev.filter((c) => c.id !== toDelete.id));
      setToDelete(null);
      showToast(t.toastCommentDeleted);
    } catch (err) {
      setDeleteError(errorText(err, t, t.errCommentDelete));
    } finally {
      setIsDeleting(false);
    }
  };

  // The comment author OR the list owner may delete a comment
  const canDelete = (c: ListComment) => Boolean(user && (user.id === c.user_id || user.id === listOwnerId));

  return (
    <section className="glass-panel" style={{ padding: '24px', marginTop: '20px' }} aria-labelledby="comments-title">
      <h2 id="comments-title" className="section-title">
        <MessageCircle size={18} color="var(--accent-primary)" /> {fmt(t.commentsTitle, { n: comments.length })}
      </h2>

      {isLoading && <SkeletonRows count={2} />}
      {!isLoading && loadError && <p className="muted-text">{loadError}</p>}
      {!isLoading && !loadError && comments.length === 0 && <p className="muted-text">{t.noComments}</p>}

      <ul className="item-list">
        {comments.map((c) => (
          <li key={c.id} className="comment-row">
            <div className="comment-head">
              <span>
                {/* <bdi> isolates each part, so an English name next to a Hebrew date does not get mixed up */}
                <Link to={`/users/${c.user_id}`} className="comment-author"><bdi>@{c.username}</bdi></Link>
                <time dateTime={c.created_at} className="comment-date"><bdi>{formatDate(c.created_at, t.locale)}</bdi></time>
              </span>
              {canDelete(c) && (
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label={t.deleteComment}
                  onClick={() => {
                    setDeleteError(null);
                    setToDelete(c);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            {/* dir="auto": a Hebrew comment on an English page (or the opposite) still reads correctly */}
            <p dir="auto" className="comment-body">{c.content}</p>
          </li>
        ))}
      </ul>

      {user ? (
        !loadError && (
          <form onSubmit={handlePost} style={{ marginTop: '14px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <textarea
                className="form-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  // Ctrl/Cmd + Enter posts; plain Enter makes a new line
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handlePost(e);
                }}
                placeholder={t.commentPlaceholder}
                aria-label={t.commentPlaceholder}
                maxLength={MAX_COMMENT}
                rows={2}
                dir="auto"
                disabled={isPosting}
                style={{ resize: 'vertical', minHeight: '44px' }}
              />
              <button type="submit" className="btn btn-primary" disabled={isPosting || !text.trim()}>
                <Send size={15} className="flip-rtl" /> {isPosting ? t.posting : t.post}
              </button>
            </div>
            {text.length > MAX_COMMENT * 0.8 && (
              <p className="muted-text" style={{ fontSize: '0.75rem', marginTop: '4px' }}>
                {fmt(t.charsLeft, { n: MAX_COMMENT - text.length })}
              </p>
            )}
            {postError && (
              <p role="alert" className="alert-error" style={{ marginTop: '10px' }}>
                {postError}
              </p>
            )}
          </form>
        )
      ) : (
        <p className="muted-text" style={{ marginTop: '14px' }}>
          <Link to="/login">{t.signInToComment}</Link>
        </p>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={t.deleteCommentTitle}
        confirmLabel={t.deleteComment}
        isWorking={isDeleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        {t.deleteCommentBody}
      </ConfirmDialog>
    </section>
  );
};
