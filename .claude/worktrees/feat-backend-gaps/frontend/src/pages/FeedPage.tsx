import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, Search, GitFork, Heart, CheckSquare, PlusCircle, MessageCircle, X } from 'lucide-react';
import { createLogger } from '../utils/logger';
import { useLanguage } from '../context/LanguageContext';
import { getPublicLists, type FeedList, type FeedFilters } from '../services/listService';
import { LIST_CATEGORIES, categoryLabel } from '../constants/categories';
import { hasMorePages, appendUnique } from '../utils/pagination';
import { plural, errorText } from '../i18n/format';
import { SkeletonCard } from '../components/common/Skeleton';

const feedLogger = createLogger('FeedView');

/** How many lists to ask for per page (backend: GET /lists?page=N&limit=M) */
const FEED_PAGE_SIZE = 12;

type Sort = NonNullable<FeedFilters['sort']>;

/** The filters the backend understands, from what is in the address bar */
const feedFilters = (category: string, search: string, sort: Sort): FeedFilters => ({
  category: category || undefined,
  search: search || undefined,
  // "newest" is the backend default, so only send sort when it is something else
  sort: sort === 'newest' ? undefined : sort,
});

export const FeedPage: React.FC = () => {
  const { t, language } = useLanguage();

  // The filters live in the address bar (?category=books&q=trip&sort=popular):
  // the Back button works, and a filtered feed can be shared as a link.
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') ?? '';
  const query = searchParams.get('q') ?? '';
  const sort: Sort = searchParams.get('sort') === 'popular' ? 'popular' : 'newest';

  // What is typed in the box; copied to the address bar 300ms after typing stops
  const [searchInput, setSearchInput] = useState(query);

  const [lists, setLists] = useState<FeedList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Paging
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  // Which filters the lists on screen belong to. A "Load more" answer that arrives
  // after the filters changed belongs to the old filters and is thrown away.
  const filterKeyRef = useRef('');

  /** Change one filter in the address bar, keeping the others */
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: key === 'q' }); // typing should not fill the Back history
  };

  // Debounce: update ?q= only after the user stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== query) setParam('q', searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // Load page 1 whenever the filters change
  useEffect(() => {
    let ignore = false;
    setIsLoading(true);
    setError(null);
    filterKeyRef.current = `${category}|${query}|${sort}`;

    getPublicLists({ ...feedFilters(category, query, sort), page: 1, limit: FEED_PAGE_SIZE })
      .then((data) => {
        if (ignore) return;
        setLists(data);
        setPage(1);
        setHasMore(hasMorePages(data.length, FEED_PAGE_SIZE));
        feedLogger.debug('Feed loaded', { count: data.length, category, query, sort });
      })
      .catch((err: unknown) => {
        if (ignore) return;
        feedLogger.error('Failed to load feed', { error: String(err) });
        setError(errorText(err, t, t.loadListsError));
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
    // t is left out on purpose: switching language should not reload the feed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, query, sort]);

  const handleLoadMore = async () => {
    const requestKey = filterKeyRef.current;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    setError(null);
    try {
      const data = await getPublicLists({ ...feedFilters(category, query, sort), page: nextPage, limit: FEED_PAGE_SIZE });
      if (filterKeyRef.current !== requestKey) return; // filters changed meanwhile
      setLists((prev) => appendUnique(prev, data));
      setPage(nextPage);
      setHasMore(hasMorePages(data.length, FEED_PAGE_SIZE));
    } catch (err: unknown) {
      if (filterKeyRef.current !== requestKey) return;
      feedLogger.error('Failed to load more lists', { page: nextPage, error: String(err) });
      setError(errorText(err, t, t.loadListsError));
    } finally {
      setIsLoadingMore(false);
    }
  };

  const hasFilters = Boolean(category || query);
  const clearFilters = () => {
    setSearchInput('');
    setSearchParams(sort === 'popular' ? { sort } : {});
  };

  return (
    <div className="page">
      {/* Header */}
      <header className="page-header">
        <div style={{ minWidth: 0 }}>
          <h1 className="page-title">
            <span className="title-icon" aria-hidden="true">
              <Compass size={22} />
            </span>
            {t.feedTitle}
          </h1>
          <p className="page-subtitle">{t.feedSubtitle}</p>
        </div>

        <Link to="/create" className="btn btn-primary">
          <PlusCircle size={16} /> {t.createNewList}
        </Link>
      </header>

      {/* Search, categories and sort */}
      <section className="glass-panel filter-bar" aria-label={t.filtersLabel}>
        <div className="search-box">
          <Search size={16} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="form-input"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            dir="auto"
          />
          {searchInput && (
            <button type="button" className="icon-btn search-clear" onClick={() => setSearchInput('')} aria-label={t.clearSearch}>
              <X size={14} />
            </button>
          )}
        </div>

        <div className="filter-row">
          {/* Chips scroll sideways on a phone instead of wrapping into many rows */}
          <div className="chip-scroll" role="group" aria-label={t.fieldCategory}>
            <button type="button" onClick={() => setParam('category', '')} className={`filter-chip ${!category ? 'active' : ''}`} aria-pressed={!category}>
              {t.catAll}
            </button>
            {LIST_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setParam('category', c)}
                className={`filter-chip ${category === c ? 'active' : ''}`}
                aria-pressed={category === c}
              >
                {categoryLabel(c, language)}
              </button>
            ))}
          </div>

          <label className="sort-select">
            <span>{t.sortBy}</span>
            <select className="form-input" value={sort} onChange={(e) => setParam('sort', e.target.value === 'popular' ? 'popular' : '')}>
              <option value="newest">{t.sortNewest}</option>
              <option value="popular">{t.sortPopular}</option>
            </select>
          </label>
        </div>
      </section>

      {error && (
        <p role="alert" className="alert-error" style={{ marginBottom: '20px' }}>
          {error}
        </p>
      )}

      {/* Cards */}
      <div className="card-grid" aria-busy={isLoading}>
        {isLoading && Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}

        {!isLoading && !error && lists.length === 0 && (
          <div className="glass-panel empty-state" style={{ gridColumn: '1 / -1' }}>
            <Compass size={36} color="var(--text-dim)" aria-hidden="true" />
            <p className="empty-title">{hasFilters ? t.noListsFound : t.feedEmpty}</p>
            {hasFilters ? (
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                {t.clearFilters}
              </button>
            ) : (
              <Link to="/create" className="btn btn-primary">
                <PlusCircle size={16} /> {t.createFirstList}
              </Link>
            )}
          </div>
        )}

        {!isLoading &&
          lists.map((item) => (
            <article key={item.id} className="glass-panel list-card">
              <div className="list-card-top">
                <span className="badge badge-info">{categoryLabel(item.category, language)}</span>
                <Link to={`/users/${item.owner_id}`} className="card-owner">
                  {/* <bdi> keeps "@name" in its own direction inside Hebrew text */}
                  <bdi>@{item.owner_username}</bdi>
                </Link>
              </div>

              {/* The whole title is the link; a stretched link makes the card clickable */}
              <h2 className="list-card-title" dir="auto">
                <Link to={`/lists/${item.id}`} className="stretched-link">
                  {item.title}
                </Link>
              </h2>

              {item.description && <p className="list-card-desc" dir="auto">{item.description}</p>}

              {item.forked_from_id && (
                <p className="card-fork">
                  <GitFork size={13} aria-hidden="true" /> {t.forkedFrom}
                </p>
              )}

              <div className="list-card-stats">
                <span>
                  <CheckSquare size={14} color="var(--check-done)" aria-hidden="true" /> {plural(Number(item.items_count), t.itemOne, t.itemMany)}
                </span>
                <span aria-label={plural(Number(item.likes_count), t.likeOne, t.likeMany)}>
                  <Heart size={14} color="var(--accent-rose)" aria-hidden="true" /> {item.likes_count}
                </span>
                <span aria-label={plural(Number(item.comments_count), t.commentOne, t.commentMany)}>
                  <MessageCircle size={14} color="var(--accent-primary)" aria-hidden="true" /> {item.comments_count}
                </span>
              </div>
            </article>
          ))}
      </div>

      {!isLoading && lists.length > 0 && (hasMore || isLoadingMore) && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '32px' }}>
          <button type="button" className="btn btn-secondary" onClick={handleLoadMore} disabled={isLoadingMore}>
            {isLoadingMore ? t.loadingMore : t.loadMore}
          </button>
        </div>
      )}
    </div>
  );
};
