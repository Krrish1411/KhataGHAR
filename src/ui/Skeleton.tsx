import React from 'react';

export const PageSkeleton: React.FC = () => (
  <div className="space-y-5 animate-pulse p-2 sm:p-4">
    <div className="h-7 w-48 rounded-xl bg-card2 border border-line" />
    <div className="h-40 rounded-card bg-card2 border border-line" />
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="h-28 rounded-card bg-card2 border border-line" />
      <div className="h-28 rounded-card bg-card2 border border-line" />
      <div className="h-28 rounded-card bg-card2 border border-line" />
    </div>
    <div className="h-64 rounded-card bg-card2 border border-line" />
  </div>
);
