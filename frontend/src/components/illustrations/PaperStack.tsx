import React from 'react';

interface Props {
  className?: string;
}

export const PaperStack: React.FC<Props> = ({ className = '' }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path d="M8 8H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M8 12H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M8 16H12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="5" y="4" width="14" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export default PaperStack;
