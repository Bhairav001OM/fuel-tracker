import { BarChart3, Clock, Fuel, User } from 'lucide-react';

const TABS = [
  { id: 'fuel', label: 'Fuel', icon: Fuel },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function BottomNav({ activeTab, onChange }) {
  const handleTabClick = (id) => {
    if (navigator.vibrate) navigator.vibrate(12);
    onChange(id);
  };

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-2 pt-2 pb-safe">
      <div className="grid grid-cols-4 gap-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => handleTabClick(id)}
              className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 ${
                active
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'animate-icon-bounce' : ''}`} />
              <span className="text-[11px] font-semibold">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}