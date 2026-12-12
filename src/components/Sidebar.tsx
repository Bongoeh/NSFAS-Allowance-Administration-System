import React, { useState } from 'react';
import {
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  SlidersHorizontal,
  UserCheck,
  X,
} from 'lucide-react';
import { ActiveTab, SystemUser } from '../types/nsfas';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  currentUser: SystemUser;
  users: SystemUser[];
  onSwitchUser: (userId: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: '01. Overview & Process', icon: LayoutDashboard },
  { id: 'data', label: '02. Source Lists & Data', icon: Database },
  { id: 'verification', label: '03. Verification & Sign-Off', icon: ClipboardCheck },
  { id: 'payment', label: '04. Payment Batch', icon: FileSpreadsheet },
  { id: 'rates', label: '05. Allowance Rates', icon: SlidersHorizontal },
  { id: 'audit', label: '06. Audit & Reports', icon: History },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  currentUser,
  users,
  onSwitchUser,
  mobileOpen,
  onCloseMobile,
}) => {
  const [logoError, setLogoError] = useState(false);

  const sidebarContent = (
    <aside className="flex h-full w-[268px] flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-4">
        <div className="flex items-start justify-between gap-2">
          {!logoError ? (
            <img
              src="/assets/aistudio/image_6575e128.png"
              alt="Durban University of Technology Financial Aid"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-auto min-w-0 flex-1 object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="grid grid-cols-2 gap-0.5 shrink-0" aria-hidden="true">
                <span className="h-2.5 w-2.5 bg-[#6EB5C0]" />
                <span className="h-2.5 w-2.5 bg-[#8B2D89]" />
                <span className="h-2.5 w-2.5 bg-[#D91E2A]" />
                <span className="h-2.5 w-2.5 bg-[#198754]" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                DUT Financial Aid
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden shrink-0"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2.5 text-xs font-medium text-slate-500">
          NSFAS Allowance Administration
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        <div className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B365D] ${
                  isActive
                    ? 'bg-[#EEF2F7] font-semibold text-[#1B365D]'
                    : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#1B365D]' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="border-t border-slate-200 bg-slate-50/70 p-4">
        <label
          htmlFor="active-staff-select"
          className="flex items-center gap-1.5 text-xs font-medium text-slate-500"
        >
          <UserCheck className="h-3.5 w-3.5 text-[#1B365D]" />
          <span>Active Staff Session</span>
        </label>
        <select
          id="active-staff-select"
          value={currentUser.userId}
          onChange={(e) => onSwitchUser(e.target.value)}
          className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-[#1B365D] focus:outline-none focus:ring-1 focus:ring-[#1B365D]"
        >
          {users.map((u) => (
            <option key={u.userId} value={u.userId}>
              {u.name} — {u.role === 'VERIFIER_1' ? 'Verifier 1' : u.role === 'VERIFIER_2' ? 'Verifier 2' : u.role === 'FINANCE_OFFICER' ? 'Finance' : 'Admin'}
            </option>
          ))}
        </select>
        <div className="mt-2 text-xs text-slate-500">
          <div className="font-medium text-slate-800">{currentUser.roleLabel}</div>
          <div className="truncate text-[11px] text-slate-500">{currentUser.department}</div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{sidebarContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
