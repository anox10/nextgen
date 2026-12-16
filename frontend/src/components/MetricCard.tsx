import { FolderOpen, BarChart3, ShoppingCart } from 'lucide-react';
import React from 'react';

type MetricCardProps = {
  title: string;
  value: string;
  subtitle: string;
  status: string;
  statusVariant?: 'preparing' | 'ready' | 'due' | 'being-prepared';
  icon?: React.ReactNode;
};

const ICON_MAP: Record<string, React.ReactNode> = {
  'Outstanding fees': <FolderOpen className="w-7 h-7" />,
  'This month’s expenses': <BarChart3 className="w-7 h-7" />,
  'Pending orders': <ShoppingCart className="w-7 h-7" />,
};

export function MetricCard({ title, value, subtitle, status, statusVariant, icon }: MetricCardProps) {
  return (
    <div className="stat-card">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-stone/20 flex items-center justify-center">
          {icon ?? (ICON_MAP[title] || <div className="w-7 h-7 bg-sage-light rounded-full flex items-center justify-center text-sage" />)}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-soft">{title}</p>
        </div>
      </div>
      <div className="text-2xl font-serif font-bold text-ink mb-1">{value}</div>
      <p className="text-sm text-soft mb-4">{subtitle}</p>
      <span className={`status-badge status-${statusVariant ?? 'preparing'} border`}>{status}</span>
    </div>
  );
}
