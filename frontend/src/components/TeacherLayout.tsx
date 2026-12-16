import { Home, Clock, LogOut, Users, FileText, CalendarDays, UserRound, Menu, X } from 'lucide-react';

import { TeacherDashboard } from '../components/TeacherDashboard';
import { TeacherAttendance } from '../pages/TeacherAttendance';
import { TeacherClasses } from '../pages/TeacherClasses';
import { TeacherAssignments } from '../pages/TeacherAssignments';
import { TeacherTimetable } from '../pages/TeacherTimetable';
import { TeacherProfile } from '../pages/TeacherProfile';
import { useEffect, useState } from 'react';

interface TeacherLayoutProps {
  onLogout?: () => void;
  activeSection?: string;
  fullName?: string;
  email?: string;
  onProfileUpdated?: (fullName: string) => void;
}

const TEACHER_PAGES: Record<string, React.ComponentType> = {
  dashboard: TeacherDashboard,
  attendance: TeacherAttendance,
  classes: TeacherClasses,
  assignments: TeacherAssignments,
  timetable: TeacherTimetable,
  profile: TeacherProfile,
};

const NAV_TEACHER = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'attendance', label: 'Attendance', icon: Clock },
  { id: 'classes', label: 'Assigned classes', icon: Users },
  { id: 'assignments', label: 'Assignments', icon: FileText },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'profile', label: 'Your profile', icon: UserRound },
];

export function TeacherLayout({
  onLogout,
  activeSection = 'dashboard',
  fullName = 'Teacher',
  email = '',
  onProfileUpdated,
}: TeacherLayoutProps) {
  const [currentSection, setCurrentSection] = useState(activeSection);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const PageComponent = TEACHER_PAGES[currentSection] || TEACHER_PAGES.dashboard;

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  const pageContent = currentSection === 'dashboard'
    ? <TeacherDashboard key={currentSection} onNavigate={setCurrentSection} />
    : currentSection === 'profile'
      ? <TeacherProfile key={currentSection} onProfileUpdated={onProfileUpdated} />
    : <PageComponent key={currentSection} />;

  const handleNavClick = (id: string) => {
    if (TEACHER_PAGES[id]) setCurrentSection(id);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-[var(--cream)]">
      <div className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between bg-slate-panel px-4 shadow-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-terracotta text-lg font-bold text-white">C</div>
          <span className="font-serif text-lg font-bold text-white">Campus OS</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen((open) => !open)}
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-controls="teacher-navigation"
          aria-expanded={mobileNavOpen}
          className="rounded-lg p-2 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {mobileNavOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}
      {/* Teacher-only navigation */}
      <aside id="teacher-navigation" aria-label="Teacher navigation" className={`fixed left-0 top-0 z-50 flex h-dvh w-72 max-w-[90vw] flex-col overflow-y-auto bg-slate-dark text-white shadow-xl transition-transform duration-200 motion-reduce:transition-none lg:h-full lg:w-72 lg:max-w-none lg:translate-x-0 ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {/* Logo Header */}
        <div className="flex items-center gap-3 px-6 py-6 bg-slate-panel border-b border-white/10 shrink-0">
          <div className="w-9 h-9 bg-terracotta rounded-xl flex items-center justify-center font-bold text-lg text-white shadow-md">
            C
          </div>
          <div>
            <div className="font-serif text-xl font-bold tracking-tight text-white">Campus OS</div>
            <div className="text-[10px] text-white/50 tracking-wider uppercase font-medium">YOUR CAMPUS, IN ORDER</div>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-6">

          <div>
            <div className="text-[10px] text-white/40 uppercase tracking-widest mb-3 px-3 font-bold">
              Teacher Space
            </div>
            <div className="space-y-1">
              {NAV_TEACHER.map((item) => {
                const isActive = item.id === currentSection; // highlight active nav item
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-terracotta text-white shadow-md'
                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon className="w-5 h-5 opacity-80" />
                      <span>{item.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Footer tagline & User Profile */}
        <div className="p-4 border-t border-white/10 bg-slate-dark shrink-0">
          <div className="text-xs text-white/50 italic px-2 mb-4">
            ✨ Take it one thing at a time.<br />
            <span className="not-italic text-[11px] text-white/30">Campus tasks, kept together.</span>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/10 transition-colors text-left mb-3"
          >
            <div className="w-9 h-9 rounded-full bg-lavender/30 border border-lavender/50 flex items-center justify-center font-bold text-xs text-white">
              {fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('')}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-white truncate">{fullName}</div>
              <div className="text-xs text-white/50 truncate">{email || 'teacher account'}</div>
            </div>
            <div className="text-white/40 text-xs">▾</div>
          </button>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-red-500/20 hover:border-red-500/50 transition-colors text-left text-red-400"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Sign out</span>
          </button>
        </div>
      </aside>

      {/* Teacher Content Area */}
      <main className="min-h-screen overflow-x-hidden bg-[var(--cream)] px-4 pb-6 pt-20 sm:px-6 lg:ml-72 lg:p-8">
        {/* Teacher Header */}
        <header className="mb-8 max-w-2xl">
          <h1 className="mb-2 text-3xl font-serif font-bold tracking-tight text-[var(--dark)] sm:text-4xl">
            Welcome, {fullName}
          </h1>
          <p className="text-[var(--muted)] text-lg">
            Your teacher panel
          </p>
        </header>

        {/* Page content */}
        <div className="prose lg:prose-xl max-w-none">
          {pageContent}
        </div>
      </main>
    </div>
  );
}
