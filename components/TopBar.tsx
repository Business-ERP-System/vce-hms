
import React, { useState, useRef, useEffect } from 'react';
import { Search, Bell, Settings, User, ChevronDown, Command, Coins, LogOut, Shield, Menu, BookOpen } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { UserRole } from '../types';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import GlobalQuickAccess from './GlobalQuickAccess';
import GlobalSearch from './GlobalSearch';
import { MENU_GROUPS } from '../constants';

interface TopBarProps {
  sidebarOpen: boolean;
  onOpenCommandPalette: () => void;
  autoHide?: boolean;
  onToggleMobileMenu?: () => void;
  sidebarHovered?: boolean;
}

const TopBar: React.FC<TopBarProps> = ({
  sidebarOpen,
  onOpenCommandPalette,
  autoHide = false,
  onToggleMobileMenu,
  sidebarHovered = false
}) => {
  const { currentUser, role, switchRole, logout } = useAuth();
  const { currency } = useData();
  const navigate = useNavigate();
  const location = useLocation();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRoleSwitch = (newRole: UserRole) => {
    switchRole(newRole);
    setIsProfileOpen(false);
    navigate('/');
  };

  const isSidebarExpanded = autoHide ? sidebarHovered : sidebarOpen;
  const fallbackManualTopic = location.pathname === '/patients/register' ? 'Patient Registration'
    : location.pathname === '/patients' ? 'Patient List'
      : location.pathname === '/emr' ? 'Medical Records & Clinical Hub'
        : location.pathname === '/vat-room' ? 'VAT Room Management'
          : location.pathname === '/general-doctors' ? 'General Doctors'
            : location.pathname === '/refraction-room' ? 'Refraction Room Management'
              : location.pathname.startsWith('/opd/clinic/cataract') ? 'Cataract Clinic — Room 22'
                : location.pathname.startsWith('/opd/clinic/retina') ? 'Retina Clinic — Room 27'
                  : location.pathname.startsWith('/opd/clinic/glaucoma') ? 'Glaucoma Clinic — Room 21'
                    : location.pathname.startsWith('/opd/clinic/cornea') ? 'Cornea Clinic — Room 15'
                      : location.pathname === '/opd' ? 'OPD Queue'
                        : location.pathname === '/post-op-follow-up' ? 'Post-Op Follow-up'
                          : location.pathname === '/e-prescription' ? 'E-Prescription'
                            : location.pathname === '/ipd' ? 'IPD & Bed Mgmt'
                              : location.pathname === '/ot' ? 'OT & Surgeries'
                                : location.pathname === '/lab' ? 'Lab & Diagnostics'
                                  : location.pathname === '/billing' ? 'Billing & POS'
                                    : location.pathname === '/pharmacy' ? 'Pharmacy & Optical'
                                      : location.pathname === '/finance' ? 'Financial Ledger'
                                        : location.pathname === '/appointments' ? 'Appointments'
                                          : location.pathname === '/reports' ? 'Reports & Analytics'
                                            : location.pathname === '/settings' ? 'System Settings'
                                              : location.pathname === '/dashboard' || location.pathname === '/' ? 'Dashboard' : 'Introduction';
  const currentManualEntry = MENU_GROUPS.flatMap(group => [
    ...group.items,
    ...(('submenus' in group && Array.isArray(group.submenus)) ? group.submenus.flatMap(submenu => submenu.items) : [])
  ]).find(item => item.path === location.pathname);
  const manualLabel = currentManualEntry && 'label' in currentManualEntry && typeof currentManualEntry.label === 'string'
    ? currentManualEntry.label
    : undefined;
  const manualTopic: string = manualLabel || currentManualEntry?.name || fallbackManualTopic;

  return (
    <div
      className={`fixed top-0 right-0 h-14 bg-white/80 backdrop-blur-2xl border-b border-slate-200/50 z-30 flex items-center justify-between px-3 sm:px-4 md:px-5 lg:px-6 transition-all duration-300 print:hidden ${isSidebarExpanded
        ? 'left-0 md:left-[80px] lg:left-[260px]'
        : (autoHide ? 'left-0' : 'left-0 md:left-[80px]')
        }`}
    >
      <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0 mr-2 sm:mr-4">
        {/* Mobile Hamburger Menu Button */}
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="p-1.5 -ml-1 text-black hover:text-black hover:bg-slate-100 rounded-xl md:hidden transition-all flex-shrink-0 cursor-pointer"
          title="Open Navigation Menu"
        >
          <Menu size={20} />
        </button>

        {/* Global branding / system status */}
        <div className="hidden sm:flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-xs font-black tracking-tight text-black uppercase">VCE-HMS Enterprise</span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        {/* Global Search Engine – Application-Wide Search */}
        <GlobalSearch />

        <button
          type="button"
          onClick={() => navigate(`/manual?topic=${encodeURIComponent(manualTopic)}`)}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-bold text-slate-700 shadow-sm hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 transition-colors"
          title={`Help for ${manualTopic}`}
          aria-label={`Open user manual: ${manualTopic}`}
        >
          <BookOpen size={15} className="text-teal-700" />
          <span className="hidden xl:inline">Help</span>
        </button>

        {/* Global Quick Access '+' Button & Dropdown */}
        <GlobalQuickAccess />

        <div className="hidden lg:flex items-center gap-1.5">
          {/* Keyboard Shortcuts Help */}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1', bubbles: true }))}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200/80 border border-slate-200/80 rounded-xl text-xs font-bold text-black hover:text-black transition-all cursor-pointer"
            title="Keyboard Shortcuts Guide (F1 or ?)"
          >
            <Command size={13} className="text-teal-600" />
            <span className="font-mono text-[11px] font-bold">F1</span>
          </button>

          {/* Currency Toggle */}
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-100 rounded-xl text-xs font-black text-black hover:bg-slate-50 transition-all shadow-sm uppercase tracking-widest"
            aria-label="Currency: Bangladeshi Taka"
            title="Bangladeshi Taka"
          >
            <Coins size={14} className="text-amber-500" />
            {currency}
          </div>

          <button className="p-1.5 text-black hover:text-teal-600 hover:bg-teal-50 rounded-lg transition-all relative group">
            <Bell className="w-5 h-5 group-hover:shake" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border border-white animate-pulse"></span>
          </button>
        </div>

        <div className="h-6 w-px bg-slate-200 mx-0.5 sm:mx-1"></div>

        {/* Profile & Role Switcher */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className={`flex items-center gap-3 cursor-pointer hover:bg-slate-50 p-1 pr-3 rounded-xl transition-all border ${isProfileOpen ? 'bg-slate-50 border-slate-200 shadow-inner' : 'border-transparent'}`}
          >
            <div className="w-8 h-8 bg-gradient-to-br from-slate-800 to-slate-900 rounded-lg flex items-center justify-center text-teal-400 text-sm font-bold shadow-md border border-white/10">
              {currentUser.charAt(0)}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-sm font-black text-black leading-tight uppercase tracking-tighter">{currentUser}</p>
              <div className="flex items-center gap-1 text-xs font-black text-teal-600 uppercase tracking-[0.2em]">
                {role} <ChevronDown size={10} className={`transition-transform duration-300 ${isProfileOpen ? 'rotate-180' : ''}`} />
              </div>
            </div>
          </button>

          <AnimatePresence>
            {isProfileOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute top-full right-0 mt-3 w-72 bg-white rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.1)] border border-slate-100 py-4 z-50 overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-slate-50 bg-slate-50/50 mb-2">
                  <p className="text-xs font-black text-black uppercase tracking-[0.2em] mb-1">Active Identity</p>
                  <div className="flex items-center gap-2">
                    <Shield size={14} className="text-teal-500" />
                    <p className="text-sm font-black text-black uppercase tracking-tighter">{role}</p>
                  </div>
                </div>
                <div className="max-h-[300px] overflow-y-auto custom-scrollbar px-2">
                  {Object.values(UserRole).map((r) => (
                    <button
                      key={r}
                      onClick={() => handleRoleSwitch(r)}
                      className={`w-full text-left px-4 py-3 rounded-2xl text-sm hover:bg-slate-50 transition-all flex items-center justify-between group ${role === r ? 'bg-teal-50/50' : ''}`}
                    >
                      <div className="flex flex-col">
                        <span className={`font-black text-xs uppercase tracking-tight ${role === r ? 'text-teal-700' : 'text-black'}`}>{r}</span>
                        <span className="text-xs text-black group-hover:text-black font-bold uppercase tracking-widest">Switch Profile</span>
                      </div>
                      {role === r && <div className="w-2 h-2 rounded-full bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.5)]"></div>}
                    </button>
                  ))}
                </div>

                <div className="border-t border-slate-50 mt-4 pt-4 px-4">
                  <button
                    onClick={logout}
                    className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-2xl transition-all text-xs font-black uppercase tracking-widest"
                  >
                    <LogOut size={16} /> Terminate Session
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default TopBar;
