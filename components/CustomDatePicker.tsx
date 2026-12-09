import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';

interface CustomDatePickerProps {
    name?: string;
    value: string; // YYYY-MM-DD
    onChange: (e: { target: { name: string; value: string } }) => void;
    placeholder?: string;
    required?: boolean;
    className?: string;
    onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
    id?: string;
    displayFormat?: 'DD-MM-YYYY' | 'DD/MM/YYYY';
    portal?: boolean;
    strictValidation?: boolean;
}

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

// Convert YYYY-MM-DD to DD-MM-YYYY for display
const toDisplayDate = (isoStr: string, displayFormat: 'DD-MM-YYYY' | 'DD/MM/YYYY'): string => {
    if (!isoStr) return '';
    const parts = isoStr.split('-');
    if (parts.length === 3) {
        const separator = displayFormat === 'DD/MM/YYYY' ? '/' : '-';
        return `${parts[2]}${separator}${parts[1]}${separator}${parts[0]}`;
    }
    return isoStr;
};

// Convert DD-MM-YYYY or YYYY-MM-DD to standard YYYY-MM-DD
const toIsoDate = (input: string, strictValidation = false): string => {
    if (!input) return '';
    const clean = input.trim();
    // Match DD-MM-YYYY or DD/MM/YYYY
    const dmy = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) {
        const day = Number(dmy[1]);
        const month = Number(dmy[2]);
        const year = Number(dmy[3]);
        const parsed = new Date(year, month - 1, day);
        if (strictValidation && (month < 1 || month > 12 || day < 1 || parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day)) return '';
        const dd = String(day).padStart(2, '0');
        const mm = String(month).padStart(2, '0');
        const yyyy = dmy[3];
        return `${yyyy}-${mm}-${dd}`;
    }
    // Match YYYY-MM-DD
    const ymd = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (ymd) {
        const yyyy = ymd[1];
        const mm = ymd[2].padStart(2, '0');
        const dd = ymd[3].padStart(2, '0');
        const parsed = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
        if (strictValidation && (Number(mm) < 1 || Number(mm) > 12 || Number(dd) < 1 || parsed.getFullYear() !== Number(yyyy) || parsed.getMonth() !== Number(mm) - 1 || parsed.getDate() !== Number(dd))) return '';
        return `${yyyy}-${mm}-${dd}`;
    }
    return '';
};

