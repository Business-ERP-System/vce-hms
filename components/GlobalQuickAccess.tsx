import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  PlusCircle,
  UserPlus,
  Stethoscope,
  Bed,
  CalendarPlus,
  Receipt,
  Pill,
  Glasses,
  Activity,
  Eye,
  Microscope,
  Scissors,
  Tent,
  UserCheck,
  BedDouble,
  Search,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { UserRole } from '../types';

export interface QuickAccessItem {
  id: string;
  name: string;
  module: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  iconBg: string;
  iconColor: string;
  path: string;
  state?: Record<string, any>;
  permissionModule?: string;
  permissionAction?: 'view' | 'list' | 'add';
}

export const QUICK_ACCESS_ITEMS: QuickAccessItem[] = [
  {
    id: 'new-patient-registration',
    name: 'New Patient Registration',
    module: 'Registration',
    icon: UserPlus,
    iconBg: 'bg-blue-50 text-blue-600',
    iconColor: 'text-blue-600',
    path: '/patients/register',
    permissionModule: 'Patient Registration',
    permissionAction: 'add'
  },
  {
    id: 'new-opd-patient',
    name: 'New OPD Patient',
    module: 'OPD',
    icon: Stethoscope,
    iconBg: 'bg-teal-50 text-teal-600',
    iconColor: 'text-teal-600',
    path: '/opd',
    state: { openNewConsultation: true },
    permissionModule: 'OPD Queue'
  },
  {
    id: 'new-ipd-patient',
    name: 'New IPD Patient',
    module: 'IPD',
    icon: Bed,
    iconBg: 'bg-indigo-50 text-indigo-600',
    iconColor: 'text-indigo-600',
    path: '/ipd',
    state: { openAdmission: true },
    permissionModule: 'IPD & Bed Mgmt'
  },
  {
    id: 'new-appointment',
    name: 'New Appointment',
    module: 'Appointment',
    icon: CalendarPlus,
    iconBg: 'bg-emerald-50 text-emerald-600',
    iconColor: 'text-emerald-600',
    path: '/appointments',
    state: { openNewModal: true },
    permissionModule: 'Appointments'
  },
  {
    id: 'new-bill',
    name: 'New Bill',
    module: 'Billing & POS',
    icon: Receipt,
    iconBg: 'bg-teal-50 text-teal-700',
    iconColor: 'text-teal-700',
    path: '/billing',
    state: { view: 'create_bill' },
    permissionModule: 'Billing & POS'
  },
  {
    id: 'new-pharmacy-bill',
    name: 'New Pharmacy Bill',
    module: 'Pharmacy',
    icon: Pill,
    iconBg: 'bg-amber-50 text-amber-600',
    iconColor: 'text-amber-600',
    path: '/pharmacy',
    state: { tab: 'pharmacy_pos' },
    permissionModule: 'Pharmacy & Optical'
  },
  {
    id: 'new-optical-bill',
    name: 'New Optical Bill',
    module: 'Optical',
    icon: Glasses,
    iconBg: 'bg-purple-50 text-purple-600',
    iconColor: 'text-purple-600',
    path: '/pharmacy',
    state: { tab: 'vision_pos' },
    permissionModule: 'Pharmacy & Optical'
  },
  {
    id: 'opd-queue',
    name: 'OPD Queue',
    module: 'OPD',
    icon: Activity,
    iconBg: 'bg-teal-50 text-teal-700',
    iconColor: 'text-teal-700',
    path: '/opd',
    permissionModule: 'OPD Queue'
  },
  {
    id: 'new-refraction',
    name: 'New Refraction',
    module: 'Refraction',
    icon: Eye,
    iconBg: 'bg-sky-50 text-sky-600',
    iconColor: 'text-sky-600',
    path: '/opd',
    state: { stage: 'Refraction' },
    permissionModule: 'OPD Queue'
  },
  {
    id: 'new-investigation',
    name: 'New Investigation',
    module: 'Investigation',
    icon: Microscope,
    iconBg: 'bg-sky-50 text-sky-700',
    iconColor: 'text-sky-700',
    path: '/lab',
    state: { openNewOrder: true },
    permissionModule: 'Lab & Diagnostics'
  },
  {
    id: 'new-surgery-booking',
    name: 'New Surgery Booking',
    module: 'Surgery / OT',
    icon: Scissors,
    iconBg: 'bg-rose-50 text-rose-600',
    iconColor: 'text-rose-600',
    path: '/ot',
    state: { openBookingModal: true },
    permissionModule: 'OT & Surgeries'
  },
  {
    id: 'new-eye-camp',
    name: 'New Eye Camp',
    module: 'Eye Camps',
    icon: Tent,
    iconBg: 'bg-violet-50 text-violet-600',
    iconColor: 'text-violet-600',
    path: '/campaigns',
    state: { openNewCamp: true },
    permissionModule: 'Outreach Camps'
  },
  {
    id: 'camp-patient-registration',
    name: 'Camp Patient Registration',
    module: 'Registration',
    icon: UserCheck,
    iconBg: 'bg-teal-50 text-teal-800',
    iconColor: 'text-teal-800',
    path: '/patients/register',
    state: { serviceType: 'Camp' },
    permissionModule: 'Patient Registration'
  },
  {
    id: 'ipd-bed-management',
    name: 'IPD & Bed Management',
    module: 'IPD & Beds',
    icon: BedDouble,
    iconBg: 'bg-indigo-50 text-indigo-700',
    iconColor: 'text-indigo-700',
    path: '/ipd',
    permissionModule: 'IPD & Bed Mgmt'
  }
];

