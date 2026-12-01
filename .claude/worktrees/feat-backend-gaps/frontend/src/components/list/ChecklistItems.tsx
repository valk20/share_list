import React, { useState } from 'react';
import { CheckCircle2, Circle, Pencil, Trash2, Check, X, PlusCircle, EyeOff, Eye } from 'lucide-react';
import { createLogger } from '../../utils/logger';
import { addItem, setItemCompleted, updateItemTitle, deleteItem } from '../../services/itemService';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { fmt, errorText } from '../../i18n/format';
import { ConfirmDialog } from '../common/ConfirmDialog';

const itemsLogger = createLogger('ChecklistItems');

/** Above this many items the bar is drawn smooth instead of one segment per item */
const MAX_SEGMENTS = 40;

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

/**
 * The progress bar is drawn as one segment per item: you can see at a glance
 * how long the list is and which part is done, not only a percentage.
 */
const SegmentedProgress: React.FC<{ tasks: ChecklistTask[] }> = ({ tasks }) => {
  const { t } = useLanguage();
  const done = tasks.filter((task) => task.isCompleted).length;
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="inset-panel progress-panel">
      <div className="progress-head">
        <span>{fmt(t.progressOf, { done, total: tasks.length })}</span>
        <span className="progress-text">{percent}%</span>
      </div>
      <div
        className="segments"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t.progressLabel}
      >
        {tasks.length === 0 || tasks.length > MAX_SEGMENTS ? (
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${percent}%` }} />
          </div>
        ) : (
          tasks.map((task) => <span key={task.id} className={`segment ${task.isCompleted ? 'done' : ''}`} />)
        )}
      </div>
    </div>
  );
};

export const ChecklistItems: React.FC<ChecklistItemsProps> = ({ listId, tasks, setTasks, canEdit, token, onError }) => {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [newTitle, setNewTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<ChecklistTask | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [hideCompleted, setHideCompleted] = useState(false);

  const doneCount = tasks.filter((task) => task.isCompleted).length;
  const visibleTasks = hideCompleted ? tasks.filter((task) => !task.isCompleted) : tasks;

  /**
   * "Optimistic update": change the screen immediately so it feels instant,
   * then call the API. If the API fails, put the old value back (rollback).
   */
  const toggleTask = async (task: ChecklistTask) => {
    if (!canEdit || !token || busyId === task.id) return;
    const next = !task.isCompleted;
    onError(null);
    setTasks((prev) => prev.map((x) => (x.id === task.id ? { ...x, isCompleted: next } : x)));
    setBusyId(task.id);
    try {
      await setItemCompleted(task.id, next, token);
      itemsLogger.info('Item completion saved', { listId, itemId: task.id, completed: next });
    } catch (err) {
      setTasks((prev) => prev.map((x) => (x.id === task.id ? { ...x, isCompleted: task.isCompleted } : x)));
      onError(errorText(err, t, t.errItemUpdate));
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
      onError(errorText(err, t, t.errItemAdd));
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
      setTasks((prev) => prev.map((x) => (x.id === task.id ? { ...x, title } : x)));
      setEditingId(null);
    } catch (err) {
      onError(errorText(err, t, t.errItemRename));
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
      setTasks((prev) => prev.filter((x) => x.id !== toDelete.id));
      setToDelete(null);
      showToast(t.toastItemDeleted);
    } catch (err) {
      setDeleteError(errorText(err, t, t.errItemDelete));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <SegmentedProgress tasks={tasks} />

      {/* Toolbar: only useful once something is done */}
      {doneCount > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '10px' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setHideCompleted((v) => !v)}
            aria-pressed={hideCompleted}
          >
            {hideCompleted ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideCompleted ? fmt(t.showCompleted, { n: doneCount }) : t.hideCompleted}
          </button>
        </div>
      )}

      {/* Item rows */}
      <ul className="item-list">
        {tasks.length === 0 && (
          <li className="empty-hint">{canEdit ? t.noItemsOwner : t.noItems}</li>
        )}
        {tasks.length > 0 && visibleTasks.length === 0 && <li className="empty-hint">{t.allDone}</li>}

        {visibleTasks.map((task) => {
          const isEditing = editingId === task.id;
          const isBusy = busyId === task.id;
          return (
            <li
              key={task.id}
              className={`checklist-row ${task.isCompleted ? 'done' : ''} ${canEdit && !isEditing ? 'clickable' : ''}`}
              style={{ opacity: isBusy ? 0.7 : 1 }}
            >
              {/* A real checkbox button: works with the keyboard and screen readers */}
              <button
                type="button"
                className="check-btn"
                role="checkbox"
                aria-checked={task.isCompleted}
                aria-label={task.title}
                disabled={!canEdit || isEditing}
                onClick={() => toggleTask(task)}
              >
                {task.isCompleted ? <CheckCircle2 size={20} className="check-icon" /> : <Circle size={20} className="check-icon" />}
              </button>

              {isEditing ? (
                <input
                  className="form-input"
                  value={editingText}
                  autoFocus
                  aria-label={t.renameItem}
                  onChange={(e) => setEditingText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveEdit(task);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  style={{ padding: '6px 10px' }}
                />
              ) : (
                // Clicking the text also ticks the item (bigger target), like before
                <span className="row-title" onClick={() => toggleTask(task)}>
                  {task.title}
                </span>
              )}

              {canEdit && (
                <div className="row-actions">
                  {isEditing ? (
                    <>
                      <button type="button" className="icon-btn" onClick={() => saveEdit(task)} disabled={isBusy} aria-label={t.save}>
                        <Check size={15} />
                      </button>
                      <button type="button" className="icon-btn" onClick={() => setEditingId(null)} disabled={isBusy} aria-label={t.cancel}>
                        <X size={15} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="icon-btn" onClick={() => startEdit(task)} disabled={isBusy} aria-label={t.renameItem}>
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
                        aria-label={t.deleteItem}
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Add item */}
      {canEdit && (
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
          <input
            className="form-input"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={t.addItemPlaceholder}
            aria-label={t.addItemPlaceholder}
            maxLength={255}
            disabled={isAdding}
          />
          <button type="submit" className="btn btn-secondary" disabled={isAdding || !newTitle.trim()}>
            <PlusCircle size={15} /> {isAdding ? t.adding : t.add}
          </button>
        </form>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={t.deleteItemTitle}
        confirmLabel={t.deleteItem}
        isWorking={toDelete !== null && busyId === toDelete.id}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        {fmt(t.deleteItemBody, { title: toDelete?.title ?? '' })}
      </ConfirmDialog>
    </>
  );
};
