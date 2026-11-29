import React, { useState } from 'react';
import { CheckCircle2, Circle, Pencil, Trash2, Check, X, PlusCircle } from 'lucide-react';
import { createLogger } from '../../utils/logger';
import { addItem, setItemCompleted, updateItemTitle, deleteItem } from '../../services/itemService';
import { describeError } from '../../services/apiClient';
import { ConfirmDialog } from '../common/ConfirmDialog';

const itemsLogger = createLogger('ChecklistItems');

export interface ChecklistTask {
  id: number;
  title: string;
  isCompleted: boolean;
}

interface ChecklistItemsProps {
  listId: number;
  tasks: ChecklistTask[];
  setTasks: React.Dispatch<React.SetStateAction<ChecklistTask[]>>;
  canEdit: boolean;          // only the owner can change items
  token: string | null;
  onError: (message: string | null) => void;
}

export const ChecklistItems: React.FC<ChecklistItemsProps> = ({ listId, tasks, setTasks, canEdit, token, onError }) => {
  const [newTitle, setNewTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<ChecklistTask | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const progressPercent = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;

  /**
   * "Optimistic update": change the screen immediately so it feels instant,
   * then call the API. If the API fails, put the old value back (rollback).
   */
  const toggleTask = async (task: ChecklistTask) => {
    if (!canEdit || !token || busyId === task.id) return;
    const next = !task.isCompleted;
    onError(null);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isCompleted: next } : t)));
    setBusyId(task.id);
    try {
      await setItemCompleted(task.id, next, token);
      itemsLogger.info('Item completion saved', { listId, itemId: task.id, completed: next });
    } catch (err) {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isCompleted: task.isCompleted } : t)));
      onError(describeError(err, 'Could not update the item.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || !token) return;
    onError(null);
    setIsAdding(true);
    try {
      const created = await addItem(listId, title, token);
      setTasks((prev) => [...prev, { id: created.id, title: created.title, isCompleted: Boolean(created.is_completed) }]);
      setNewTitle('');
    } catch (err) {
      onError(describeError(err, 'Could not add the item.'));
    } finally {
      setIsAdding(false);
    }
  };

  const startEdit = (task: ChecklistTask) => {
    setEditingId(task.id);
    setEditingText(task.title);
  };

  const saveEdit = async (task: ChecklistTask) => {
    const title = editingText.trim();
    if (!token || !title || title === task.title) {
      setEditingId(null);
      return;
    }
    onError(null);
    setBusyId(task.id);
    try {
      await updateItemTitle(task.id, title, token);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, title } : t)));
      setEditingId(null);
    } catch (err) {
      onError(describeError(err, 'Could not rename the item.'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || !token) return;
    setDeleteError(null);
    setBusyId(toDelete.id);
    try {
      await deleteItem(toDelete.id, token);
      setTasks((prev) => prev.filter((t) => t.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setDeleteError(describeError(err, 'Could not delete the item.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      {/* Progress bar */}
      <div className="inset-panel" style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.825rem', marginBottom: '8px' }}>
          <span style={{ color: 'var(--text-muted)' }}>
            Progress: {completedCount} of {tasks.length} tasks
          </span>
          <span className="progress-text">{progressPercent}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
        >
          <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
        {!canEdit && tasks.length > 0 && (
          <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '8px' }}>
            Only the owner can check items. Fork this list to track your own progress.
          </p>
        )}
      </div>

      {/* Item rows */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {tasks.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>This list has no items yet.</p>}

        {tasks.map((task) => {
          const isEditing = editingId === task.id;
          const isBusy = busyId === task.id;
          return (
            <div
              key={task.id}
              className={`checklist-row ${task.isCompleted ? 'done' : ''} ${canEdit && !isEditing ? 'clickable' : ''}`}
              onClick={() => !isEditing && toggleTask(task)}
              style={{ opacity: isBusy ? 0.7 : 1 }}
            >
              {task.isCompleted ? <CheckCircle2 size={18} className="check-icon" /> : <Circle size={18} className="check-icon" />}

              {isEditing ? (
                <input
                  className="form-input"
                  value={editingText}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setEditingText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveEdit(task);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  style={{ padding: '6px 10px' }}
                />
              ) : (
                <span className="row-title">{task.title}</span>
              )}

              {canEdit && (
                // stopPropagation: clicking a button must not also toggle the row
                <div style={{ display: 'flex', gap: '4px' }} onClick={(e) => e.stopPropagation()}>
                  {isEditing ? (
                    <>
                      <button type="button" className="icon-btn" onClick={() => saveEdit(task)} disabled={isBusy} aria-label="Save">
                        <Check size={15} />
                      </button>
                      <button type="button" className="icon-btn" onClick={() => setEditingId(null)} disabled={isBusy} aria-label="Cancel">
                        <X size={15} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="icon-btn" onClick={() => startEdit(task)} disabled={isBusy} aria-label="Rename item">
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => {
                          setDeleteError(null);
                          setToDelete(task);
                        }}
                        disabled={isBusy}
                        aria-label="Delete item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add item */}
      {canEdit && (
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
          <input
            className="form-input"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a new item..."
            disabled={isAdding}
          />
          <button type="submit" className="btn btn-secondary" disabled={isAdding || !newTitle.trim()}>
            <PlusCircle size={15} /> {isAdding ? 'Adding...' : 'Add'}
          </button>
        </form>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete item?"
        confirmLabel="Delete item"
        isWorking={toDelete !== null && busyId === toDelete.id}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        "{toDelete?.title}" will be removed from this list.
      </ConfirmDialog>
    </>
  );
};
