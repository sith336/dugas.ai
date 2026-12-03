import { useState, useRef, useEffect } from 'react';
import { Clock, Trash2 } from 'lucide-react';
import { WorkflowResult } from '../types';

export type ActiveTab = 'workspace' | 'how-it-works';

interface NavbarProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  history: WorkflowResult[];
  onSelectHistory: (item: WorkflowResult) => void;
  onClearHistory: () => void;
}

export function Navbar({
  activeTab,
  onNavigate,
  history,
  onSelectHistory,
  onClearHistory,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  return (
    <header className="w-full bg-white border-b border-[#EAEAEF]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <div className="flex items-center gap-10">
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D38F5] rounded-lg"
          >
            <span className="w-8 h-8 rounded-[9px] bg-[#6D38F5] text-white font-display font-bold text-lg flex items-center justify-center shadow-xs group-hover:bg-[#5B26E5] transition-colors">
              d
            </span>
            <span className="font-display font-bold text-[18px] tracking-tight text-[#171923]">
              dugas.ai
            </span>
          </button>

          <nav className="flex items-center gap-6" aria-label="Primary">
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D38F5] rounded ${
                activeTab === 'workspace'
                  ? 'text-[#6D38F5]'
                  : 'text-[#5A5D6C] hover:text-[#171923]'
              }`}
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => onNavigate('how-it-works')}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D38F5] rounded ${
                activeTab === 'how-it-works'
                  ? 'text-[#6D38F5]'
                  : 'text-[#5A5D6C] hover:text-[#171923]'
              }`}
            >
              How it works
            </button>
          </nav>
        </div>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Recent drafts"
            title="Recent drafts"
            className="w-9 h-9 rounded-full bg-[#EFEAFE] text-[#6D38F5] font-display font-semibold text-xs flex items-center justify-center hover:bg-[#E4DCFD] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D38F5]"
          >
            JD
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white border border-[#E6E6EE] rounded-2xl shadow-lg p-4 z-50">
              <div className="flex items-center justify-between mb-3">
                <span className="font-display font-semibold text-sm text-[#171923]">
                  Recent drafts
                </span>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[#646778] hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#646778]">
                  Your completed drafts will appear here for quick access.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectHistory(item);
                        setMenuOpen(false);
                      }}
                      className="w-full text-left p-2.5 rounded-xl border border-[#EAEAEF] hover:border-[#6D38F5]/40 hover:bg-[#F8F6FF] transition-colors"
                    >
                      <div className="font-medium text-xs text-[#171923] truncate">
                        {item.humanized.title}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#646778]">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span className="capitalize">{item.format}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.settings.tone}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
