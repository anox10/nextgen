import React from 'react';

interface IconCircleProps {
  color?: string;
  className?: string;
}

export const IconCircle: React.FC<IconCircleProps> = ({ color = '#B85F3B', className = '' }) => {
  return (
    <div className={`rounded-full border border-[#E5DDD3] bg-[#F1E8DC]/40 flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" className="text-current">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3" fill={color} />
      </svg>
    </div>
  );
};

export default IconCircle;
