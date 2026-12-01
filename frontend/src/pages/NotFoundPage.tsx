import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const NotFoundPage: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="page page-auth-gate">
      <div className="glass-panel empty-state">
        <p className="big-404" aria-hidden="true">404</p>
        <h1 className="empty-title">{t.notFoundTitle}</h1>
        <p className="muted-text">{t.notFoundText}</p>
        <Link to="/feed" className="btn btn-primary">
          <ArrowLeft size={16} className="flip-rtl" /> {t.backToFeed}
        </Link>
      </div>
    </div>
  );
};
