import React, { useState, useRef, useEffect } from 'react';
import {
    Printer, X, Plus, ChevronDown, Check, FileText,
    ZoomIn, ZoomOut, Maximize2, RotateCcw
} from 'lucide-react';

export type PaperSizeType =
    | 'Letter'
    | 'Tabloid'
    | 'Legal'
    | 'Statement'
    | 'Executive'
    | 'A3'
    | 'A4'
    | 'A5'
    | 'JIS B4'
    | 'JIS B5'
    | '80mm';

export interface PrintSettings {
    printer: string;
    orientation: 'Portrait' | 'Landscape';
    paperSize: PaperSizeType;
    photoSize: 'Full page' | 'Half page' | 'Card slip';
    pageMargins: 'Normal' | 'Narrow' | 'Minimum' | 'None';
    fit: 'Fill page' | 'Fit to page' | 'Actual size';
}

interface PrintSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onPrintConfirm?: (settings: PrintSettings) => void;
    onAfterPrint?: () => void;
    previewContent: React.ReactNode;
    defaultPaperSize?: PaperSizeType;
    defaultOrientation?: 'Portrait' | 'Landscape';
    documentTitle?: string;
}

interface SheetDimensions {
    w: number; // width in px at reference 96 DPI
    h: number; // height in px at reference 96 DPI
}

const paperPixelSizes: Record<PaperSizeType, SheetDimensions> = {
    'Letter': { w: 816, h: 1056 },
    'Tabloid': { w: 1056, h: 1632 },
    'Legal': { w: 816, h: 1344 },
    'Statement': { w: 528, h: 816 },
    'Executive': { w: 696, h: 1008 },
    'A3': { w: 1123, h: 1587 },
    'A4': { w: 794, h: 1123 },
    'A5': { w: 559, h: 794 },
    'JIS B4': { w: 971, h: 1376 },
    'JIS B5': { w: 688, h: 971 },
    '80mm': { w: 340, h: 750 }
};

const paperDimensionsText: Record<PaperSizeType, string> = {
    'Letter': '8.50" × 11.00"',
    'Tabloid': '11.00" × 17.00"',
    'Legal': '8.50" × 14.00"',
    'Statement': '5.50" × 8.50"',
    'Executive': '7.25" × 10.50"',
    'A3': '11.69" × 16.54"',
    'A4': '8.27" × 11.69"',
    'A5': '5.83" × 8.27"',
    'JIS B4': '10.12" × 14.33"',
    'JIS B5': '7.17" × 10.12"',
    '80mm': '3.15" Roll (Thermal POS)'
};

