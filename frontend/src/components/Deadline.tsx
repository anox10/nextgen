import React from 'react';

type DeadlineProps = {
  label: string;
  date: string;
};

export function Deadline({ label, date }: DeadlineProps) {
  const parsedDate = new Date(date);
  const formattedDate = Number.isNaN(parsedDate.getTime())
    ? date
    : new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(parsedDate);

  return (
    <div className="flex items-start gap-3 p-4 rounded-[2rem] bg-terracotta/10 border border-terracotta/20">
      <svg className="w-5 h-5 text-terracotta shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-bold text-terracotta uppercase tracking-widest">{label}</div>
        <div className="text-xl font-serif font-bold text-terracotta">{formattedDate}</div>
      </div>
    </div>
  );
}