export const GlobalQuickAccess: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const { role } = useAuth();
  const { hasPermission } = useData();

  // Role-based permission filtering
  const authorizedShortcuts = useMemo(() => {
    return QUICK_ACCESS_ITEMS.filter(item => {
      if (role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN) {
        return true;
      }
      if (!item.permissionModule) {
        return true;
      }
      return (
        hasPermission(item.permissionModule, item.permissionAction || 'view') ||
        hasPermission(item.permissionModule, 'list') ||
        hasPermission(item.permissionModule, 'add')
      );
    });
  }, [role, hasPermission]);

  // Search filter
  const filteredShortcuts = useMemo(() => {
    if (!searchQuery.trim()) return authorizedShortcuts;
    const q = searchQuery.toLowerCase().trim();
    return authorizedShortcuts.filter(item =>
      item.name.toLowerCase().includes(q) ||
      item.module.toLowerCase().includes(q)
    );
  }, [authorizedShortcuts, searchQuery]);

  // Auto-focus input when opened
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Scroll active item into view
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const selectedElement = listRef.current.children[selectedIndex] as HTMLElement;
    if (selectedElement) {
      selectedElement.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, isOpen]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Keyboard navigation & global shortcut (Alt + Q or Ctrl + Shift + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle Quick Access with Alt + Q or Ctrl + Shift + K (dedicated Ctrl + K belongs to Global Search)
      if (
        (e.altKey && (e.key === 'q' || e.key === 'Q')) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'k' || e.key === 'K'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(prev => !prev);
        return;
      }

      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (filteredShortcuts.length > 0 ? (prev + 1) % filteredShortcuts.length : 0));
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (filteredShortcuts.length > 0 ? (prev - 1 + filteredShortcuts.length) % filteredShortcuts.length : 0));
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredShortcuts.length > 0 && filteredShortcuts[selectedIndex]) {
          handleExecute(filteredShortcuts[selectedIndex]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, filteredShortcuts, selectedIndex]);

  const handleExecute = (item: QuickAccessItem) => {
    setIsOpen(false);
    navigate(item.path, { state: item.state });
  };

  return (
    <div className="relative inline-block" ref={containerRef}>
      {/* Global Quick Access '+' Button */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        title="Quick Access (Alt + Q)"
        aria-label="Quick Access"
        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-600/30 ${
          isOpen
            ? 'bg-teal-800 text-white ring-2 ring-teal-500/40 shadow-md'
            : 'bg-teal-700 hover:bg-teal-800 text-white active:scale-95'
        }`}
      >
        <Plus size={20} strokeWidth={2.5} className={`transition-transform duration-200 ${isOpen ? 'rotate-45' : ''}`} />
      </button>

      {/* Quick Access Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="absolute right-0 top-full mt-2 w-[calc(100vw-32px)] sm:w-[420px] max-w-[420px] bg-white rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.18)] border border-slate-200/90 z-50 overflow-hidden flex flex-col font-sans"
            style={{ maxHeight: 'calc(100vh - 90px)' }}
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-white select-none">
              <div className="flex items-center gap-2">
                <PlusCircle size={18} className="text-teal-700" />
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">Quick Access</h3>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-0.5 text-[10px] sm:text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 rounded-md shadow-2xs">
                  Alt + Q
                </kbd>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors sm:hidden"
                  title="Close"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="p-3 pb-2 bg-white border-b border-slate-50">
              <div className="relative">
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Search quick actions..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSelectedIndex(0);
                  }}
                  className="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-500/10 transition-all font-medium"
                />
              </div>
            </div>

            {/* Shortcuts List */}
            <div
              ref={listRef}
              className="overflow-y-auto px-2 py-1.5 space-y-1 max-h-[380px] custom-scrollbar"
            >
              {filteredShortcuts.map((item, index) => {
                const isSelected = index === selectedIndex;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleExecute(item)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all cursor-pointer group ${
                      isSelected
                        ? 'bg-teal-50/90 border border-teal-200/90 text-teal-950 shadow-2xs'
                        : 'hover:bg-slate-50 border border-transparent text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-transform ${
                          isSelected ? 'scale-105 shadow-2xs' : ''
                        } ${item.iconBg}`}
                      >
                        <Icon size={16} className={item.iconColor} />
                      </div>
                      <span
                        className={`text-xs sm:text-sm font-bold truncate ${
                          isSelected ? 'text-teal-950' : 'text-slate-800'
                        }`}
                      >
                        {item.name}
                      </span>
                    </div>

                    <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200/70 px-2.5 py-0.5 rounded-full flex-shrink-0">
                      {item.module}
                    </span>
                  </button>
                );
              })}

              {filteredShortcuts.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400 font-medium italic">
                  No quick actions found matching "{searchQuery}"
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center gap-4 text-[11px] text-slate-500 font-medium select-none">
              <span className="flex items-center gap-1">
                <span className="text-slate-700 font-bold">↑ ↓</span> Navigate
              </span>
              <span className="flex items-center gap-1">
                <span className="text-slate-700 font-bold">Enter</span> Open
              </span>
              <span className="flex items-center gap-1">
                <span className="text-slate-700 font-bold">Esc</span> Close
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GlobalQuickAccess;