export const PrintSettingsModal: React.FC<PrintSettingsModalProps> = ({
    isOpen,
    onClose,
    onPrintConfirm,
    onAfterPrint,
    previewContent,
    defaultPaperSize = 'A4',
    defaultOrientation = 'Portrait',
    documentTitle = 'Patient Official Record'
}) => {
    const [printer, setPrinter] = useState<string>('Microsoft Print to PDF');
    const [orientation, setOrientation] = useState<'Portrait' | 'Landscape'>(defaultOrientation);
    const [paperSize, setPaperSize] = useState<PaperSizeType>(defaultPaperSize);
    const [photoSize, setPhotoSize] = useState<'Full page' | 'Half page' | 'Card slip'>('Full page');
    const [pageMargins, setPageMargins] = useState<'Normal' | 'Narrow' | 'Minimum' | 'None'>('Normal');
    const [fit, setFit] = useState<'Fill page' | 'Fit to page' | 'Actual size'>('Actual size');
    const [showMoreSettings, setShowMoreSettings] = useState(false);
    const [copies, setCopies] = useState<number>(1);
    const [includeBackground, setIncludeBackground] = useState<boolean>(true);

    // Zoom and preview viewport sizing (defaults to 100% actual size)
    const containerRef = useRef<HTMLDivElement>(null);
    const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({ width: 600, height: 600 });
    const [zoomMode, setZoomMode] = useState<'fit' | 'custom'>('custom');
    const [customZoom, setCustomZoom] = useState<number>(1.0);

    // Reset zoom to 100% (Actual size) every time preview modal opens
    useEffect(() => {
        if (!isOpen) return;
        setZoomMode('custom');
        setCustomZoom(1.0);
        setFit('Actual size');
        const timer = setTimeout(() => {
            if (containerRef.current) {
                containerRef.current.scrollTop = 0;
            }
        }, 60);
        return () => clearTimeout(timer);
    }, [isOpen]);

    // Measure preview viewport on mount/resize
    useEffect(() => {
        if (!isOpen) return;

        const updateSize = () => {
            if (containerRef.current) {
                const rect = containerRef.current.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0) {
                    setContainerSize({ width: rect.width, height: rect.height });
                }
            }
        };

        const timer = setTimeout(updateSize, 50);

        window.addEventListener('resize', updateSize);
        return () => {
            clearTimeout(timer);
            window.removeEventListener('resize', updateSize);
        };
    }, [isOpen]);

    // Escape key to close print modal
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    // Calculate actual pixel width/height for current paper size & orientation
    const baseDimensions = paperPixelSizes[paperSize] || paperPixelSizes['A4'];
    const isLandscape = orientation === 'Landscape' && paperSize !== '80mm';
    const sheetW = isLandscape ? baseDimensions.h : baseDimensions.w;
    const sheetH = isLandscape ? baseDimensions.w : baseDimensions.h;

    // Calculate fit-to-window scale factor with comfortable padding
    const paddingAround = 48;
    const availW = Math.max(150, containerSize.width - paddingAround);
    const availH = Math.max(150, containerSize.height - paddingAround);
    const fitScale = Math.min(availW / sheetW, availH / sheetH);

    // Final effective scale
    const effectiveScale = zoomMode === 'fit'
        ? Math.min(fitScale, 1.2)
        : customZoom;

    const handleZoomIn = () => {
        setZoomMode('custom');
        setCustomZoom(prev => Math.min(1.5, Math.round((prev + 0.1) * 10) / 10));
    };

    const handleZoomOut = () => {
        setZoomMode('custom');
        setCustomZoom(prev => Math.max(0.3, Math.round((prev - 0.1) * 10) / 10));
    };

    const handleFitReset = () => {
        setZoomMode('fit');
        setFit('Fit to page');
    };

    const handleActualSize = () => {
        setZoomMode('custom');
        setCustomZoom(1.0);
        setFit('Actual size');
    };

    const getPageSizeRule = (size: PaperSizeType, orient: 'Portrait' | 'Landscape') => {
        if (size === '80mm') return '80mm auto';
        const isOrientLandscape = orient === 'Landscape';
        switch (size) {
            case 'Letter': return isOrientLandscape ? '11in 8.5in' : '8.5in 11in';
            case 'Tabloid': return isOrientLandscape ? '17in 11in' : '11in 17in';
            case 'Legal': return isOrientLandscape ? '14in 8.5in' : '8.5in 14in';
            case 'Statement': return isOrientLandscape ? '8.5in 5.5in' : '5.5in 8.5in';
            case 'Executive': return isOrientLandscape ? '10.5in 7.25in' : '7.25in 10.5in';
            case 'A3': return isOrientLandscape ? '420mm 297mm' : '297mm 420mm';
            case 'A4': return isOrientLandscape ? '297mm 210mm' : '210mm 297mm';
            case 'A5': return isOrientLandscape ? '210mm 148mm' : '148mm 210mm';
            case 'JIS B4': return isOrientLandscape ? '364mm 257mm' : '257mm 364mm';
            case 'JIS B5': return isOrientLandscape ? '257mm 182mm' : '182mm 257mm';
            default: return isOrientLandscape ? '297mm 210mm' : '210mm 297mm';
        }
    };

    const handleExecutePrint = () => {
        const settings: PrintSettings = {
            printer,
            orientation,
            paperSize,
            photoSize,
            pageMargins,
            fit
        };

        // Inject dynamic @page rules based on user settings
        let styleEl = document.getElementById('dynamic-page-print-size');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'dynamic-page-print-size';
            document.head.appendChild(styleEl);
        }

        const sizeParam = getPageSizeRule(paperSize, orientation);
        const marginParam = pageMargins === 'None'
            ? '0mm'
            : pageMargins === 'Narrow'
                ? '4mm'
                : pageMargins === 'Minimum'
                    ? '2mm'
                    : '8mm';

        styleEl.innerHTML = `
            @page {
                size: ${sizeParam} !important;
                margin: ${marginParam} !important;
            }
        `;

        // Update target slip container class
        const slip = document.getElementById('printable-slip');
        if (slip) {
            slip.classList.remove('size-a4', 'size-a5', 'size-thermal', 'size-letter', 'size-tabloid', 'size-legal');
            slip.classList.add(paperSize === '80mm' ? 'size-thermal' : `size-${paperSize.toLowerCase().replace(/\s+/g, '-')}`);
            if (orientation === 'Landscape') {
                slip.classList.add('print-landscape');
            } else {
                slip.classList.remove('print-landscape');
            }
        }

        if (onPrintConfirm) {
            onPrintConfirm(settings);
        }

        let printFinished = false;
        const handleAfterPrint = () => {
            if (printFinished) return;
            printFinished = true;
            window.removeEventListener('afterprint', handleAfterPrint);
            onAfterPrint?.();
        };
        window.addEventListener('afterprint', handleAfterPrint, { once: true });

        onClose();

        setTimeout(() => {
            try {
                window.print();
            } catch {
                handleAfterPrint();
            }
        }, 120);
    };

    const getPaddingStyle = () => {
        if (pageMargins === 'None') return 'p-1';
        if (pageMargins === 'Minimum') return 'p-2 sm:p-3';
        if (pageMargins === 'Narrow') return 'p-3 sm:p-4';
        return 'p-4 sm:p-6';
    };

    return (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-1.5 sm:p-3 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-[98vw] max-w-[1560px] h-[96vh] flex flex-col md:flex-row overflow-hidden border border-[#DCE5EA]">

                {/* Left Side: Chrome-Style Live Document Preview (Enlarged) */}
                <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#E8EEF2]">
                    {/* Dark Preview Toolbar */}
                    <div className="flex justify-between items-center px-3.5 py-1.5 bg-[#102A3A] text-white border-b border-black/20 shrink-0">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-white shrink-0">Print Preview</span>
                            <span className="text-[10px] font-mono font-bold bg-[#006B63] text-white border border-teal-300/40 px-2 py-0.5 rounded truncate">
                                {paperSize} • {orientation}
                            </span>
                            <span className="text-xs text-white truncate hidden lg:inline max-w-[320px]">
                                {documentTitle}
                            </span>
                        </div>

                        {/* Interactive Zoom Toolbar */}
                        <div className="flex items-center gap-1 bg-white/10 px-2 py-1 rounded-lg border border-white/20 shrink-0">
                            <button
                                type="button"
                                onClick={handleZoomOut}
                                className="p-1 text-white hover:text-white hover:bg-white/15 rounded transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-300"
                                title="Zoom Out"
                            >
                                <ZoomOut size={13} />
                            </button>
                            <span className="text-[11px] font-mono font-bold text-white min-w-[38px] text-center select-none">
                                {Math.round(effectiveScale * 100)}%
                            </span>
                            <button
                                type="button"
                                onClick={handleZoomIn}
                                className="p-1 text-white hover:text-white hover:bg-white/15 rounded transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-300"
                                title="Zoom In"
                            >
                                <ZoomIn size={13} />
                            </button>
                            <div className="w-px h-3 bg-white/20 mx-1" />
                            <button
                                type="button"
                                onClick={handleFitReset}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-300 ${zoomMode === 'fit' ? 'bg-[#006B63] text-white shadow-xs' : 'text-white hover:bg-white/15'}`}
                                title="Fit whole sheet in window"
                            >
                                Fit Page
                            </button>
                            <button
                                type="button"
                                onClick={handleActualSize}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-300 ${zoomMode === 'custom' && customZoom === 1 ? 'bg-[#006B63] text-white shadow-xs' : 'text-white hover:bg-white/15'}`}
                                title="100% Actual size"
                            >
                                100%
                            </button>
                        </div>
                    </div>

                    {/* Virtual Sheet Desktop (Canvas area) */}
                    <div
                        ref={containerRef}
                        className="flex-1 overflow-auto p-3 sm:p-5 flex custom-scrollbar relative"
                    >
                        {/* Outer wrapper has EXACT rendered pixel bounding box */}
                        <div
                            className="m-auto transition-all duration-150"
                            style={{
                                width: Math.round(sheetW * effectiveScale),
                                height: Math.round(sheetH * effectiveScale),
                                flexShrink: 0
                            }}
                        >
                            {/* Inner Scaled Sheet Container */}
                            <div
                                className="shadow-xl ring-1 ring-[#B9C8D0] rounded bg-white overflow-hidden origin-top-left"
                                style={{
                                    width: sheetW,
                                    height: sheetH,
                                    transform: `scale(${effectiveScale})`,
                                    transformOrigin: 'top left'
                                }}
                            >
                                <div className={`w-full h-full overflow-y-auto custom-scrollbar text-black bg-white ${getPaddingStyle()}`}>
                                    {previewContent}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Status Bar */}
                    <div className="px-4 py-1 bg-[#102A3A] border-t border-black/20 flex justify-between items-center text-[10px] text-[#DCE5EA] shrink-0">
                        <span>Sheet: <strong className="text-white">{paperSize}</strong> ({paperDimensionsText[paperSize]})</span>
                        <span className="text-[#DCE5EA]">1 of 1 Page</span>
                        <span className="hidden sm:inline">Margins: <strong className="text-[#DCE5EA]">{pageMargins}</strong></span>
                    </div>
                </div>

                {/* Right Side: Standard Compact Print Settings Panel (Slim & Structured) */}
                <div className="w-full md:w-[280px] lg:w-[290px] bg-white border-l border-slate-200 flex flex-col h-full shrink-0">
                    {/* Settings Panel Content (Scrollable) */}
                    <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 custom-scrollbar text-[#172B36]">
                        {/* Title Bar */}
                        <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                            <h2 className="text-sm font-bold text-[#172B36] flex items-center gap-1.5">
                                <Printer size={16} className="text-[#006B63]" /> Print Settings
                            </h2>
                            <button
                                onClick={onClose}
                                className="p-1 rounded-md text-[#172B36] hover:text-[#172B36] hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#006B63]"
                                title="Close dialog (Esc)"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* 1. Printer Destination */}
                        <div className="space-y-0.5">
                            <label className="text-[11px] font-semibold text-[#172B36] block">Printer</label>
                            <div className="relative">
                                <select
                                    value={printer}
                                    onChange={(e) => setPrinter(e.target.value)}
                                    className="w-full bg-white border border-[#AEBCC5] rounded-lg px-2.5 py-1.5 text-xs text-[#172B36] font-medium outline-none focus:border-[#006B63] focus:ring-2 focus:ring-[#006B63]/20 transition-all appearance-none cursor-pointer"
                                >
                                    <option value="Microsoft Print to PDF">Microsoft Print to PDF</option>
                                    <option value="Default System Printer">Default System Printer</option>
                                    <option value="Save as PDF">Save as PDF</option>
                                    <option value="POS Thermal Printer (80mm)">POS Thermal Receipt Printer</option>
                                </select>
                                <ChevronDown size={14} className="absolute right-2.5 top-2 text-[#172B36] pointer-events-none" />
                            </div>
                            <button
                                type="button"
                                onClick={() => alert("To add a physical printer, configure it in Windows Settings > Bluetooth & Devices > Printers & Scanners.")}
                                className="text-[10px] text-[#006B63] hover:text-[#00564F] font-semibold flex items-center gap-0.5 mt-0.5 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#006B63]"
                            >
                                <Plus size={12} /> Add a printer
                            </button>
                        </div>

                        {/* 2. Orientation */}
                        <div className="space-y-0.5">
                            <label className="text-[11px] font-semibold text-[#172B36] block">Orientation</label>
                            <div className="relative">
                                <select
                                    value={orientation}
                                    onChange={(e) => setOrientation(e.target.value as any)}
                                    className="w-full bg-white border border-[#AEBCC5] rounded-lg px-2.5 py-1.5 text-xs text-[#172B36] font-medium outline-none focus:border-[#006B63] focus:ring-2 focus:ring-[#006B63]/20 transition-all appearance-none cursor-pointer"
                                >
                                    <option value="Portrait">Portrait (Vertical)</option>
                                    <option value="Landscape">Landscape (Horizontal)</option>
                                </select>
                                <ChevronDown size={14} className="absolute right-2.5 top-2 text-[#172B36] pointer-events-none" />
                            </div>
                        </div>

                        {/* 3. Paper Size */}
                        <div className="space-y-0.5">
                            <label className="text-[11px] font-semibold text-[#172B36] block">Paper size</label>
                            <div className="relative">
                                <select
                                    value={paperSize}
                                    onChange={(e) => setPaperSize(e.target.value as PaperSizeType)}
                                    className="w-full bg-white border border-[#AEBCC5] rounded-lg px-2.5 py-1.5 text-xs text-[#172B36] font-medium outline-none focus:border-[#006B63] focus:ring-2 focus:ring-[#006B63]/20 transition-all appearance-none cursor-pointer"
                                >
                                    <option value="Letter">Letter (8.50" × 11.00")</option>
                                    <option value="Tabloid">Tabloid (11.00" × 17.00")</option>
                                    <option value="Legal">Legal (8.50" × 14.00")</option>
                                    <option value="Statement">Statement (5.50" × 8.50")</option>
                                    <option value="Executive">Executive (7.25" × 10.50")</option>
                                    <option value="A3">A3 (11.69" × 16.54")</option>
                                    <option value="A4">A4 (8.27" × 11.69")</option>
                                    <option value="A5">A5 (5.83" × 8.27")</option>
                                    <option value="JIS B4">JIS B4 (10.12" × 14.33")</option>
                                    <option value="JIS B5">JIS B5 (7.17" × 10.12")</option>
                                    <option value="80mm">80mm POS Roll (Thermal Slip)</option>
                                </select>
                                <ChevronDown size={14} className="absolute right-2.5 top-2 text-[#172B36] pointer-events-none" />
                            </div>
                            <span className="text-[10px] text-[#64748B] block font-medium">
                                {paperDimensionsText[paperSize]}
                            </span>
                        </div>

                        {/* 4. Photo size / Output Layout */}
                        <div className="space-y-0.5">
                            <label className="text-[11px] font-semibold text-[#172B36] block">Photo size</label>
                            <div className="relative">
                                <select
                                    value={photoSize}
                                    onChange={(e) => setPhotoSize(e.target.value as any)}
                                    className="w-full bg-white border border-[#AEBCC5] rounded-lg px-2.5 py-1.5 text-xs text-[#172B36] font-medium outline-none focus:border-[#006B63] focus:ring-2 focus:ring-[#006B63]/20 transition-all appearance-none cursor-pointer"
                                >
                                    <option value="Full page">Full page</option>
                                    <option value="Half page">Half page (Compact)</option>
                                    <option value="Card slip">Card slip</option>
                                </select>
                                <ChevronDown size={14} className="absolute right-2.5 top-2 text-[#172B36] pointer-events-none" />
                            </div>
                        </div>

                        {/* 5. Page Margins */}
                        <div className="space-y-0.5">
                            <label className="text-[11px] font-semibold text-[#172B36] block">Page Margins</label>
                            <div className="relative">
                                <select
                                    value={pageMargins}
                                    onChange={(e) => setPageMargins(e.target.value as any)}
                                    className="w-full bg-white border border-[#AEBCC5] rounded-lg px-2.5 py-1.5 text-xs text-[#172B36] font-medium outline-none focus:border-[#006B63] focus:ring-2 focus:ring-[#006B63]/20 transition-all appearance-none cursor-pointer"
                                >
                                    <option value="Normal">Normal (8mm)</option>
                                    <option value="Narrow">Narrow (4mm)</option>
                                    <option value="Minimum">Minimum (2mm)</option>
                                    <option value="None">None (0mm)</option>
                                </select>
                                <ChevronDown size={14} className="absolute right-2.5 top-2 text-[#172B36] pointer-events-none" />
                            </div>
                        </div>

                        {/* 6. Fit */}
                        <div className="space-y-0.5">
                            <label className="text-[11px] font-semibold text-[#172B36] block">Fit</label>
                            <div className="relative">
                                <select
                                    value={fit}
                                    onChange={(e) => {
                                        const val = e.target.value as any;
                                        setFit(val);
                                        if (val === 'Fit to page' || val === 'Fill page') {
                                            setZoomMode('fit');
                                        } else {
                                            setZoomMode('custom');
                                            setCustomZoom(1.0);
                                        }
                                    }}
                                    className="w-full bg-white border border-[#AEBCC5] rounded-lg px-2.5 py-1.5 text-xs text-[#172B36] font-medium outline-none focus:border-[#006B63] focus:ring-2 focus:ring-[#006B63]/20 transition-all appearance-none cursor-pointer"
                                >
                                    <option value="Fit to page">Fit to page (Full view)</option>
                                    <option value="Fill page">Fill page (Expanded)</option>
                                    <option value="Actual size">Actual size (100%)</option>
                                </select>
                                <ChevronDown size={14} className="absolute right-2.5 top-2 text-[#172B36] pointer-events-none" />
                            </div>
                        </div>

                        {/* More settings toggle */}
                        <div className="pt-0.5">
                            <button
                                type="button"
                                onClick={() => setShowMoreSettings(!showMoreSettings)}
                                className="text-[11px] text-[#006B63] hover:text-[#00564F] font-bold flex items-center gap-1 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#006B63]"
                            >
                                <ChevronDown size={13} className={`transition-transform duration-200 ${showMoreSettings ? 'rotate-180' : ''}`} />
                                More settings
                            </button>

                            {showMoreSettings && (
                                    <div className="mt-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2 text-xs text-[#172B36] animate-in fade-in duration-150">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] text-[#172B36] font-semibold">Number of Copies:</span>
                                        <input
                                            type="number"
                                            min="1"
                                            max="10"
                                            value={copies}
                                            onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
                                            className="w-14 px-2 py-0.5 text-center bg-white border border-slate-300 rounded font-bold text-xs"
                                        />
                                    </div>
                            <label className="flex items-center gap-1.5 text-[11px] text-[#172B36] font-medium cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={includeBackground}
                                            onChange={(e) => setIncludeBackground(e.target.checked)}
                                            className="rounded text-[#006B63] focus:ring-[#006B63]"
                                        />
                                        <span>Print Background Graphics</span>
                                    </label>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Bottom Action Buttons (Pinned at bottom, compact) */}
                    <div className="p-3 border-t border-slate-200 bg-white flex gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={handleExecutePrint}
                            className="flex-1 py-2 bg-[#006B63] hover:bg-[#00564F] active:bg-[#00564F] text-white font-bold text-xs rounded-lg shadow-sm active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006B63]"
                        >
                            <Printer size={14} /> Print
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-[#172B36] font-bold text-xs rounded-lg transition-all cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006B63]"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PrintSettingsModal;
