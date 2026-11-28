import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { PlusCircle, Trash2, Globe, Lock, ArrowLeft, Save } from 'lucide-react';
import { createLogger } from '../utils/logger';
import { useAuth } from '../context/AuthContext';
import { createList } from '../services/listService';
import { LIST_CATEGORIES, categoryLabel } from '../constants/categories';

const createLoggerInstance = createLogger('ListEditor');

export const CreateListPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, token, isAuthenticated } = useAuth();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(LIST_CATEGORIES[0]);
  const [isPublic, setIsPublic] = useState(true);
  const [items, setItems] = useState<string[]>(['Passport & Visa Copies', 'International Travel Adapter']);
  const [newItemText, setNewItemText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemText.trim()) return;
    setItems((prev) => [...prev, newItemText.trim()]);
    setNewItemText('');
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('Please specify a list title.');
      return;
    }
    if (!token) {
      setError('You must be signed in to create a list.');
      return;
    }

    setIsSaving(true);
    try {
      // POST /lists -> backend inserts the list + its items and returns the new id
      const result = await createList(
        { title: title.trim(), category, is_public: isPublic, items },
        token
      );

      createLoggerInstance.info('New checklist created by user', {
        listId: result.list.id,
        title,
        category,
        isPublic,
        itemCount: items.length,
        authorId: user ? user.id : 'anonymous',
      });

      navigate(`/lists/${result.list.id}`);
    } catch (err: unknown) {
      createLoggerInstance.error('Failed to create checklist', { error: String(err) });
      setError(err instanceof Error ? err.message : 'Could not create the list.');
    } finally {
      setIsSaving(false);
    }
  };

  // The backend requires a JWT for POST /lists, so ask guests to sign in first
  if (!isAuthenticated) {
    return (
      <div style={{ maxWidth: '480px', margin: '80px auto', padding: '0 20px', textAlign: 'center' }}>
        <div className="glass-panel" style={{ padding: '36px' }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '8px' }}>Sign In Required</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
            Please log in to create a new checklist.
          </p>
          <Link to="/login" state={{ from: { pathname: '/create' } }} className="btn btn-primary" style={{ width: '100%', textDecoration: 'none' }}>
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '780px', margin: '0 auto', padding: '32px 20px' }}>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="btn btn-ghost btn-sm"
        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '20px' }}
      >
        <ArrowLeft size={16} /> Back
      </button>

      <div className="glass-panel" style={{ padding: '32px' }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: '8px' }}>
          Create New Checklist
        </h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '24px' }}>
          Define structured tasks, set visibility, and publish for community cloning.
        </p>

        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">List Title</label>
            <input
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., First Apartment Moving Checklist"
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Category</label>
              <select
                className="form-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ cursor: 'pointer' }}
              >
                {LIST_CATEGORIES.map((c) => (
                  <option key={c} value={c} style={{ background: '#0f172a' }}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Visibility</label>
              <div style={{ display: 'flex', gap: '8px', height: '42px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${isPublic ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setIsPublic(true)}
                  style={{ flex: 1 }}
                >
                  <Globe size={14} /> Public
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${!isPublic ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setIsPublic(false)}
                  style={{ flex: 1 }}
                >
                  <Lock size={14} /> Private
                </button>
              </div>
            </div>
          </div>

          {/* Checklist Tasks Editor */}
          <div style={{ marginBottom: '24px' }}>
            <label className="form-label" style={{ marginBottom: '8px' }}>
              <span>Checklist Items ({items.length})</span>
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
              {items.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    backgroundColor: 'rgba(15, 23, 42, 0.7)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    fontSize: '0.875rem',
                  }}
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    className="btn-ghost"
                    style={{ border: 'none', color: '#fb7185', cursor: 'pointer', padding: '2px' }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add Item Input */}
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="form-input"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                placeholder="Add next checklist task..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddItem(e);
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleAddItem}
              >
                <PlusCircle size={15} /> Add
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" style={{ color: '#fb7185', fontSize: '0.85rem', marginBottom: '12px' }}>
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={isSaving}>
            <Save size={16} /> {isSaving ? 'Saving...' : 'Save & Publish Checklist'}
          </button>
        </form>
      </div>
    </div>
  );
};
