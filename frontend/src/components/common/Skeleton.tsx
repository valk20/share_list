import React from 'react';

/**
 * Grey placeholder blocks shown while data loads, in the same shape as the real
 * content. The page does not jump when the data arrives, and the user can see
 * what is coming.
 */
export const SkeletonLine: React.FC<{ width?: string; height?: number }> = ({ width = '100%', height = 12 }) => (
  <span className="skeleton" style={{ width, height }} aria-hidden="true" />
);

/** Placeholder for one feed card */
export const SkeletonCard: React.FC = () => (
  <div className="glass-panel skeleton-card" aria-hidden="true">
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <SkeletonLine width="70px" height={20} />
      <SkeletonLine width="90px" />
    </div>
    <SkeletonLine width="85%" height={18} />
    <SkeletonLine width="60%" />
    <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
      <SkeletonLine width="60px" />
      <SkeletonLine width="40px" />
      <SkeletonLine width="40px" />
    </div>
  </div>
);

/** Placeholder for the feed table rows */
export const SkeletonTableRows: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="list-table" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="list-row">
        <div className="col-main" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <SkeletonLine width={`${50 + ((i * 17) % 35)}%`} height={14} />
          <SkeletonLine width="90px" height={10} />
        </div>
        <span className="col-cat"><SkeletonLine width="70px" /></span>
        <span className="col-num"><SkeletonLine width="28px" /></span>
        <span className="col-num"><SkeletonLine width="28px" /></span>
        <span className="col-num col-comments"><SkeletonLine width="28px" /></span>
      </div>
    ))}
  </div>
);

/** Placeholder for a list of rows (items, my lists) */
export const SkeletonRows: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }} aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="checklist-row">
        <SkeletonLine width="18px" height={18} />
        <SkeletonLine width={`${55 + ((i * 17) % 35)}%`} />
      </div>
    ))}
  </div>
);
