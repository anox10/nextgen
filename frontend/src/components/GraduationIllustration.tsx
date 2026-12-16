import * as React from 'react';

export function GraduationIllustration() {
  return (
    <svg width="120" height="120" viewBox="0 0 180 180" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="6" flood-opacity="0.15" />
        </filter>
      </defs>

      {/* Books stack */}
      <rect x="55" y="130" width="70" height="22" rx="4" fill="#C25938" />
      <rect x="60" y="115" width="60" height="20" rx="4" fill="#E8A48F" />
      <rect x="65" y="102" width="50" height="18" rx="4" fill="#FAF6F0" stroke="#D4E4E1" strokeWidth="1" />

      {/* Graduation cap */}
      <path d="M 75 98 L 105 98 L 90 110 L 75 98 Z" fill="#1B1B1B" />
      <rect x="80" y="88" width="20" height="10" rx="2" fill="#1B1B1B" />
      <path d="M 90 88 Q 90 80 100 82 L 100 88 Z" fill="#1B1B1B" />
      <path d="M 100 82 Q 90 80 90 88 Z" fill="#1B1B1B" />
      <line x1="90" y1="88" x2="90" y2="98" stroke="#1B1B1B" strokeWidth="2" />
      <path d="M 95 108 Q 100 115 105 108" stroke="#C25938" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M 93 106 Q 98 113 103 106" stroke="#C25938" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.6" />
      <path d="M 87 106 Q 92 113 97 106" stroke="#C25938" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.6" />

      {/* Shadow under books */}
      <ellipse cx="90" cy="160" rx="45" ry="10" fill="#000" opacity="0.1" filter="url(#shadow)" />
    </svg>
  );
}
