import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getComments, addComment, deleteComment, type ListComment } from '../../services/socialService';
import { describeError } from '../../services/apiClient';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface CommentsSectionProps {
  listId: number;
  listOwnerId: number;
}

export const CommentsSection: React.FC<CommentsSectionProps> = ({ listId, listOwnerId }) => {
  const { user, token } = useAuth();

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
    getComments(listId)
      .then((data) => {
        if (!ignore) setComments(data);
      })
      .catch((err) => {
        if (!ignore) setLoadError(describeError(err, 'Could not load comments.'));
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [listId]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || !token || !user) return;
    setPostError(null);
    setIsPosting(true);
    try {
      const created = await addComment(listId, content, token);
      // The POST response may not include the username, so fill it in from the logged-in user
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
    } catch (err) {
      setPostError(describeError(err, 'Could not post the comment.'));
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
    } catch (err) {
      setDeleteError(describeError(err, 'Could not delete the comment.'));
    } finally {
      setIsDeleting(false);
    }
  };

  // The comment author OR the list owner may delete a comment
  const canDelete = (c: ListComment) => Boolean(user && (user.id === c.user_id || user.id === listOwnerId));

  return (
    <section className="glass-panel" style={{ padding: '24px', marginTop: '20px' }}>
      <h2 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
        <MessageCircle size={18} color="var(--accent-primary)" /> Comments ({comments.length})
      </h2>

      {isLoading && <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading comments...</p>}
      {!isLoading && loadError && <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{loadError}</p>}
      {!isLoading && !loadError && comments.length === 0 && (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No comments yet. Be the first!</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {comments.map((c) => (
          <div key={c.id} className="comment-row">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '4px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}>
                @{c.username}
                <span style={{ fontWeight: 400, color: 'var(--text-dim)', marginInlineStart: '8px' }}>
                  {new Date(c.created_at).toLocaleString()}
                </span>
              </span>
              {canDelete(c) && (
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label="Delete comment"
                  onClick={() => {
                    setDeleteError(null);
                    setToDelete(c);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--row-text)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{c.content}</p>
          </div>
        ))}
      </div>

      {user ? (
        !loadError && (
          <form onSubmit={handlePost} style={{ marginTop: '14px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                className="form-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a comment..."
                maxLength={1000}
                disabled={isPosting}
              />
              <button type="submit" className="btn btn-primary" disabled={isPosting || !text.trim()}>
                <Send size={15} /> {isPosting ? 'Posting...' : 'Post'}
              </button>
            </div>
            {postError && (
              <p role="alert" className="alert-error" style={{ marginTop: '10px' }}>
                {postError}
              </p>
            )}
          </form>
        )
      ) : (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '14px' }}>
          <Link to="/login">Sign in</Link> to leave a comment.
        </p>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete comment?"
        confirmLabel="Delete comment"
        isWorking={isDeleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        This comment will be permanently removed.
      </ConfirmDialog>
    </section>
  );
};
