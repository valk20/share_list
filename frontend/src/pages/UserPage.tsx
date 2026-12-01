import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckSquare, Heart, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getUserById, getUserLists, type UserProfile } from '../services/userService';
import type { FeedList } from '../services/listService';
import { ApiError } from '../services/apiClient';
import { categoryLabel } from '../constants/categories';
import { fmt, plural, formatDate, errorText } from '../i18n/format';
import { SkeletonCard, SkeletonLine } from '../components/common/Skeleton';

/**
 * Public page of one user: name, join date and their public lists.
 * Uses GET /users/:id (exists) and GET /users/:id/lists (backend to-do).
 * The email is never shown here, even though GET /users/:id currently returns it.
 */
export const UserPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user: me } = useAuth();
  const { t, language } = useLanguage();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [lists, setLists] = useState<FeedList[] | null>(null);
  const [listsError, setListsError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let ignore = false;
    setProfile(null);
    setLists(null);
    setProfileError(null);
    setListsError(null);

    getUserById(id)
      .then((p) => !ignore && setProfile(p))
      .catch((err) => {
        if (ignore) return;
        setProfileError(err instanceof ApiError && err.status === 404 && typeof err.data !== 'string' ? t.userNotFound : errorText(err, t, t.errUserLoad));
      });

    getUserLists(id)
      .then((l) => !ignore && setLists(l))
      .catch((err) => {
        if (ignore) return;
        setLists([]);
        setListsError(errorText(err, t, t.errUserListsLoad));
      });

    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const isMe = Boolean(me && profile && me.id === profile.id);

  return (
    <div className="page page-medium">
      <Link to="/feed" className="btn btn-ghost btn-sm back-link">
        <ArrowLeft size={16} className="flip-rtl" /> {t.backToFeed}
      </Link>

      <section className="glass-panel profile-header">
        {profileError ? (
          <p className="alert-error">{profileError}</p>
        ) : !profile ? (
          <div style={{ display: 'grid', gap: '10px', width: '100%' }} aria-busy="true">
            <SkeletonLine width="200px" height={24} />
            <SkeletonLine width="140px" />
          </div>
        ) : (
          <>
            <div className="profile-identity">
              <div className="avatar avatar-lg" aria-hidden="true">
                {profile.username[0].toUpperCase()}
              </div>
              <div style={{ minWidth: 0 }}>
                <h1 className="page-title"><bdi>@{profile.username}</bdi></h1>
                {profile.created_at && (
                  <p className="muted-text small">{fmt(t.memberSince, { date: formatDate(profile.created_at, t.locale) })}</p>
                )}
              </div>
            </div>
            {isMe && (
              <Link to="/profile" className="btn btn-secondary btn-sm">
                {t.myProfile}
              </Link>
            )}
          </>
        )}
      </section>

      {!profileError && (
        <section aria-labelledby="user-lists-title">
          <h2 id="user-lists-title" className="section-title" style={{ margin: '8px 0 16px' }}>
            {profile ? fmt(t.userPublicLists, { username: profile.username }) : t.publicLists}
          </h2>

          {listsError && <p className="muted-text">{listsError}</p>}
          {lists !== null && !listsError && lists.length === 0 && <p className="empty-hint">{t.userNoLists}</p>}

          <div className="card-grid">
            {lists === null && Array.from({ length: 3 }, (_, i) => <SkeletonCard key={i} />)}
            {(lists ?? []).map((item) => (
              <article key={item.id} className="glass-panel list-card">
                <div className="list-card-top">
                  <span className="badge badge-info">{categoryLabel(item.category, language)}</span>
                </div>
                <h3 className="list-card-title" dir="auto">
                  <Link to={`/lists/${item.id}`} className="stretched-link">
                    {item.title}
                  </Link>
                </h3>
                {item.description && <p className="list-card-desc" dir="auto">{item.description}</p>}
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
        </section>
      )}
    </div>
  );
};