export const CustomDatePicker: React.FC<CustomDatePickerProps> = ({
    name = 'dob',
    value,
    onChange,
    placeholder = 'dd-mm-yyyy',
    required = false,
    className = '',
    onKeyDown,
    id,
    displayFormat = 'DD-MM-YYYY',
    portal = false,
    strictValidation = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [viewMode, setViewMode] = useState<'calendar' | 'yearMonth'>('calendar');
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const [popupPosition, setPopupPosition] = useState<React.CSSProperties>({});

    // Initial display value in DD-MM-YYYY
    const [displayText, setDisplayText] = useState(() => toDisplayDate(value, displayFormat));

    // Keep displayText in sync when value changes externally (e.g., age calculation)
    useEffect(() => {
        setDisplayText(toDisplayDate(value, displayFormat));
        inputRef.current?.setCustomValidity('');
    }, [value, displayFormat]);

    // View state for current calendar month/year
    const parseInitialDate = () => {
        if (value) {
            const parts = value.split('-');
            if (parts.length === 3) {
                const y = parseInt(parts[0], 10);
                const m = parseInt(parts[1], 10) - 1;
                const d = parseInt(parts[2], 10);
                if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
                    return new Date(y, m, d);
                }
            }
        }
        return new Date();
    };

    const [viewDate, setViewDate] = useState<Date>(parseInitialDate);

    // Update viewDate when value changes
    useEffect(() => {
        if (value) {
            const parts = value.split('-');
            if (parts.length === 3) {
                const y = parseInt(parts[0], 10);
                const m = parseInt(parts[1], 10) - 1;
                const d = parseInt(parts[2], 10);
                if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
                    setViewDate(new Date(y, m, d));
                }
            }
        }
    }, [value]);

    // Close when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (containerRef.current && !containerRef.current.contains(target) && !popupRef.current?.contains(target)) {
                setIsOpen(false);
                setViewMode('calendar');
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (!isOpen || !portal) return;
        const updatePosition = () => {
            const anchor = containerRef.current?.getBoundingClientRect();
            if (!anchor) return;
            const width = Math.min(300, window.innerWidth - 24);
            const requestedHeight = viewMode === 'calendar' ? 360 : 420;
            const maxHeight = Math.max(180, Math.min(requestedHeight, window.innerHeight - 24));
            const below = window.innerHeight - anchor.bottom - 8;
            const above = anchor.top - 8;
            const placeAbove = below < maxHeight && above > below;
            const top = placeAbove
                ? Math.max(12, anchor.top - Math.min(maxHeight, above) - 8)
                : Math.min(anchor.bottom + 8, Math.max(12, window.innerHeight - maxHeight - 12));
            const left = Math.max(12, Math.min(anchor.left, window.innerWidth - width - 12));
            setPopupPosition({ position: 'fixed', top, left, width, maxHeight });
        };
        const frame = window.requestAnimationFrame(updatePosition);
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);
        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
        };
    }, [isOpen, portal, viewMode]);

    const viewYear = viewDate.getFullYear();
    const viewMonth = viewDate.getMonth();

    const handlePrevMonth = (e: React.MouseEvent) => {
        e.stopPropagation();
        setViewDate(new Date(viewYear, viewMonth - 1, 1));
    };

    const handleNextMonth = (e: React.MouseEvent) => {
        e.stopPropagation();
        setViewDate(new Date(viewYear, viewMonth + 1, 1));
    };

    const handleSelectDay = (day: number) => {
        const mm = String(viewMonth + 1).padStart(2, '0');
        const dd = String(day).padStart(2, '0');
        const iso = `${viewYear}-${mm}-${dd}`;
        setDisplayText(toDisplayDate(iso, displayFormat));
        inputRef.current?.setCustomValidity('');
        onChange({ target: { name, value: iso } });
        setIsOpen(false);
        setViewMode('calendar');

        // Trigger onKeyDown if enter behavior is requested
        if (inputRef.current) {
            inputRef.current.focus();
        }
    };

    const handleSelectDate = (date: Date) => {
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        const dd = String(date.getDate()).padStart(2, '0');
        const iso = `${date.getFullYear()}-${mm}-${dd}`;
        setViewDate(date);
        setDisplayText(toDisplayDate(iso, displayFormat));
        inputRef.current?.setCustomValidity('');
        onChange({ target: { name, value: iso } });
        setIsOpen(false);
        setViewMode('calendar');
        inputRef.current?.focus();
    };

    // User types into input box directly
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const text = e.target.value;
        setDisplayText(text);
        const iso = toIsoDate(text, strictValidation);
        if (iso) {
            e.target.setCustomValidity('');
            onChange({ target: { name, value: iso } });
            if (strictValidation) setDisplayText(toDisplayDate(iso, displayFormat));
        } else if (text.trim() === '') {
            e.target.setCustomValidity('');
            onChange({ target: { name, value: '' } });
        } else if (strictValidation) {
            e.target.setCustomValidity(`Enter a valid date as ${displayFormat}.`);
        }
    };

    const focusCalendarDay = (date: Date) => {
        setViewDate(new Date(date.getFullYear(), date.getMonth(), 1));
        window.requestAnimationFrame(() => {
            document.getElementById(`date-picker-day-${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`)?.focus();
        });
    };

    const handleCalendarDayKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, day: number) => {
        const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        const offset = offsets[event.key];
        if (offset !== undefined) {
            event.preventDefault();
            focusCalendarDay(new Date(viewYear, viewMonth, day + offset));
        } else if (event.key === 'Escape') {
            event.preventDefault();
            setIsOpen(false);
            inputRef.current?.focus();
        }
    };

    // Build calendar days
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sunday
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    // Check if a day is the selected date
    const isSelected = (day: number) => {
        if (!value) return false;
        const parts = value.split('-');
        if (parts.length !== 3) return false;
        const valYear = parseInt(parts[0], 10);
        const valMonth = parseInt(parts[1], 10) - 1;
        const valDay = parseInt(parts[2], 10);
        return valYear === viewYear && valMonth === viewMonth && valDay === day;
    };

    // Check if day is today
    const isToday = (day: number) => {
        const today = new Date();
        return (
            today.getFullYear() === viewYear &&
            today.getMonth() === viewMonth &&
            today.getDate() === day
        );
    };

    // Fast Year / Month switcher (supports past birth dates and future expiry dates)
    const yearsList = [];
    const currentYear = new Date().getFullYear();
    for (let y = currentYear + 20; y >= 1920; y--) {
        yearsList.push(y);
    }

    const calendarPopup = isOpen && (
        <div
            ref={popupRef}
            style={portal ? popupPosition : undefined}
            className={`${portal ? 'fixed overflow-y-auto' : 'absolute top-full left-0 mt-1 overflow-hidden'} z-[1000] bg-white rounded-lg shadow-2xl border border-slate-200 w-[280px] sm:w-[300px] max-w-[calc(100vw-1.5rem)] select-none animate-in fade-in zoom-in-95 duration-150`}
        >
                    {/* Header Banner - Matches Image with #009647 Vibrant Green */}
                    <div className="bg-[#009647] text-white px-3 py-2.5 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={handlePrevMonth}
                            className="w-6 h-6 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 flex items-center justify-center text-white transition-all cursor-pointer"
                            title="Previous Month"
                        >
                            <ChevronLeft size={16} />
                        </button>

                        <button
                            type="button"
                            onClick={() => setViewMode(prev => prev === 'calendar' ? 'yearMonth' : 'calendar')}
                            className="font-bold text-[17px] text-white hover:bg-white/15 px-2 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1"
                            title="Click to jump year or month"
                        >
                            <span>{MONTH_NAMES[viewMonth]} {viewYear}</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleNextMonth}
                            className="w-6 h-6 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 flex items-center justify-center text-white transition-all cursor-pointer"
                            title="Next Month"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>

                    {/* Fast Year/Month Picker View */}
                    {viewMode === 'yearMonth' ? (
                        <div className="p-3 bg-slate-50 space-y-2.5">
                            <div className="flex items-center justify-between border-b pb-1.5">
                                <span className="text-[13px] font-bold text-black">Quick Select Year & Month</span>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('calendar')}
                                    className="text-[12px] font-bold text-emerald-700 hover:underline"
                                >
                                    Done
                                </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-black uppercase">Year</label>
                                    <select
                                        value={viewYear}
                                        onChange={(e) => setViewDate(new Date(parseInt(e.target.value, 10), viewMonth, 1))}
                                        className="w-full p-1.5 bg-white border border-slate-200 rounded text-[14px] font-bold text-black outline-none"
                                        size={6}
                                    >
                                        {yearsList.map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-black uppercase">Month</label>
                                    <select
                                        value={viewMonth}
                                        onChange={(e) => setViewDate(new Date(viewYear, parseInt(e.target.value, 10), 1))}
                                        className="w-full p-1.5 bg-white border border-slate-200 rounded text-[14px] font-bold text-black outline-none"
                                        size={6}
                                    >
                                        {MONTH_NAMES.map((m, idx) => (
                                            <option key={m} value={idx}>{m}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setViewMode('calendar')}
                                className="w-full py-1.5 bg-[#009647] hover:bg-[#00823d] text-white text-[13px] font-bold rounded transition-all"
                            >
                                Show Calendar Days
                            </button>
                        </div>
                    ) : (
                        /* Normal Calendar View */
                        <div className="p-3 bg-white">
                            {/* Weekday Row: Su Mo Tu We Th Fr Sa */}
                            <div className="grid grid-cols-7 mb-1.5">
                                {WEEKDAY_NAMES.map(d => (
                                    <div
                                        key={d}
                                        className="text-center font-bold text-black text-[14px] py-0.5"
                                    >
                                        {d}
                                    </div>
                                ))}
                            </div>

                            {/* Days Grid */}
                            <div className="grid grid-cols-7 gap-y-1 gap-x-1 text-center">
                                {/* Previous month trailing days */}
                                {Array.from({ length: firstDayOfWeek }).map((_, i) => {
                                    const prevDayNum = daysInPrevMonth - firstDayOfWeek + i + 1;
                                    return (
                                        <div
                                            key={`prev-${i}`}
                                            className="h-8 flex items-center justify-center text-[14px] font-medium text-black pointer-events-none"
                                        >
                                            {prevDayNum}
                                        </div>
                                    );
                                })}

                                {/* Current month days */}
                                {Array.from({ length: daysInMonth }).map((_, i) => {
                                    const dayNum = i + 1;
                                    const sel = isSelected(dayNum);
                                    const tod = isToday(dayNum);

                                    return (
                                        <button
                                            key={dayNum}
                                            id={`date-picker-day-${viewYear}-${viewMonth}-${dayNum}`}
                                            type="button"
                                            tabIndex={sel || (!value && dayNum === 1) ? 0 : -1}
                                            onClick={() => handleSelectDay(dayNum)}
                                            onKeyDown={event => handleCalendarDayKeyDown(event, dayNum)}
                                            className={`h-8 w-full flex items-center justify-center text-[14px] rounded transition-all cursor-pointer ${sel
                                                ? 'bg-[#009647] text-white font-bold shadow-sm'
                                                : tod
                                                    ? 'text-[#009647] font-bold border border-[#009647] hover:bg-emerald-50'
                                                    : 'text-black font-medium hover:bg-slate-100 hover:text-black'
                                                }`}
                                        >
                                            {dayNum}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Footer quick action */}
                            <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[12px]">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const now = new Date();
                                        handleSelectDate(now);
                                    }}
                                    className="font-bold text-[#009647] hover:underline cursor-pointer"
                                >
                                    Today
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDisplayText('');
                                        onChange({ target: { name, value: '' } });
                                        setIsOpen(false);
                                    }}
                                    className="text-black hover:text-rose-600 font-semibold cursor-pointer"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    )}
        </div>
    );

    return (
        <div ref={containerRef} className="relative w-full">
            <div className="relative flex items-center">
                <input
                    ref={inputRef}
                    id={id || name}
                    type="text"
                    name={name}
                    required={required}
                    value={displayText}
                    onChange={handleInputChange}
                    onFocus={() => setIsOpen(true)}
                    onKeyDown={(e) => {
                        if (e.key === 'ArrowDown' && isOpen) {
                            e.preventDefault();
                            const selectedParts = value.split('-').map(Number);
                            const focusDate = selectedParts.length === 3
                                ? new Date(selectedParts[0], selectedParts[1] - 1, selectedParts[2])
                                : new Date(viewYear, viewMonth, new Date().getDate());
                            focusCalendarDay(focusDate);
                        } else if (e.key === 'Escape' && isOpen) {
                            e.preventDefault();
                            setIsOpen(false);
                        } else if (e.key === 'Enter') {
                            setIsOpen(false);
                        }
                        if (onKeyDown) onKeyDown(e);
                    }}
                    placeholder={placeholder}
                    className={`w-full px-2.5 py-1 pr-8 border border-slate-200 rounded-md text-[16px] font-medium text-black bg-white focus:ring-1 focus:ring-teal-500 outline-none ${className}`}
                />
                <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => {
                        setIsOpen(prev => !prev);
                        setViewMode('calendar');
                    }}
                    className="absolute right-2.5 text-black hover:text-black cursor-pointer p-0.5"
                    title="Open calendar"
                >
                    <CalendarIcon size={16} />
                </button>
            </div>
            {portal ? (calendarPopup && createPortal(calendarPopup, document.body)) : calendarPopup}
        </div>
    );
};
