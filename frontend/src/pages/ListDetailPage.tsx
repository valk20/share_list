import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Circle, GitFork, Lock } from 'lucide-react';
import { createLogger } from '../utils/logger';
import { useAuth } from '../context/AuthContext';
import { getListById, type ListDetail } from '../services/listService';
import { ApiError } from '../services/apiClient';
import { categoryLabel } from '../constants/categories';

const listLogger = createLogger('ListDetailView');

interface ChecklistTask {
  id: number;
  title: string;
  isCompleted: boolean;
}

export const ListDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { token, isLoading: authLoading } = useAuth();

  const [list, setList] = useState<ListDetail | null>(null);
  const [tasks, setTasks] = useState<ChecklistTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Wait until AuthContext has restored the token, otherwise a private list
    // would be requested without it and come back 404
    if (!id || authLoading) return;

    let ignore = false;
    setIsLoading(true);
    setError(null);

    getListById(id, token)
      .then((data) => {
        if (ignore) return;
        setList(data);
        // Convert backend shape (snake_case, 0/1) into the UI shape (camelCase, boolean)
        setTasks(data.items.map((item) => ({ id: item.id, title: item.title, isCompleted: Boolean(item.is_completed) })));
      })
      .catch((err: unknown) => {
        if (ignore) return;
        listLogger.error('Failed to load list', { listId: id, error: String(err) });
        if (err instanceof ApiError && err.status === 404) {
          setError('This list does not exist or is private.');
        } else {
          setError(err instanceof Error ? err.message : 'Could not load this list.');
        }
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [id, token, authLoading]);

  // NOTE: the backend has no "toggle item" endpoint yet (PATCH /items/:id/toggle is
  // still on the roadmap), so this only changes the screen and is lost on refresh.
  const toggleTask = (taskId: number) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const nextState = !t.isCompleted;
          listLogger.info('Checklist item completion toggled (local only)', {
            listId: id,
            itemId: taskId,
            newState: nextState ? 'completed' : 'pending',
          });
          return { ...t, isCompleted: nextState };
        }
        return t;
      })
    );
  };

  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const progressPercent = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;

  const backLink = (
    <Link
      to="/feed"
      className="btn btn-ghost btn-sm"
      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '20px' }}
    >
      <ArrowLeft size={16} /> Back to Public Feed
    </Link>
  );

  if (isLoading || error || !list) {
    return (
      <div style={{ maxWidth: '840px', margin: '0 auto', padding: '32px 20px' }}>
        {backLink}
        <div className="glass-panel" style={{ padding: '32px', textAlign: 'center', color: error ? '#fb7185' : 'var(--text-muted)' }}>
          {error ?? 'Loading list...'}
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '840px', margin: '0 auto', padding: '32px 20px' }}>
      {backLink}

      <div className="glass-panel" style={{ padding: '32px' }}>
        {/* Header */}
        <div style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-info">{categoryLabel(list.category)}</span>
            {!list.is_public && (
              <span className="badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Lock size={12} /> Private
              </span>
            )}
            <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>Owner: @{list.owner_username}</span>
            {list.forked_from_id && (
              <Link to={`/lists/${list.forked_from_id}`} style={{ fontSize: '0.8rem', color: 'var(--text-dim)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <GitFork size={12} /> Forked from #{list.forked_from_id}
              </Link>
            )}
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1.3 }}>{list.title}</h1>
        </div>

        {/* Progress bar */}
        <div style={{ marginBottom: '28px', background: 'rgba(15, 23, 42, 0.6)', padding: '16px', borderRadius: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.825rem', marginBottom: '8px' }}>
            <span style={{ color: 'var(--text-muted)' }}>Progress: {completedCount} of {tasks.length} tasks</span>
            <span style={{ fontWeight: 700, color: '#38bdf8' }}>{progressPercent}%</span>
          </div>
          <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '999px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${progressPercent}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #6366f1, #06b6d4)',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '8px' }}>
            Checking items is not saved yet (backend endpoint coming soon).
          </p>
        </div>

        {/* Checklist Item Rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {tasks.length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>This list has no items yet.</p>
          )}
          {tasks.map((task) => (
            <div
              key={task.id}
              onClick={() => toggleTask(task.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                backgroundColor: task.isCompleted ? 'rgba(16, 185, 129, 0.06)' : 'rgba(15, 23, 42, 0.7)',
                border: '1px solid',
                borderColor: task.isCompleted ? 'rgba(16, 185, 129, 0.25)' : 'var(--border-subtle)',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {task.isCompleted ? (
                <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0 }} />
              ) : (
                <Circle size={18} color="#64748b" style={{ flexShrink: 0 }} />
              )}
              <span
                style={{
                  fontSize: '0.9rem',
                  color: task.isCompleted ? 'var(--text-muted)' : '#f8fafc',
                  textDecoration: task.isCompleted ? 'line-through' : 'none',
                }}
              >
                {task.title}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
