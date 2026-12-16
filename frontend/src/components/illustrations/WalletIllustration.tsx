import React from 'react';

interface Props {
  className?: string;
}

export const WalletIllustration: React.FC<Props> = ({ className = '' }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path d="M3 10a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M16 13.5h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export default WalletIllustration;
