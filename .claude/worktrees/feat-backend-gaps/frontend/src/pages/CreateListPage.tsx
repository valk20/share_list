import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { PlusCircle, Trash2, Globe, Lock, ArrowLeft, Save, ChevronUp, ChevronDown } from 'lucide-react';
import { createLogger } from '../utils/logger';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { createList } from '../services/listService';
import { LIST_CATEGORIES, categoryLabel } from '../constants/categories';
import { fmt, plural, errorText } from '../i18n/format';

const createLoggerInstance = createLogger('ListEditor');

const MAX_TITLE = 150;
const MAX_DESCRIPTION = 500;

export const CreateListPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, token, isAuthenticated, isLoading: authLoading } = useAuth();
  const { t, language } = useLanguage();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(LIST_CATEGORIES[0]);
  const [isPublic, setIsPublic] = useState(true);
  const [items, setItems] = useState<string[]>([]);
  const [newItemText, setNewItemText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddItem = () => {
    const text = newItemText.trim();
    if (!text) return;
    setItems((prev) => [...prev, text]);
    setNewItemText('');
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  /** Swap an item with its neighbour. The backend saves items in this order. */
  const moveItem = (index: number, delta: -1 | 1) => {
    setItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError(t.errTitleRequired);
      return;
    }
    if (!token) {
      setError(t.errSession);
      return;
    }

    // An item typed but not added yet is almost always meant to be included
    const allItems = newItemText.trim() ? [...items, newItemText.trim()] : items;

    setIsSaving(true);
    try {
      // POST /lists -> backend inserts the list + its items and returns the new id
      const result = await createList(
        { title: title.trim(), description: description.trim() || undefined, category, is_public: isPublic, items: allItems },
        token
      );

      createLoggerInstance.info('New checklist created by user', {
        listId: result.list.id,
        category,
        isPublic,
        itemCount: allItems.length,
        authorId: user ? user.id : 'anonymous',
      });

      showToast(t.toastListCreated);
      navigate(`/lists/${result.list.id}`);
    } catch (err: unknown) {
      createLoggerInstance.error('Failed to create checklist', { error: String(err) });
      setError(errorText(err, t, t.errListCreate));
    } finally {
      setIsSaving(false);
    }
  };

  // While the saved login is still being checked, don't flash "Sign In Required"
  if (authLoading) {
    return <p className="page-loading">{t.loading}</p>;
  }

  // The backend requires a JWT for POST /lists, so ask guests to sign in first
  if (!isAuthenticated) {
    return (
      <div className="page page-auth-gate">
        <div className="glass-panel empty-state">
          <h1 className="empty-title">{t.signInRequired}</h1>
          <p className="muted-text">{t.signInToCreate}</p>
          <Link to="/login" state={{ from: { pathname: '/create' } }} className="btn btn-primary">
            {t.goToSignIn}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page page-narrow">
      <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost btn-sm back-link">
        <ArrowLeft size={16} className="flip-rtl" /> {t.back}
      </button>

      <div className="glass-panel" style={{ padding: 'clamp(20px, 4vw, 32px)' }}>
        <h1 className="page-title" style={{ marginBottom: '6px' }}>{t.createTitle}</h1>
        <p className="page-subtitle" style={{ marginBottom: '24px' }}>{t.createSubtitle}</p>

        <form onSubmit={handleSave} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="list-title">
              <span>{t.fieldTitle}</span>
              <span className="optional">{title.length}/{MAX_TITLE}</span>
            </label>
            <input
              id="list-title"
              type="text"
              className="form-input"
              dir="auto"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.titlePlaceholder}
              maxLength={MAX_TITLE}
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="list-description">
              <span>{t.fieldDescription}</span>
              <span className="optional">{t.optional}</span>
            </label>
            <textarea
              id="list-description"
              className="form-input"
              dir="auto"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.descriptionPlaceholder}
              maxLength={MAX_DESCRIPTION}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="list-category">{t.fieldCategory}</label>
              <select id="list-category" className="form-input" value={category} onChange={(e) => setCategory(e.target.value)}>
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
                <button type="button" className={isPublic ? 'active' : ''} aria-pressed={isPublic} onClick={() => setIsPublic(true)}>
                  <Globe size={14} /> {t.public}
                </button>
                <button type="button" className={!isPublic ? 'active' : ''} aria-pressed={!isPublic} onClick={() => setIsPublic(false)}>
                  <Lock size={14} /> {t.private}
                </button>
              </div>
              <p className="field-hint">{isPublic ? t.publicHint : t.privateHint}</p>
            </fieldset>
          </div>

          {/* Checklist items */}
          <div className="form-group">
            <span className="form-label">
              <span>{t.fieldItems}</span>
              <span className="optional">{plural(items.length, t.itemOne, t.itemMany)}</span>
            </span>

            {items.length === 0 && <p className="empty-hint">{t.itemsEmptyHint}</p>}

            <ol className="item-list">
              {items.map((item, idx) => (
                <li key={`${idx}-${item}`} className="checklist-row" style={{ paddingBlock: '8px', paddingInline: '14px 10px' }}>
                  <span className="row-index" aria-hidden="true">{idx + 1}</span>
                  <span className="row-title" dir="auto">{item}</span>
                  <div className="row-actions">
                    <button type="button" className="icon-btn" onClick={() => moveItem(idx, -1)} disabled={idx === 0} aria-label={fmt(t.moveUp, { item })}>
                      <ChevronUp size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === items.length - 1}
                      aria-label={fmt(t.moveDown, { item })}
                    >
                      <ChevronDown size={15} />
                    </button>
                    <button type="button" className="icon-btn danger" onClick={() => handleRemoveItem(idx)} aria-label={fmt(t.removeItem, { item })}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ol>

            <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
              <input
                type="text"
                className="form-input"
                dir="auto"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                placeholder={t.addItemPlaceholder}
                aria-label={t.addItemPlaceholder}
                maxLength={255}
                onKeyDown={(e) => {
                  // Enter adds the item instead of submitting the whole form
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddItem();
                  }
                }}
              />
              <button type="button" className="btn btn-secondary" onClick={handleAddItem} disabled={!newItemText.trim()}>
                <PlusCircle size={15} /> {t.add}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="alert-error" style={{ marginBottom: '12px' }}>
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={isSaving}>
            <Save size={16} /> {isSaving ? t.saving : t.createListButton}
          </button>
        </form>
      </div>
    </div>
  );
};
