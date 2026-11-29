import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  Search,
  GitFork,
  Heart,
  CheckSquare,
  PlusCircle,
  Tag,
  MessageCircle,
} from 'lucide-react';
import { createLogger } from '../utils/logger';
import { useLanguage } from '../context/LanguageContext';
import { getPublicLists, type FeedList } from '../services/listService';
import { LIST_CATEGORIES, categoryLabel } from '../constants/categories';

const feedLogger = createLogger('FeedView');

export const FeedPage: React.FC = () => {
  const { t, direction } = useLanguage();
  const isRtl = direction === 'rtl';

  // UI state (what the user picked)
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  // Server state (what came back from the API)
  const [lists, setLists] = useState<FeedList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(
    () => [
      { key: 'All', label: t.catAll },
      ...LIST_CATEGORIES.map((c) => ({ key: c, label: categoryLabel(c) })),
    ],
    [t]
  );

  // "Debounce" the search box: only search 300ms after the user stops typing,
  // instead of sending a request on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch the feed from the backend whenever the filters change.
  useEffect(() => {
    // "ignore" protects against an old, slow response overwriting a newer one
    let ignore = false;
    setIsLoading(true);
    setError(null);

    getPublicLists({
      category: selectedCategory === 'All' ? undefined : selectedCategory,
      search: debouncedSearch || undefined,
    })
      .then((data) => {
        if (ignore) return;
        setLists(data);
        feedLogger.debug('Feed loaded', { count: data.length, category: selectedCategory, search: debouncedSearch });
      })
      .catch((err: unknown) => {
        if (ignore) return;
        feedLogger.error('Failed to load feed', { error: String(err) });
        setError(err instanceof Error ? err.message : t.loadListsError);
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [selectedCategory, debouncedSearch, t.loadListsError]);

  const renderStatusPanel = (message: string, color = 'var(--text-muted)') => (
    <div
      className="glass-panel"
      style={{ gridColumn: '1 / -1', padding: '48px 24px', textAlign: 'center', color }}
    >
      <Compass size={36} color="var(--text-dim)" style={{ margin: '0 auto 12px' }} />
      <p style={{ fontSize: '1rem', fontWeight: 600 }}>{message}</p>
    </div>
  );

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '36px 24px' }}>
      {/* Feed Hero */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '28px',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: 'rgba(6, 182, 212, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Compass size={22} color="#06b6d4" />
            </div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-main)' }}>
              {t.feedTitle}
            </h1>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', maxWidth: '640px', lineHeight: 1.6 }}>
            {t.feedSubtitle}
          </p>
        </div>

        <Link to="/create" className="btn btn-primary" style={{ textDecoration: 'none' }}>
          <PlusCircle size={16} /> {t.createNewList}
        </Link>
      </div>

      {/* Search and Category Filter Bar */}
      <div
        className="glass-panel"
        style={{
          padding: '16px 20px',
          marginBottom: '32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        {/* Search Input with RTL Aware Icon Placement */}
        <div style={{ position: 'relative', flex: '1', minWidth: '260px' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-dim)',
              left: isRtl ? 'auto' : '14px',
              right: isRtl ? '14px' : 'auto',
            }}
          />
          <input
            type="text"
            className="form-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            style={{
              paddingLeft: isRtl ? '14px' : '40px',
              paddingRight: isRtl ? '40px' : '14px',
              height: '42px',
            }}
          />
        </div>

        {/* High-Contrast Category Filter Chips */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-dim)', fontSize: '0.8rem' }}>
            <Tag size={14} />
          </div>
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedCategory(cat.key)}
              className={`filter-chip ${selectedCategory === cat.key ? 'active' : ''}`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Checklist Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 1fr))', gap: '24px' }}>
        {isLoading
          ? renderStatusPanel(t.loadingLists)
          : error
          ? renderStatusPanel(`${t.loadListsError} (${error})`, '#fb7185')
          : lists.length === 0
          ? renderStatusPanel(t.noListsFound)
          : lists.map((item) => (
              <div
                key={item.id}
                className="glass-panel animate-fade-in"
                style={{
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  height: '100%',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                    <span className="badge badge-info">{categoryLabel(item.category)}</span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                      {t.byAuthor} @{item.owner_username}
                    </span>
                  </div>

                  <Link
                    to={`/lists/${item.id}`}
                    style={{
                      textDecoration: 'none',
                      color: 'var(--text-main)',
                      fontSize: '1.1rem',
                      fontWeight: 700,
                      display: 'block',
                      marginBottom: '10px',
                      lineHeight: 1.45,
                      transition: 'color 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#6366f1')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-main)')}
                  >
                    {item.title}
                  </Link>

                  {item.forked_from_id && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <GitFork size={13} /> Forked from list #{item.forked_from_id}
                    </p>
                  )}
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    fontSize: '0.8rem',
                    color: 'var(--text-dim)',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <CheckSquare size={14} color="#10b981" /> {item.items_count} {t.itemsCount}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Heart size={14} color="#f43f5e" /> {item.likes_count}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <MessageCircle size={14} color="#818cf8" /> {item.comments_count}
                  </span>
                </div>
              </div>
            ))}
      </div>
    </div>
  );
};
