import { Utensils, Printer as Print, CreditCard } from 'lucide-react';

type ActivityItemProps = {
  title: string;
  subtitle: string;
  status: string;
  statusVariant?: 'preparing' | 'ready' | 'due' | 'being-prepared';
  icon?: React.ReactNode;
};

const ICON_MAP: Record<string, React.ReactNode> = {
  'Lunch order': <Utensils className="w-5 h-5 text-terracotta" />,
  'Library photocopies': <Print className="w-5 h-5 text-sage" />,
  'Semester fee': <CreditCard className="w-5 h-5 text-lavender" />,
};

export function ActivityItem({ title, subtitle, status, statusVariant, icon }: ActivityItemProps) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-stone/20 flex items-center justify-center shrink-0">
          {icon ?? (ICON_MAP[title] || <div className="w-5 h-5 bg-sage-light rounded-full flex items-center justify-center text-sage" />)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-ink leading-tight">{title}</p>
          <p className="text-xs text-soft">{subtitle}</p>
        </div>
      </div>
      <span className={`status-badge status-${statusVariant ?? 'preparing'} border shrink-0`}>{status}</span>
    </div>
  );
}
