import React from 'react';

interface Props {
  className?: string;
}

export const CampusBuilding: React.FC<Props> = ({ className = '' }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <rect x="4" y="10" width="16" height="10" rx="2" fill="#FAF6F0" stroke="#B85F3B" strokeWidth="1.5" />
    <path d="M2 10 L12 4 L22 10" fill="none" stroke="#B85F3B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="10" y="6" width="4" height="4" rx="1" fill="#FAF6F0" stroke="#B85F3B" strokeWidth="1.2" />
    <rect x="10.5" y="16" width="3" height="4" rx="1" fill="#B85F3B" opacity="0.7" />
    <rect x="6" y="12" width="2" height="2" rx="0.5" fill="#71836D" opacity="0.6" />
    <rect x="16" y="12" width="2" height="2" rx="0.5" fill="#71836D" opacity="0.6" />
    <rect x="6" y="15.5" width="2" height="2" rx="0.5" fill="#71836D" opacity="0.6" />
    <rect x="16" y="15.5" width="2" height="2" rx="0.5" fill="#71836D" opacity="0.6" />
    <circle cx="3.5" cy="18" r="1" fill="#AEBE9D" opacity="0.7" />
    <circle cx="20.5" cy="18" r="1" fill="#AEBE9D" opacity="0.7" />
  </svg>
);

export default CampusBuilding;
