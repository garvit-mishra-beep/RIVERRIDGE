import React from 'react';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  href?: string;
}

export interface SidebarNavSection {
  title?: string;
  items: SidebarNavItem[];
}

export interface WorkerSidebarProps {
  sections: SidebarNavSection[];
  activeItemId: string;
  onSelect: (id: string) => void;
  workerName?: string;
  workerRole?: string;
  isCollapsed?: boolean;
  className?: string;
}

export const WorkerSidebar: React.FC<WorkerSidebarProps> = ({
  sections,
  activeItemId,
  onSelect,
  workerName = 'Meera Patel',
  workerRole = 'Production Lead',
  isCollapsed = false,
  className = '',
}) => {
  return (
    <aside className={`h-full bg-[#1A1A1A] border-r border-[#2A2A2A] text-[#E5E5E5] flex flex-col justify-between ${
      isCollapsed ? 'w-16' : 'w-64'
    } transition-all duration-200 select-none ${className}`}>
      {/* Brand Header */}
      <div>
        <div className="h-14 px-4 flex items-center border-b border-[#2A2A2A] gap-2.5">
          <div className="w-6 h-6 bg-[#7A1C30] flex items-center justify-center rounded-[2px] font-serif font-bold text-white text-xs shrink-0">
            R
          </div>
          {!isCollapsed && (
            <div className="flex flex-col">
              <span className="font-serif text-xs tracking-wider text-white font-semibold">
                RIVERRIDGE
              </span>
              <span className="text-[9px] uppercase tracking-widest text-[#9E9E9E] font-sans">
                WORKSPACE
              </span>
            </div>
          )}
        </div>

        {/* Navigation Sections */}
        <nav className="p-3 flex flex-col gap-5 overflow-y-auto" role="navigation">
          {sections.map((sec, idx) => (
            <div key={idx} className="flex flex-col gap-1">
              {sec.title && !isCollapsed && (
                <span className="px-3 text-[10px] uppercase tracking-[0.15em] font-semibold text-[#666666] mb-1">
                  {sec.title}
                </span>
              )}

              {sec.items.map((item) => {
                const isActive = activeItemId === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item.id)}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-medium rounded-full transition-colors cursor-pointer text-left focus:outline-none ${
                      isActive
                        ? 'bg-[#7A1C30] text-white font-semibold shadow-sm'
                        : 'text-[#B0B0B0] hover:bg-[#2A2A2A] hover:text-white'
                    }`}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                    {!isCollapsed && item.badge !== undefined && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                        isActive ? 'bg-[#54111F] text-white' : 'bg-[#333333] text-[#CCCCCC]'
                      }`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Footer / Worker Persona */}
      <div className="p-3 border-t border-[#2A2A2A]">
        <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-[2px] hover:bg-[#2A2A2A] transition-colors">
          <div className="w-7 h-7 rounded-full bg-[#333333] border border-[#444444] text-[#E5E5E5] flex items-center justify-center font-semibold text-xs shrink-0">
            {workerName.charAt(0)}
          </div>
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-medium text-white truncate">{workerName}</span>
              <span className="text-[10px] text-[#9E9E9E] truncate">{workerRole}</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
