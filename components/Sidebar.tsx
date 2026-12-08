
import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { MENU_GROUPS } from '../constants';
import { Eye, ChevronLeft, ChevronRight, ChevronDown, X } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { motion } from 'motion/react';

const sidebarActiveItem = 'border border-teal-700/20 bg-gradient-to-r from-[#007e77] to-[#005f5b] text-white shadow-[0_8px_16px_-4px_rgba(0,100,95,0.28)]';
const sidebarInactiveItem = 'bg-transparent text-slate-950 hover:bg-[#80D8D0] hover:text-black';
const sidebarSectionHeading = 'ml-1 border-l-[3px] border-[#00877F] py-0.5 pl-3 text-xs font-black text-slate-950 uppercase tracking-[0.2em] mb-1';
const sidebarSubmenuPanel = 'relative rounded-2xl border border-[#CBE9E5] bg-[#E8F5F3]/85 p-1.5 shadow-sm shadow-teal-900/[0.06] before:pointer-events-none before:absolute before:left-[14px] before:top-[48px] before:bottom-5 before:w-0.5 before:rounded-full before:bg-teal-400/80';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  autoHide?: boolean;
  setAutoHide?: (autoHide: boolean) => void;
  mobileOpen?: boolean;
  setMobileOpen?: (open: boolean) => void;
  onHoverChange?: (hovered: boolean) => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  setIsOpen,
  autoHide = false,
  setAutoHide,
  mobileOpen = false,
  setMobileOpen,
  onHoverChange
}) => {
  const { hasPermission } = useData();
  const location = useLocation();
  const [isHovered, setIsHovered] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set(['OPD']));
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);

  const setHoveredState = (hovered: boolean) => {
    setIsHovered(hovered);
    onHoverChange?.(hovered);
  };

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isAllowed = (name: string) => {
    return hasPermission(name, 'list') || hasPermission(name, 'view');
  };

  useEffect(() => {
    const currentPath = location.pathname.replace(/\/+$/, '') || '/';
    const activeExpandableGroup = MENU_GROUPS.find(group =>
      ('collapsible' in group && group.collapsible && group.items.some(item => item.path === currentPath)) ||
      ('submenus' in group && group.submenus?.some(submenu => submenu.items.some(item => item.path === currentPath)))
    );
    if (!activeExpandableGroup) return;
    const activeSubmenu = 'submenus' in activeExpandableGroup
      ? activeExpandableGroup.submenus?.find(submenu => submenu.items.some(item => item.path === currentPath))
      : undefined;
    setExpandedGroups(previous => {
      const next = new Set(previous).add(activeExpandableGroup.group);
      if (activeSubmenu) next.add(`${activeExpandableGroup.group}/${activeSubmenu.group}`);
      return next;
    });
  }, [location.pathname]);

  const handleMouseEnter = () => {
    if (isMobile) return;
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (autoHide) {
      setHoveredState(true);
    }
  };

  const handleMouseLeave = () => {
    if (isMobile) return;
    if (autoHide) {
      hoverTimeoutRef.current = setTimeout(() => {
        setHoveredState(false);
      }, 200);
    }
  };

  useEffect(() => {
    if (!autoHide) {
      setHoveredState(false);
    }
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, [autoHide]);

  const isExpanded = isMobile ? true : (autoHide ? isHovered : isOpen);
  const isSlimEdge = !isMobile && !isExpanded && autoHide;

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobile && mobileOpen && (
        <div
          onClick={() => setMobileOpen?.(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
        />
      )}

      <motion.div
        initial={false}
        animate={
          isMobile
            ? {
              x: mobileOpen ? 0 : -320,
              width: 280
            }
            : {
              x: 0,
              width: isExpanded ? 260 : (isSlimEdge ? 20 : 80)
            }
        }
        transition={{ duration: 0.25, ease: 'easeInOut' }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`text-black h-screen flex flex-col fixed left-0 top-0 z-50 border-r border-[#CBE9E5] overflow-x-hidden print:hidden ${isMobile
          ? 'shadow-2xl'
          : (isExpanded && autoHide
            ? 'shadow-2xl ring-1 ring-teal-900/10'
            : 'shadow-[0_4px_30px_rgba(8,94,89,0.08)]')
          }`}
        style={{
          backgroundImage: "radial-gradient(ellipse 75% 80% at 82% 35%, rgba(0,150,136,0.12), transparent 72%), linear-gradient(180deg, rgba(247,252,251,0.99) 0%, rgba(247,252,251,0.99) 72%, rgba(247,252,251,0.92) 86%, rgba(247,252,251,0.68) 95%, rgba(247,252,251,0) 100%), url('/sidebar-background.png')",
          backgroundPosition: 'top right, top left, right center',
          backgroundSize: '100% 230px, 100% 230px, cover',
          backgroundRepeat: 'no-repeat, no-repeat, no-repeat',
          backgroundAttachment: 'scroll'
        }}
      >
        {/* Slim Edge indicator when Auto Hide is active and collapsed to edge */}
        {isSlimEdge ? (
          <div className="h-full w-full flex flex-col items-center justify-between py-6 pointer-events-none select-none">
            <div className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></div>
            <ChevronRight size={14} className="text-teal-600 animate-pulse" />
            <div className="w-1 h-8 rounded-full bg-teal-400/50"></div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="h-12 flex items-center justify-between px-2.5 border-b border-teal-100/80 flex-shrink-0 relative">
              <div className={`flex items-center gap-2 min-w-0 ${!isExpanded ? 'justify-center w-full' : 'flex-1 mr-1'}`}>
                <div
                  className="w-10 h-10 bg-gradient-to-br from-teal-500 to-teal-800 rounded-xl flex items-center justify-center shadow-md shadow-teal-900/20 cursor-pointer hover:scale-105 transition-transform flex-shrink-0"
                  onClick={() => {
                    if (autoHide) {
                      setIsHovered(true);
                    } else if (!isOpen) {
                      setIsOpen(true);
                    }
                  }}
                >
                  <Eye className="w-5 h-5 text-white" />
                </div>
                {isExpanded && (
                  <div className="flex flex-col min-w-0">
                    <span className="font-black text-[15px] tracking-tight uppercase leading-none text-slate-950 truncate">VISIONARY</span>
                    <span className="text-[10px] font-black tracking-[0.16em] text-teal-700 uppercase mt-0.5 truncate">HMS ERP</span>
                  </div>
                )}
              </div>

              {isMobile ? (
                <button
                  type="button"
                  onClick={() => setMobileOpen?.(false)}
                  className="p-1.5 text-black hover:text-black hover:bg-slate-100 rounded-lg transition-all cursor-pointer"
                  title="Close Menu"
                >
                  <X size={18} />
                </button>
              ) : isExpanded ? (
                <div className="flex items-center gap-1 flex-shrink-0">
                  {setAutoHide && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAutoHide(!autoHide);
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all border cursor-pointer shrink-0 ${autoHide
                        ? 'bg-teal-50 text-teal-700 border-teal-300 shadow-2xs ring-1 ring-teal-200'
                        : 'bg-white text-black border-slate-200 hover:text-black hover:bg-slate-50'
                        }`}
                      title={autoHide ? "Auto-Hide is ON (Hides when mouse leaves, opens when hovering left). Click to turn OFF." : "Click to enable Auto-Hide (Automatically opens on hover)"}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${autoHide ? 'bg-teal-500 animate-pulse' : 'bg-slate-300'}`}></span>
                      <span className="whitespace-nowrap font-bold">Auto-Hide</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(!isOpen)}
                    className="text-black hover:text-black p-1 rounded-lg hover:bg-slate-100 transition-all cursor-pointer shrink-0"
                    title={isOpen ? "Collapse Sidebar" : "Expand Sidebar"}
                  >
                    <ChevronLeft size={16} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (autoHide) {
                      setAutoHide?.(false);
                      setIsOpen(true);
                    } else {
                      setIsOpen(!isOpen);
                    }
                  }}
                  className="absolute -right-3 top-8 bg-teal-500 text-white rounded-full p-1 shadow-xl hover:scale-110 z-[60] border-2 border-white cursor-pointer transition-all"
                  title={autoHide ? "Auto Hide is ON (Hover to expand, or click to pin open)" : "Expand Sidebar"}
                >
                  <ChevronRight size={12} />
                </button>
              )}
            </div>

            {/* Navigation Groups */}
            <div className="flex-1 overflow-y-auto py-3 px-3 space-y-4 custom-scrollbar">
              {MENU_GROUPS.map((group) => {
                const allowedGroupItems = group.items.filter(i => isAllowed('permission' in i && typeof i.permission === 'string' ? i.permission : i.name));
                const nestedGroups = 'submenus' in group ? group.submenus : [];
                const allowedNestedGroups = nestedGroups?.map(submenu => ({
                  ...submenu,
                  items: submenu.items.filter(item => isAllowed('permission' in item && typeof item.permission === 'string' ? item.permission : item.name))
                })).filter(submenu => submenu.items.length > 0) || [];
                const navEntries = allowedGroupItems.flatMap(item => [
                  { kind: 'item' as const, item },
                  ...allowedNestedGroups.filter(submenu => submenu.after === item.name).map(submenu => ({ kind: 'submenu' as const, submenu }))
                ]);
                navEntries.push(...allowedNestedGroups
                  .filter(submenu => !submenu.after || !allowedGroupItems.some(item => item.name === submenu.after))
                  .map(submenu => ({ kind: 'submenu' as const, submenu })));
                if (allowedGroupItems.length === 0 && allowedNestedGroups.length === 0) return null;
                const isCollapsible = 'collapsible' in group && group.collapsible;
                const isGroupExpanded = !isCollapsible || expandedGroups.has(group.group);
                const hasNestedMenu = allowedNestedGroups.length > 0;
                const currentPath = location.pathname.replace(/\/+$/, '') || '/';
                const isGroupActive = navEntries.some(entry => entry.kind === 'item'
                  ? entry.item.path === currentPath
                  : entry.submenu.items.some(item => item.path === currentPath));

                return (
                  <div key={group.group} className="space-y-1">
                    {isExpanded && (
                      <h4 className={sidebarSectionHeading}>{group.group}</h4>
                    )}
                    {isCollapsible ? (
                      <button
                        type="button"
                        aria-expanded={isGroupExpanded}
                        onClick={() => setExpandedGroups(previous => {
                          const next = new Set(previous);
                          if (next.has(group.group)) next.delete(group.group);
                          else next.add(group.group);
                          return next;
                        })}
                        className={`group flex w-full items-center rounded-xl py-2.5 text-xs font-black uppercase tracking-[0.18em] transition-all duration-200 ${isGroupActive ? `${sidebarActiveItem} hover:from-[#00736d] hover:to-[#005b56]` : 'text-slate-950 hover:bg-[#80D8D0] hover:text-black'} ${isExpanded ? 'gap-2 px-3' : 'justify-center px-1'}`}
                        title={!isExpanded ? group.group : undefined}
                      >
                        {'icon' in group && group.icon && <group.icon size={15} className={`shrink-0 ${isGroupActive ? 'text-white' : 'text-teal-700 group-hover:text-black'}`} />}
                        {isExpanded && <><span className="flex-1 text-left">{group.group}</span>{isGroupExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</>}
                      </button>
                    ) : null}
                    {isGroupExpanded && <div className={`space-y-1 ${hasNestedMenu ? sidebarSubmenuPanel : ''}`}>
                      {navEntries.map(entry => {
                        if (entry.kind === 'item') {
                          const { item } = entry;
                          return <NavLink
                            key={item.name}
                            to={item.path}
                            end
                            onClick={() => { if (isMobile) setMobileOpen?.(false); }}
                            className={({ isActive }) => `
                            flex items-center gap-3 rounded-[1.2rem] transition-all duration-200 group relative
                            ${'parent' in item && item.parent ? 'ml-5 px-3 py-1.5 text-[13px] before:absolute before:-left-3 before:top-0 before:h-1/2 before:w-px before:bg-teal-400/80 after:absolute after:-left-3 after:top-1/2 after:h-px after:w-3 after:bg-teal-400/80' : 'px-4 py-1.5'}
                            ${isActive ? sidebarActiveItem : sidebarInactiveItem}
                            ${!isExpanded && 'justify-center mx-1'}
                          `}
                            title={!isExpanded ? ('label' in item && item.label ? item.label : item.name) : ''}
                          >
                            {({ isActive }) => <>
                              {'parent' in item && item.parent && <span className={`absolute -left-[15px] top-1/2 z-10 h-1.5 w-1.5 -translate-y-1/2 rounded-full ring-2 ring-white ${isActive ? 'bg-white' : 'bg-teal-500'}`} />}
                              <item.icon className={`${'parent' in item && item.parent ? 'w-3.5 h-3.5' : 'w-4 h-4'} flex-shrink-0 transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
                              {isExpanded && <span className={`${'parent' in item && item.parent ? 'text-sm' : 'text-[15px]'} font-bold tracking-tight`}>{'label' in item && item.label ? item.label : item.name}</span>}
                              {isActive && !isExpanded && <div className="absolute left-0 w-1 h-6 bg-teal-500 rounded-r-full"></div>}
                            </>}
                          </NavLink>;
                        }
                        const { submenu } = entry;
                        const submenuKey = `${group.group}/${submenu.group}`;
                        const isSubmenuExpanded = expandedGroups.has(submenuKey);
                        const isSubmenuActive = submenu.items.some(item => item.path === currentPath);
                        return <div key={submenuKey} className={`space-y-1 ${isSubmenuExpanded ? 'rounded-xl border border-[#CBE9E5]/80 bg-white/60 p-1 shadow-sm shadow-teal-900/[0.03]' : ''}`}>
                          <button
                            type="button"
                            aria-expanded={isSubmenuExpanded}
                            onClick={() => setExpandedGroups(previous => {
                              const next = new Set(previous);
                              if (next.has(submenuKey)) next.delete(submenuKey);
                              else next.add(submenuKey);
                              return next;
                            })}
                            className={`group relative ml-5 flex w-[calc(100%-1.25rem)] items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-all duration-200 before:absolute before:-left-3 before:top-0 before:h-1/2 before:w-px before:bg-teal-400/80 after:absolute after:-left-3 after:top-1/2 after:h-px after:w-3 after:bg-teal-400/80 ${isSubmenuActive ? sidebarActiveItem : sidebarInactiveItem} ${isExpanded ? '' : 'justify-center'}`}
                            title={!isExpanded ? submenu.group : undefined}
                          >
                            <span aria-hidden="true" className={`absolute -left-[15px] top-1/2 z-10 h-1.5 w-1.5 -translate-y-1/2 rounded-full ring-2 ring-white ${isSubmenuActive ? 'bg-white' : 'bg-teal-500'}`} />
                            <submenu.icon size={14} className={`shrink-0 ${isSubmenuActive ? 'text-white' : 'text-teal-700 group-hover:text-black'}`} />
                            {isExpanded && <><span className="flex-1 text-left">{submenu.group}</span>{isSubmenuExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</>}
                          </button>
                          {isSubmenuExpanded && <div className="relative ml-3 space-y-1 border-l-2 border-teal-400/70 py-1 pl-1">
                            {submenu.items.map(item => <NavLink
                              key={item.name}
                              to={item.path}
                              end
                              onClick={() => { if (isMobile) setMobileOpen?.(false); }}
                              className={({ isActive }) => `relative ml-5 flex w-[calc(100%-1.25rem)] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-all duration-200 before:absolute before:-left-2 before:top-1/2 before:h-px before:w-2 before:bg-teal-400/80 after:absolute after:-left-[11px] after:top-1/2 after:h-2 after:w-2 after:-translate-y-1/2 after:rounded-full ${isActive ? sidebarActiveItem + ' after:bg-white after:ring-2 after:ring-teal-700' : sidebarInactiveItem + ' after:bg-teal-500 after:ring-2 after:ring-[#E8F5F3]'}`}
                              title={!isExpanded ? item.name : undefined}
                            >
                              {({ isActive }) => <><item.icon className={`h-3.5 w-3.5 flex-shrink-0 ${isActive ? 'scale-110' : ''}`} /><span className="truncate">{item.name}</span></>}
                            </NavLink>)}
                          </div>}
                        </div>;
                      })}
                    </div>}
                  </div>
                );
              })}
            </div>

            {/* Developer Info footer */}
            <div className="px-2 py-2 border-t border-teal-100/80 flex-shrink-0">
              {isExpanded ? (
                <div className="px-2 py-1 text-center">
                  <p className="mb-0.5 flex items-center justify-center gap-2 text-[9px] font-black text-teal-900/65 uppercase tracking-[0.2em]"><span className="w-7 border-t border-dotted border-teal-400/70" />Developed by<span className="w-7 border-t border-dotted border-teal-400/70" /></p>
                  <p className="text-[11px] font-black text-teal-800 uppercase tracking-[0.12em] mb-0.5">BUSINESS ERP SYSTEM</p>
                </div>
              ) : (
                <div className="flex justify-center">
                  <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center text-teal-600 font-black text-xs" title="BUSINESS ERP SYSTEM">BE</div>
                </div>
              )}
            </div>
          </>
        )}
      </motion.div>
    </>
  );
};

export default Sidebar;
