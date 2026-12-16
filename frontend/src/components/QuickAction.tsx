import { Utensils, Printer as Print, FileText } from 'lucide-react';
import React from 'react';

type QuickActionProps = {
  label: string;
  icon?: React.ReactNode;
  primary?: boolean;
  onClick?: () => void;
};

const ICON_MAP: Record<string, React.ReactNode> = {
  'Order food': <Utensils className="w-5 h-5" />,
  'Request Xerox': <Print className="w-5 h-5" />,
  'View fees': <FileText className="w-5 h-5" />,
};

export function QuickAction({ label, icon, primary = false, onClick }: QuickActionProps) {
  return (
    <button
      onClick={onClick}
      className={`quick-action w-full text-left ${primary ? 'primary' : ''}`}
    >
      {icon ?? (ICON_MAP[label] || <div className="w-5 h-5 bg-stone/30 rounded-full flex items-center justify-center text-ink" />)}
      <span>{label}</span>
    </button>
  );
}
