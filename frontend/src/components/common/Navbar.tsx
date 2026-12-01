import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { ShieldCheck, Compass, PlusCircle, User, LogIn, LogOut, Sun, Moon, Globe, Palette, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme, type BackgroundPreset } from '../../context/ThemeContext';
import { LIST_CATEGORIES, CATEGORY_COLORS, categoryLabel } from '../../constants/categories';

/**
 * App sidebar: a left rail (right rail in Hebrew) with the pages, the feed
 * categories and the account controls. On a phone it turns into a top bar.
 */
export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const { themeMode, toggleThemeMode, backgroundPreset, setBackgroundPreset } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  // Close palette menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setIsThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const onFeed = location.pathname === '/feed';
  const activeCategory = onFeed ? searchParams.get('category') ?? '' : null;
  const linkClass = ({ isActive }: { isActive: boolean }) => `side-link${isActive ? ' active' : ''}`;

  const bgPresets: { id: BackgroundPreset; name: string; color: string }[] = [
    { id: 'dark-modern', name: t.bgDarkModern, color: '#6366f1' },
    { id: 'vibrant', name: t.bgVibrant, color: '#ec4899' },
    { id: 'mesh', name: t.bgMesh, color: '#10b981' },
    { id: 'minimal', name: t.bgMinimal, color: '#94a3b8' },
  ];

  return (
    <aside className="sidebar">
      <Link to="/" className="side-brand">
        <span className="side-logo" aria-hidden="true">
          <ShieldCheck size={16} />
        </span>
        {t.brandName}
      </Link>

      <nav className="side-nav" aria-label={t.mainNav}>
        <NavLink to="/feed" className={() => `side-link${onFeed && !activeCategory ? ' active' : ''}`}>
          <Compass size={16} aria-hidden="true" /> {t.feed}
        </NavLink>
        <NavLink to="/create" className={linkClass}>
          <PlusCircle size={16} aria-hidden="true" /> {t.newList}
        </NavLink>
        {isAuthenticated && (
          <NavLink to="/profile" className={linkClass}>
            <User size={16} aria-hidden="true" /> {t.myProfile}
          </NavLink>
        )}

        <div className="side-heading">{t.sidebarCategories}</div>
        {LIST_CATEGORIES.map((c) => (
          <Link
            key={c}
            to={`/feed?category=${c}`}
            className={`side-link side-cat${activeCategory === c ? ' active' : ''}`}
            aria-current={activeCategory === c ? 'page' : undefined}
          >
            <span className="cat-dot" style={{ background: CATEGORY_COLORS[c] }} aria-hidden="true" />
            {categoryLabel(c, language)}
          </Link>
        ))}
      </nav>

      <div className="side-foot">
        {isAuthenticated && user ? (
          <Link to="/profile" className="side-user">
            <span className="avatar avatar-sm" aria-hidden="true">
              {user.username[0].toUpperCase()}
            </span>
            <bdi>{user.username}</bdi>
          </Link>
        ) : (
          <NavLink to="/login" className={linkClass}>
            <LogIn size={16} aria-hidden="true" /> {t.signIn}
          </NavLink>
        )}

        <div className="side-controls">
          <button
            type="button"
            id="btn-language-toggle"
            onClick={toggleLanguage}
            className="icon-btn lang-btn"
            title={language === 'en' ? 'החלף לעברית' : 'Switch to English'}
            aria-label={language === 'en' ? 'החלף לעברית' : 'Switch to English'}
          >
            <Globe size={15} />
            <span className="side-lang">{language === 'en' ? 'עב' : 'EN'}</span>
          </button>

          <button
            type="button"
            id="btn-theme-toggle"
            onClick={toggleThemeMode}
            className="icon-btn"
            title={themeMode === 'dark' ? t.lightMode : t.darkMode}
            aria-label={themeMode === 'dark' ? t.lightMode : t.darkMode}
          >
            {themeMode === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <div className="side-menu-wrap" ref={themeMenuRef}>
            <button
              type="button"
              id="btn-bg-presets-menu"
              onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
              className="icon-btn"
              title={t.backgroundStyle}
              aria-label={t.backgroundStyle}
              aria-expanded={isThemeMenuOpen}
            >
              <Palette size={15} />
            </button>

            {isThemeMenuOpen && (
              <div className="side-menu animate-fade-in" role="menu">
                <div className="side-heading">{t.backgroundStyle}</div>
                {bgPresets.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={backgroundPreset === bg.id}
                    className={`side-menu-item${backgroundPreset === bg.id ? ' active' : ''}`}
                    onClick={() => {
                      setBackgroundPreset(bg.id);
                      setIsThemeMenuOpen(false);
                    }}
                  >
                    <span className="cat-dot" style={{ background: bg.color }} aria-hidden="true" />
                    <span style={{ flex: 1 }}>{bg.name}</span>
                    {backgroundPreset === bg.id && <Check size={13} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isAuthenticated && (
            <button type="button" onClick={handleLogout} className="icon-btn danger" title={t.logOut} aria-label={t.logOut}>
              <LogOut size={15} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
