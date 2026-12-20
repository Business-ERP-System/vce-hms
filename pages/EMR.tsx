
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { normalizeRoomCategory, useData } from '../contexts/DataContext';
import { Patient, PrescribedMedicine, Prescription, GlassPrescription } from '../types';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    ArrowLeft, Save, Eye, FileText, Pill, Eraser, Plus, Trash2,
    Sparkles, BrainCircuit, Activity, ChevronRight, PenTool,
    Search, Users, Thermometer, HeartPulse, Scale, UserCheck,
    ClipboardList, Clock, CheckCircle, Stethoscope, X, Camera, Scan,
    RefreshCw, Zap, Download, Mail, Glasses, ArrowRightLeft, Receipt, Check
} from 'lucide-react';
import { downloadPDF, shareToWhatsApp } from '../services/exportService';
import { GoogleGenAI } from "@google/genai";
import { useAuth } from '../contexts/AuthContext';
import { extractVitalsFromImage } from '../services/geminiService';

type ClinicalSuggestion = { value: string; detail?: string };
type ClinicianSuggestionHistory = { diagnoses: string[]; medicines: string[]; dosages: string[]; instructions: string[]; advice: string[] };

const emptySuggestionHistory = (): ClinicianSuggestionHistory => ({ diagnoses: [], medicines: [], dosages: [], instructions: [], advice: [] });
const readSuggestionHistory = (key: string): ClinicianSuggestionHistory => {
    try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null') as Partial<ClinicianSuggestionHistory> | null;
        if (!saved) return emptySuggestionHistory();
        return Object.fromEntries(['diagnoses', 'medicines', 'dosages', 'instructions', 'advice'].map(field => [field, Array.isArray(saved[field as keyof ClinicianSuggestionHistory]) ? saved[field as keyof ClinicianSuggestionHistory] : []])) as ClinicianSuggestionHistory;
    } catch { return emptySuggestionHistory(); }
};

const matchClinicalSuggestions = (options: ClinicalSuggestion[], query: string) => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return [];
    return options.filter(option => `${option.value} ${option.detail || ''}`.toLocaleLowerCase().includes(normalized)).slice(0, 8);
};

const isReusableAdvicePhrase = (value: string, patientName = '', patientId = '') => {
    const phrase = value.trim();
    const identifiers = [patientName, patientId].filter(Boolean);
    return phrase.length >= 4 && phrase.length <= 160 &&
        !identifiers.some(identifier => phrase.toLocaleLowerCase().includes(identifier.toLocaleLowerCase())) &&
        !/\b(?:PID|OPD)[-\s]?[A-Z0-9-]+\b|\b\d{2,4}[-/]\d{1,2}[-/]\d{1,4}\b|\b\+?\d[\d\s()-]{7,}\b/i.test(phrase) &&
        !/^(?:the patient|this patient|patient reports|patient states|he reports|she reports|history:|presented with|exam shows)\b/i.test(phrase);
};

const SuggestionInput: React.FC<{
    id: string;
    value: string;
    options: ClinicalSuggestion[];
    placeholder: string;
    ariaLabel: string;
    className: string;
    onChange: (value: string) => void;
    onSelect: (option: ClinicalSuggestion) => void;
    onEnterEmpty?: () => void;
    showAllWhenEmpty?: boolean;
}> = ({ id, value, options, placeholder, ariaLabel, className, onChange, onSelect, onEnterEmpty, showAllWhenEmpty = false }) => {
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const matches = value.trim() ? matchClinicalSuggestions(options, value) : (showAllWhenEmpty ? options.slice(0, 8) : []);
    const listId = `${id}-suggestions`;
    const choose = (option: ClinicalSuggestion) => {
        onSelect(option);
        setOpen(false);
        setActiveIndex(0);
    };

    return <div className="relative min-w-0 flex-1">
        <input id={id} role="combobox" aria-label={ariaLabel} aria-autocomplete="list" aria-expanded={open && Boolean(matches.length || value.trim())} aria-controls={listId} aria-activedescendant={open && matches[activeIndex] ? `${listId}-${activeIndex}` : undefined} className={className} placeholder={placeholder} value={value} onFocus={() => { if (value.trim() || showAllWhenEmpty) setOpen(true); }} onChange={event => { onChange(event.target.value); setActiveIndex(0); setOpen(true); }} onKeyDown={event => {
            if (event.key === 'ArrowDown' && (value.trim() || showAllWhenEmpty)) { event.preventDefault(); setOpen(true); setActiveIndex(index => matches.length ? (index + 1) % matches.length : 0); }
            else if (event.key === 'ArrowUp' && (value.trim() || showAllWhenEmpty)) { event.preventDefault(); setOpen(true); setActiveIndex(index => matches.length ? (index - 1 + matches.length) % matches.length : 0); }
            else if (event.key === 'Enter' && open) { event.preventDefault(); event.stopPropagation(); if (matches[activeIndex]) choose(matches[activeIndex]); else onEnterEmpty?.(); }
            else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); }
        }} />
        {open && (value.trim() || showAllWhenEmpty) && <div id={listId} role="listbox" className="absolute inset-x-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
            {matches.length ? matches.map((option, index) => <button id={`${listId}-${index}`} key={`${option.value}-${index}`} type="button" role="option" aria-selected={activeIndex === index} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(option)} className={`block w-full rounded-md px-3 py-2 text-left text-sm ${activeIndex === index ? 'bg-teal-50 text-teal-900' : 'text-slate-800 hover:bg-slate-50'}`}><span className="block font-semibold">{option.value}</span>{option.detail && <span className="mt-0.5 block text-xs text-slate-600">{option.detail}</span>}</button>) : <div className="px-3 py-2 text-sm text-slate-600" role="status">No matches found</div>}
        </div>}
    </div>;
};

const EMR = () => {
    const { patients, updatePatient, addPrescription, appointments, updateAppointment, admissions, addAdmissionItem, billingItems, formatCurrency, progressPatientFlow, transferPatientToSpecializedClinic, getSpecializedClinicRoom, getBillingCounter, flowConfig, rooms, inventory, itemGroups, itemUnits, prescriptions, activeBranchId } = useData();
    const { role, currentUser } = useAuth();
    const suggestionHistoryKey = `vce_clinician_suggestions_v1:${encodeURIComponent(currentUser || role)}`;
    const location = useLocation();
    const navigate = useNavigate();

    const [patient, setPatient] = useState<Patient | null>(null);
    const [showClinicalSummary, setShowClinicalSummary] = useState(false);
    const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
    const [aiSuggestion, setAiSuggestion] = useState<string>("");
    const [activeTab, setActiveTab] = useState<'clinical' | 'visual' | 'refraction' | 'vitals' | 'diagnosis'>('clinical');
    const [refractionReturnTab, setRefractionReturnTab] = useState<'clinical' | 'visual' | 'vitals' | 'diagnosis'>('clinical');
    const [searchTerm, setSearchTerm] = useState('');

    const [isScanningVitals, setIsScanningVitals] = useState(false);

    const [vitals, setVitals] = useState({
        bp: '',
        pulse: '',
        temp: '',
        weight: '',
        spo2: '',
        rbs: ''
    });

    const [clinicalData, setClinicalData] = useState({
        chiefComplaint: '',
        historyOfPresentIllness: '',
        pastHistory: '',
        allergies: '',
        familyHistory: ''
    });

    const [visualTemplate, setVisualTemplate] = useState<'anterior' | 'posterior'>('anterior');
    const [drawingColor, setDrawingColor] = useState('#ef4444');
    const [isDrawing, setIsDrawing] = useState(false);

    const canvasRefOD = useRef<HTMLCanvasElement>(null);
    const canvasRefOS = useRef<HTMLCanvasElement>(null);

    const [refraction, setRefraction] = useState({
        od: { sph: '', cyl: '', axis: '', va: '', add: '' },
        os: { sph: '', cyl: '', axis: '', va: '', add: '' },
        iop: { od: '', os: '' }
    });

    const [glRx, setGlRx] = useState<GlassPrescription>({
        ar: {
            re: { sph: '', cyl: '', axis: '' },
            le: { sph: '', cyl: '', axis: '' }
        },
        acc: {
            re: {
                dv: { sph: '', cyl: '', axis: '', va: '' },
                add: { sph: '', va: '' }
            },
            le: {
                dv: { sph: '', cyl: '', axis: '', va: '' },
                add: { sph: '', va: '' }
            }
        },
        pd: { dist: '', near: '' },
        lensTypes: [],
        instructions: '',
        refractionist: ''
    });

    const [diagnosisList, setDiagnosisList] = useState<string[]>([]);
    const [newDiagnosis, setNewDiagnosis] = useState('');
    const [advice, setAdvice] = useState('');
    const [medicines, setMedicines] = useState<PrescribedMedicine[]>([]);
    const [newMed, setNewMed] = useState<PrescribedMedicine>({ name: '', dosage: '', duration: '', instruction: '' });
    const [editingDiagnosisIndex, setEditingDiagnosisIndex] = useState<number | null>(null);
    const [editingDiagnosisText, setEditingDiagnosisText] = useState('');
    const [editingMedicineIndex, setEditingMedicineIndex] = useState<number | null>(null);
    const [suggestionHistory, setSuggestionHistory] = useState<ClinicianSuggestionHistory>(() => readSuggestionHistory(suggestionHistoryKey));
    const [adviceSuggestionsOpen, setAdviceSuggestionsOpen] = useState(false);
    const [adviceSuggestionIndex, setAdviceSuggestionIndex] = useState(0);
    const [adviceCursor, setAdviceCursor] = useState(0);
    const adviceRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        setSuggestionHistory(readSuggestionHistory(suggestionHistoryKey));
    }, [suggestionHistoryKey]);

    const rememberSuggestions = (entries: Partial<ClinicianSuggestionHistory>) => {
        const next = readSuggestionHistory(suggestionHistoryKey);
        (Object.keys(entries) as (keyof ClinicianSuggestionHistory)[]).forEach(field => {
            const values = entries[field] || [];
            const seen = new Set(next[field].map(value => value.trim().toLocaleLowerCase()));
            values.forEach(value => {
                const clean = value.trim();
                const normalized = clean.toLocaleLowerCase();
                if (clean && !seen.has(normalized)) { next[field] = [...next[field], clean]; seen.add(normalized); }
            });
        });
        try { localStorage.setItem(suggestionHistoryKey, JSON.stringify(next)); } catch { /* Keep the clinical workflow available if browser storage is full. */ }
        setSuggestionHistory(next);
    };

    const diagnosisOptions = useMemo<ClinicalSuggestion[]>(() => {
        const catalog: ClinicalSuggestion[] = [
            { value: 'Senile Cataract, Unspecified', detail: 'ICD-10 H25.9' },
            { value: 'Primary Open-Angle Glaucoma', detail: 'ICD-10 H40.1' },
            { value: 'Age-Related Macular Degeneration', detail: 'ICD-10 H35.3' },
            { value: 'Myopia (Compound Astigmatism)', detail: 'ICD-10 H52.1' },
            { value: 'Corneal Ulcer (Keratitis)', detail: 'ICD-10 H16.0' }
        ];
        const recorded = patients.flatMap(item => [item.diagnosis || '', ...(item.visitHistory || []).map(visit => visit.diagnosis || '')])
            .flatMap(value => value.split(',').map(name => name.trim()).filter(Boolean))
            .map(value => ({ value }));
        const unique = new Map<string, ClinicalSuggestion>();
        [...catalog, ...recorded].forEach(option => {
            const key = option.value.trim().toLocaleLowerCase();
            if (key && !unique.has(key)) unique.set(key, option);
        });
        suggestionHistory.diagnoses.forEach(value => {
            const key = value.trim().toLocaleLowerCase();
            if (key && !unique.has(key)) unique.set(key, { value, detail: 'Your saved diagnosis' });
        });
        return [...unique.values()];
    }, [patients, suggestionHistory.diagnoses]);

    const medicationOptions = useMemo<ClinicalSuggestion[]>(() => {
        const excludedGroups = /spectacle|contact lens|sunglass|reading glass|lens cleaner|surgical suppl|sterile gauze|syringe/i;
        const unique = new Map<string, ClinicalSuggestion>();
        inventory.forEach(item => {
            const groupName = itemGroups.find(group => group.id === item.groupId)?.name || '';
            if (excludedGroups.test(groupName)) return;
            const unitName = itemUnits.find(unit => unit.id === item.baseUnitId)?.name;
            const detail = [unitName, groupName, item.description].filter(Boolean).join(' · ');
            unique.set(item.name.trim().toLocaleLowerCase(), { value: item.name, detail });
        });
        prescriptions.flatMap(rx => rx.medicines || []).forEach(medicine => {
            const key = medicine.name.trim().toLocaleLowerCase();
            if (key && !unique.has(key)) unique.set(key, { value: medicine.name, detail: 'Previously prescribed' });
        });
        suggestionHistory.medicines.forEach(value => {
            const key = value.trim().toLocaleLowerCase();
            if (key && !unique.has(key)) unique.set(key, { value, detail: 'Your saved medicine' });
        });
        return [...unique.values()];
    }, [inventory, itemGroups, itemUnits, prescriptions, suggestionHistory.medicines]);

    const instructionOptions = useMemo<ClinicalSuggestion[]>(() => {
        const unique = new Set(prescriptions.flatMap(rx => rx.medicines || []).map(medicine => medicine.instruction.trim()).filter(Boolean));
        suggestionHistory.instructions.forEach(value => unique.add(value));
        return [...unique].map(value => ({ value, detail: 'Saved medication instruction' }));
    }, [prescriptions, suggestionHistory.instructions]);

    const dosageOptions = useMemo<ClinicalSuggestion[]>(() => {
        const presets = ['0+0+1', '1+1+1', '1+0+1', '1+0+0', '0+1+1', '1+1+0', '0+1+0'];
        const unique = new Map<string, string>();
        [...presets, ...suggestionHistory.dosages].forEach(value => {
            const key = value.trim().toLocaleLowerCase();
            if (key && !unique.has(key)) unique.set(key, value.trim());
        });
        return [...unique.values()].map(value => ({ value, detail: value.match(/^\d+\+\d+\+\d+$/) ? 'Dose schedule' : 'Your saved schedule' }));
    }, [suggestionHistory.dosages]);

    const adviceOptions = useMemo<ClinicalSuggestion[]>(() => {
        const unique = new Set(prescriptions.flatMap(rx => rx.notes.split(/\r?\n/).map(line => line.trim())).filter(value => value && value.length <= 180));
        suggestionHistory.advice.forEach(value => unique.add(value));
        return [...unique].map(value => ({ value, detail: 'Saved clinical advice' }));
    }, [prescriptions, suggestionHistory.advice]);

    const addDiagnosis = (value: string) => {
        const diagnosis = value.trim();
        if (!diagnosis) return;
        const baseName = (item: string) => item.replace(/\s*\([A-Z]\d[\w.]*\)\s*$/i, '').trim().toLocaleLowerCase();
        if (!diagnosisList.some(item => baseName(item) === baseName(diagnosis))) {
            setDiagnosisList(previous => [...previous, diagnosis]);
            rememberSuggestions({ diagnoses: [diagnosis] });
        }
        setNewDiagnosis('');
    };
    const adviceCaret = Math.min(adviceCursor, advice.length);
    const adviceLineStart = advice.lastIndexOf('\n', Math.max(0, adviceCaret - 1)) + 1;
    const adviceQuery = advice.slice(adviceLineStart, adviceCaret).trim();
    const adviceMatches = matchClinicalSuggestions(adviceOptions, adviceQuery);
    const insertAdvice = (phrase: string) => {
        const field = adviceRef.current;
        const start = field?.selectionStart ?? advice.length;
        const lineStart = advice.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
        const before = advice.slice(0, lineStart);
        const after = advice.slice(start);
        const next = `${before}${phrase}${after}`;
        const caret = before.length + phrase.length;
        setAdvice(next);
        setAdviceCursor(caret);
        if (isReusableAdvicePhrase(phrase, patient?.name, patient?.id)) rememberSuggestions({ advice: [phrase] });
        setAdviceSuggestionsOpen(false);
        window.requestAnimationFrame(() => {
            adviceRef.current?.focus();
            adviceRef.current?.setSelectionRange(caret, caret);
        });
    };

    // Patient Flow & Referral Modals
    const [showClinicReferModal, setShowClinicReferModal] = useState(false);
    const [showBillingDispatchModal, setShowBillingDispatchModal] = useState(false);
    const [selectedClinic, setSelectedClinic] = useState<string>('Cataract Clinic');
    const [clinicTransferError, setClinicTransferError] = useState('');
    const [clinicTransferSaving, setClinicTransferSaving] = useState(false);
    const [clinicReferralNotes, setClinicReferralNotes] = useState('');
    const [prescribedServicesSelection, setPrescribedServicesSelection] = useState<string[]>(['Refraction']);

    const handleReferToClinic = (clinicName: string) => {
        if (!patient || clinicTransferSaving) return;
        setClinicTransferSaving(true);
        setClinicTransferError('');
        const targetRoom = getSpecializedClinicRoom(clinicName);
        const hasRefraction = Boolean(
            glRx.acc.re.dv.sph || glRx.acc.re.dv.cyl || glRx.acc.re.dv.axis || glRx.acc.re.dv.va ||
            glRx.acc.le.dv.sph || glRx.acc.le.dv.cyl || glRx.acc.le.dv.axis || glRx.acc.le.dv.va
        );
        const hasVitals = Boolean(vitals.bp || vitals.pulse || vitals.temp || vitals.weight || vitals.spo2 || vitals.rbs);
        const workSnapshot: Partial<Patient> = {
            ...(hasVitals ? { currentVitals: { ...vitals, vaRight: refraction.od.va, vaLeft: refraction.os.va } } : {}),
            ...(hasRefraction ? {
                glassPrescription: glRx,
                previousVisionHistory: {
                    re: { sph: glRx.acc.re.dv.sph || refraction.od.sph, cyl: glRx.acc.re.dv.cyl || refraction.od.cyl, axis: glRx.acc.re.dv.axis || refraction.od.axis, va: glRx.acc.re.dv.va || refraction.od.va },
                    le: { sph: glRx.acc.le.dv.sph || refraction.os.sph, cyl: glRx.acc.le.dv.cyl || refraction.os.cyl, axis: glRx.acc.le.dv.axis || refraction.os.axis, va: glRx.acc.le.dv.va || refraction.os.va },
                    notes: `Referral work saved for ${clinicName}`
                }
            } : {})
        };
        const sendingRoom = patient.currentRoom || patient.assignedRoom || 'Unassigned';
        const visitId = patient.opdVisitId || (patient.tokenNumber ? `OPD-${patient.tokenNumber}` : `OPD-${patient.id}`);
        const result = transferPatientToSpecializedClinic(
            patient.id, clinicName, targetRoom, sendingRoom,
            [clinicReferralNotes.trim(), clinicalData.chiefComplaint.trim() ? `Chief complaint: ${clinicalData.chiefComplaint.trim()}` : '', advice.trim() ? `Plan: ${advice.trim()}` : ''].filter(Boolean).join(' | '),
            { ...workSnapshot, opdVisitId: visitId }
        );
        setClinicTransferSaving(false);
        if (!result.ok) {
            setClinicTransferError(`${result.error || 'Transfer could not be saved.'} Your findings are still available; retry when ready.`);
            return;
        }
        setShowClinicReferModal(false);
        setClinicReferralNotes('');
        alert(result.alreadyTransferred
            ? `${patient.name} is already waiting in ${clinicName}, Room ${targetRoom}.`
            : `Transfer saved. ${patient.name} is now waiting in ${clinicName}, Room ${targetRoom}.`);
        navigate('/opd');
    };

    const handleSendToBillingCounter = () => {
        if (!patient || prescribedServicesSelection.length === 0) return;
        const billingCounterRoom = getBillingCounter();
        progressPatientFlow(patient.id, 'Billing', billingCounterRoom, {
            prescribedServices: prescribedServicesSelection
        });
        alert(`Prescribed services [${prescribedServicesSelection.join(', ')}] recorded. Patient directed to Billing Counter Room ${billingCounterRoom}.`);
        setShowBillingDispatchModal(false);
        navigate('/billing');
    };

    useEffect(() => {
        if (location.state?.patient) {
            const p = location.state.patient as Patient;
            initPatientWorkup(p);
        }
        if (role === 'Nurse') {
            setActiveTab('vitals');
        }
    }, [location.state, role]);

    const initPatientWorkup = (p: Patient) => {
        setPatient(p);
        const activeVisitId = p.opdVisitId || (p.tokenNumber ? `OPD-${p.tokenNumber}` : undefined);
        const savedPrescription = (activeVisitId && prescriptions.find(rx => rx.patientId === p.id && rx.visitId === activeVisitId)) ||
            (!activeVisitId && prescriptions.find(rx => rx.patientId === p.id));
        setDiagnosisList((savedPrescription?.diagnosis || p.diagnosis || '').split(',').map(item => item.trim()).filter(Boolean));
        setMedicines(savedPrescription?.medicines ? savedPrescription.medicines.map(medicine => ({ ...medicine })) : []);
        setAdvice(savedPrescription?.notes || '');
        setAdviceCursor(savedPrescription?.notes.length || 0);
        setNewDiagnosis('');
        setNewMed({ name: '', dosage: '', duration: '', instruction: '' });
        setEditingDiagnosisIndex(null);
        setEditingMedicineIndex(null);
        setClinicalData(prev => ({
            ...prev,
            pastHistory: p.previousHistory || '',
            allergies: p.allergies || '',
            familyHistory: p.familyHistory || ''
        }));

        if (p.currentVitals) {
            setVitals({
                bp: p.currentVitals.bp || '',
                pulse: p.currentVitals.pulse || '',
                temp: p.currentVitals.temp || '',
                weight: p.currentVitals.weight || '',
                spo2: p.currentVitals.spo2 || '',
                rbs: p.currentVitals.rbs || ''
            });
        }

        if (p.previousVisionHistory) {
            setRefraction(prev => ({
                ...prev,
                od: { ...prev.od, ...p.previousVisionHistory!.re },
                os: { ...prev.os, ...p.previousVisionHistory!.le }
            }));
        }
        setGlRx(p.glassPrescription || {
            ar: { re: { sph: '', cyl: '', axis: '' }, le: { sph: '', cyl: '', axis: '' } },
            acc: {
                re: { dv: { sph: '', cyl: '', axis: '', va: '' }, add: { sph: '', va: '' } },
                le: { dv: { sph: '', cyl: '', axis: '', va: '' }, add: { sph: '', va: '' } }
            },
            pd: { dist: '', near: '' }, lensTypes: [], instructions: '', refractionist: ''
        });
        if (p.glassPrescription) {
            setRefraction(prev => ({
                ...prev,
                od: { ...prev.od, ...p.glassPrescription!.acc.re.dv },
                os: { ...prev.os, ...p.glassPrescription!.acc.le.dv }
            }));
        }
    };

    const handleVitalsOCR = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsScanningVitals(true);
        const reader = new FileReader();
        reader.onloadend = async () => {
            const result = await extractVitalsFromImage(reader.result as string);
            if (result) {
                setVitals(prev => ({
                    ...prev,
                    bp: result.bp || prev.bp,
                    pulse: result.pulse || prev.pulse,
                    temp: result.temp || prev.temp,
                    spo2: result.spo2 || prev.spo2,
                    weight: result.weight || prev.weight
                }));
            }
            setIsScanningVitals(false);
        };
        reader.readAsDataURL(file);
    };

    const drawBaseEye = (ctx: CanvasRenderingContext2D, width: number, height: number, type: 'anterior' | 'posterior', label: string) => {
        ctx.clearRect(0, 0, width, height);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, 90, 0, 2 * Math.PI);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(width / 2 - 100, height / 2);
        ctx.lineTo(width / 2 + 100, height / 2);
        ctx.moveTo(width / 2, height / 2 - 100);
        ctx.lineTo(width / 2, height / 2 + 100);
        ctx.stroke();

        if (type === 'anterior') {
            ctx.beginPath();
            ctx.arc(width / 2, height / 2, 35, 0, 2 * Math.PI);
            ctx.fillStyle = '#f1f5f9';
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.arc(width / 2 + 30, height / 2, 15, 0, 2 * Math.PI);
            ctx.fillStyle = '#ffedd5';
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(width / 2 - 20, height / 2 + 5, 8, 0, 2 * Math.PI);
            ctx.fillStyle = '#fee2e2';
            ctx.fill();
            ctx.stroke();
        }

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, width / 2, height - 10);
    };

    const initCanvases = () => {
        [{ ref: canvasRefOD, lbl: 'OD' }, { ref: canvasRefOS, lbl: 'OS' }].forEach(({ ref, lbl }) => {
            if (ref.current) {
                const ctx = ref.current.getContext('2d');
                if (ctx) drawBaseEye(ctx, ref.current.width, ref.current.height, visualTemplate, lbl);
            }
        });
    };

    useEffect(() => {
        if (activeTab === 'visual') {
            setTimeout(initCanvases, 100);
        }
    }, [visualTemplate, activeTab]);

    const handleDraw = (e: React.MouseEvent, canvasRef: React.RefObject<HTMLCanvasElement>) => {
        if (!isDrawing) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (canvas.height / rect.height);

        ctx.lineTo(x, y);
        ctx.stroke();
    };

    const startDrawing = (e: React.MouseEvent, canvasRef: React.RefObject<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (canvas.height / rect.height);

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.strokeStyle = drawingColor;
        setIsDrawing(true);
    };

    const runAiAnalysis = async () => {
        setIsAiAnalyzing(true);
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const prompt = `
            Act as an Expert Clinical Ophthalmologist.
            Patient: ${patient?.age}Y ${patient?.gender}
            Complaints: ${clinicalData.chiefComplaint}
            Vitals: ${JSON.stringify(vitals)}
            Refraction: OD ${refraction.od.sph}/${refraction.od.cyl} x ${refraction.od.axis}, OS ${refraction.os.sph}/${refraction.os.cyl} x ${refraction.os.axis}
            IOP: OD ${refraction.iop.od}, OS ${refraction.iop.os}
            
            Analyze the case and provide:
            1. Most Likely Diagnosis
            2. Recommended Specialized Investigations (e.g. OCT, B-Scan)
            3. Detailed Treatment Plan
            Keep it clinical and structured in Markdown.
          `;
            const response = await ai.models.generateContent({
                model: 'gemini-3-pro-preview',
                contents: prompt
            });
            setAiSuggestion(response.text || "Insight unavailable.");
        } catch (e) {
            setAiSuggestion("Error analyzing case.");
        }
        setIsAiAnalyzing(false);
    };

    const handleFinalize = () => {
        if (!patient) return;
        rememberSuggestions({
            diagnoses: diagnosisList,
            medicines: medicines.map(medicine => medicine.name),
            dosages: medicines.map(medicine => medicine.dosage),
            instructions: medicines.map(medicine => medicine.instruction),
            advice: advice.split(/\r?\n/).map(line => line.trim()).filter(value => isReusableAdvicePhrase(value, patient.name, patient.id))
        });
        const newRx: Prescription = {
            id: `RX-${Date.now().toString().slice(-6)}`,
            branchId: patient.branchId || activeBranchId,
            visitId: patient.opdVisitId || (patient.tokenNumber ? `OPD-${patient.tokenNumber}` : `OPD-${patient.id}`),
            patientId: patient.id, patientName: patient.name, patientAge: patient.age, patientGender: patient.gender,
            doctorName: patient.assignedDoctor || 'Unknown', date: new Date().toISOString().split('T')[0],
            diagnosis: diagnosisList.join(', '), medicines, notes: advice,
            vitals: { bp: vitals.bp, pulse: vitals.pulse, temp: vitals.temp, weight: vitals.weight },
            vision: {
                re: `${glRx.acc.re.dv.sph || refraction.od.sph}/${glRx.acc.re.dv.va || refraction.od.va}`,
                le: `${glRx.acc.le.dv.sph || refraction.os.sph}/${glRx.acc.le.dv.va || refraction.os.va}`
            },
            glassPrescription: glRx
        };
        addPrescription(newRx);

        // Link today's active appointment if it exists
        const today = new Date().toISOString().split('T')[0];
        const todayAppt = appointments.find(a => a.patientId === patient.id && a.date === today && a.status === 'Scheduled');
        if (todayAppt) {
            updateAppointment(todayAppt.id, { status: 'Completed' });
        }

        updatePatient(patient.id, {
            diagnosis: diagnosisList.join(', '),
            status: 'Discharged',
            currentVitals: undefined,
            glassPrescription: glRx,
            previousVisionHistory: {
                re: {
                    sph: glRx.acc.re.dv.sph || refraction.od.sph,
                    cyl: glRx.acc.re.dv.cyl || refraction.od.cyl,
                    axis: glRx.acc.re.dv.axis || refraction.od.axis,
                    va: glRx.acc.re.dv.va || refraction.od.va
                },
                le: {
                    sph: glRx.acc.le.dv.sph || refraction.os.sph,
                    cyl: glRx.acc.le.dv.cyl || refraction.os.cyl,
                    axis: glRx.acc.le.dv.axis || refraction.os.axis,
                    va: glRx.acc.le.dv.va || refraction.os.va
                },
                notes: 'Saved from EMR Consultation'
            }
        });
        // Integration: If patient is in IPD, add consultation fee to running bill
        const admission = admissions.find(a => a.patientId === patient.id && a.status === 'Active');
        if (admission) {
            const consultationItem = billingItems.find(i => i.id === 'S001' || i.name.includes('Consultation'));
            if (consultationItem) {
                addAdmissionItem(admission.id, {
                    id: `CONS-${Date.now()}`,
                    description: `Consultation Fee: ${patient.assignedDoctor || 'Doctor'}`,
                    price: consultationItem.price,
                    qty: 1
                });
            }
        }

        alert("Consultation finalized. Prescription sent to E-Prescription module and appointment marked as Completed.");
        navigate('/e-prescription');
        setPatient(null);
    };

    const handleNursingSubmit = () => {
        if (!patient) return;
        updatePatient(patient.id, {
            currentVitals: {
                ...vitals,
                vaRight: refraction.od.va,
                vaLeft: refraction.os.va
            },
            previousVisionHistory: {
                re: { sph: refraction.od.sph, cyl: refraction.od.cyl, axis: refraction.od.axis, va: refraction.od.va },
                le: { sph: refraction.os.sph, cyl: refraction.os.cyl, axis: refraction.os.axis, va: refraction.os.va },
                notes: 'Initial Triage VA'
            },
            prescriptionNotes: `Nursing Workup Complete: BP ${vitals.bp}, Pulse ${vitals.pulse}`
        });
        alert("Nursing Workup Saved. Patient moved to Doctor's Queue.");
        setPatient(null);
    };

    const addMedicine = () => {
        if (!newMed.name.trim()) return;
        if (editingMedicineIndex !== null) {
            setMedicines(previous => previous.map((medicine, index) => index === editingMedicineIndex ? { ...newMed, name: newMed.name.trim(), dosage: newMed.dosage.trim() } : medicine));
            setEditingMedicineIndex(null);
        } else {
            setMedicines(previous => [...previous, { ...newMed, name: newMed.name.trim(), dosage: newMed.dosage.trim() }]);
        }
        rememberSuggestions({ medicines: [newMed.name], dosages: [newMed.dosage], instructions: [newMed.instruction] });
        setNewMed({ name: '', dosage: '', duration: '', instruction: '' });
    };

    const startMedicineEdit = (index: number) => {
        setNewMed({ ...medicines[index] });
        setEditingMedicineIndex(index);
        document.getElementById('prescription-drug-name')?.focus();
    };

    const cancelMedicineEdit = () => {
        setNewMed({ name: '', dosage: '', duration: '', instruction: '' });
        setEditingMedicineIndex(null);
    };

    const saveDiagnosisEdit = (index: number) => {
        const updated = editingDiagnosisText.trim();
        const baseName = (item: string) => item.replace(/\s*\([A-Z]\d[\w.]*\)\s*$/i, '').trim().toLocaleLowerCase();
        if (!updated || diagnosisList.some((item, itemIndex) => itemIndex !== index && baseName(item) === baseName(updated))) return;
        setDiagnosisList(previous => previous.map((item, itemIndex) => itemIndex === index ? updated : item));
        rememberSuggestions({ diagnoses: [updated] });
        setEditingDiagnosisIndex(null);
        setEditingDiagnosisText('');
    };

    if (!patient) {
        const clinicalQueue = patients.filter(p =>
            p.status === 'OPD' && (
                p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.id.toLowerCase().includes(searchTerm.toLowerCase())
            )
        );

        return (
            <div className="space-y-5 animate-in fade-in duration-300">
                {/* Header Section */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3" style={{ backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.78), rgba(255,255,255,0.68)), url('/ipd-ward-background.png')", backgroundPosition: 'center 42%', backgroundSize: 'cover' }}>
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-2xl font-bold text-black tracking-tight">Medical Records & Clinical Hub</h1>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200/60">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"></span>
                                OPD Queue: {clinicalQueue.length}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-black mt-0.5">Manage patient clinical files and active triage queues.</p>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-black w-4 h-4 pointer-events-none" />
                            <input
                                type="text"
                                placeholder="Search clinical files..."
                                className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-sm text-black placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 transition-all shadow-2xs"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            {searchTerm && (
                                <button
                                    onClick={() => setSearchTerm('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-black hover:text-black p-0.5 rounded-full"
                                    title="Clear search"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    {/* Active Queue Table */}
                    <div className="lg:col-span-2 space-y-4">
                        <div className="bg-white rounded-2xl shadow-2xs border border-slate-200/80 overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center">
                                        <Activity size={16} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-black text-sm">
                                            {role === 'Nurse' ? 'Nursing Station Queue' : "Doctor's Active Consultation Queue"}
                                        </h3>
                                    </div>
                                </div>
                                <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                    Real-time
                                </span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50/50 border-b border-slate-100 text-[11px] font-bold text-black uppercase tracking-wider">
                                            <th className="px-5 py-3 whitespace-nowrap font-bold text-black" style={{ fontWeight: 700, color: '#000000' }}>UHID</th>
                                            <th className="px-5 py-3 font-bold text-black" style={{ fontWeight: 700, color: '#000000' }}>Patient Details</th>
                                            <th className="px-5 py-3 whitespace-nowrap font-bold text-black" style={{ fontWeight: 700, color: '#000000' }}>Wait Time</th>
                                            <th className="px-5 py-3 whitespace-nowrap font-bold text-black" style={{ fontWeight: 700, color: '#000000' }}>Stage</th>
                                            <th className="px-5 py-3 text-right whitespace-nowrap font-bold text-black" style={{ fontWeight: 700, color: '#000000' }}>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {clinicalQueue.slice(0, 10).map((p, idx) => (
                                            <tr key={p.id} className="hover:bg-teal-50/20 transition-colors group">
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <span className="font-mono font-bold text-xs text-black bg-slate-100/90 px-2.5 py-1 rounded-md border border-slate-200/70 tracking-tight whitespace-nowrap inline-block">
                                                        {p.id}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-8 h-8 rounded-full bg-teal-50 border border-teal-100 text-teal-700 font-bold text-xs flex items-center justify-center shrink-0">
                                                            {p.name.charAt(0)}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-bold text-black truncate leading-snug">{p.name}</div>
                                                            <div className="text-xs text-black">{p.age}Y / {p.gender}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5 text-xs text-black bg-slate-50 px-2.5 py-1 rounded-md border border-slate-150">
                                                        <Clock size={13} className="text-black" />
                                                        <span className="font-medium">{10 + (idx * 5)}m</span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider whitespace-nowrap border ${idx % 3 === 0
                                                            ? 'bg-amber-50 text-amber-700 border-amber-200/70'
                                                            : 'bg-sky-50 text-sky-700 border-sky-200/70'
                                                        }`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${idx % 3 === 0 ? 'bg-amber-500' : 'bg-sky-500'}`}></span>
                                                        {idx % 3 === 0 ? 'Triage Pending' : 'Wait for Doctor'}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                    <button
                                                        onClick={() => initPatientWorkup(p)}
                                                        className="px-3.5 py-1.5 bg-teal-700 text-white rounded-lg text-xs font-semibold hover:bg-teal-800 active:bg-teal-900 transition-all duration-150 shadow-2xs hover:shadow-xs inline-flex items-center gap-1.5 ml-auto cursor-pointer"
                                                    >
                                                        {role === 'Nurse' ? <Plus size={14} /> : <Stethoscope size={14} />}
                                                        {role === 'Nurse' ? 'Process Vitals' : 'Consult'}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                        {clinicalQueue.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="px-6 py-12 text-center">
                                                    <div className="flex flex-col items-center justify-center text-black">
                                                        <Activity size={32} className="stroke-1 mb-2 text-black" />
                                                        <p className="text-sm font-medium text-black">No patients in the clinical workup queue</p>
                                                        <p className="text-xs text-black mt-0.5">Patients registered for OPD will appear here automatically.</p>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Right-Side Guides & Protocol Panel */}
                    <div className="lg:col-span-1 space-y-4">
                        {/* Nursing Workup Guide */}
                        <div className="bg-gradient-to-br from-teal-800 via-teal-700 to-teal-900 rounded-2xl p-5 text-white shadow-2xs border border-teal-600/30 relative overflow-hidden">
                            <div className="absolute top-0 right-0 -mr-6 -mt-6 w-28 h-28 bg-white/5 rounded-full blur-xl pointer-events-none"></div>
                            <div className="flex items-center gap-2.5 mb-2">
                                <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-teal-200">
                                    <ClipboardList size={16} />
                                </div>
                                <h3 className="font-bold text-base text-white">Nursing Workup Guide</h3>
                            </div>
                            <p className="text-teal-100/90 text-xs mb-4 leading-relaxed">
                                Ensure all patients have their BP, Pulse, and Visual Acuity recorded before moving them to the specialist's room.
                            </p>
                            <div className="space-y-2.5">
                                <div className="flex items-start gap-3 p-2.5 rounded-xl bg-white/10 backdrop-blur-xs border border-white/10">
                                    <div className="w-7 h-7 rounded-lg bg-teal-500/40 text-teal-100 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">1</div>
                                    <div>
                                        <div className="text-xs font-semibold text-white">Capture Body Temperature</div>
                                        <div className="text-[11px] text-teal-100/80">Record core vitals (BP, Temp, Pulse, SpO2)</div>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3 p-2.5 rounded-xl bg-white/10 backdrop-blur-xs border border-white/10">
                                    <div className="w-7 h-7 rounded-lg bg-teal-500/40 text-teal-100 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">2</div>
                                    <div>
                                        <div className="text-xs font-semibold text-white">Record Visual Acuity (OD/OS)</div>
                                        <div className="text-[11px] text-teal-100/80">Bilateral Snellen screening & pinhole testing</div>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3 p-2.5 rounded-xl bg-white/10 backdrop-blur-xs border border-white/10">
                                    <div className="w-7 h-7 rounded-lg bg-teal-500/40 text-teal-100 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">3</div>
                                    <div>
                                        <div className="text-xs font-semibold text-white">Update Doctor's Room Queue</div>
                                        <div className="text-[11px] text-teal-100/80">Advance patient to assigned specialist room</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Clinical Triage Protocol Card */}
                        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs space-y-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200/60">
                                    <HeartPulse size={15} />
                                </div>
                                <h4 className="font-bold text-xs uppercase tracking-wider text-black">Clinical Triage Protocol</h4>
                            </div>
                            <p className="text-xs text-black leading-relaxed">
                                Prioritize emergency cases: sudden vision loss, severe ocular trauma, chemical injury, or acute spike IOP directly to emergency consultation.
                            </p>
                            <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-black">
                                <span className="flex items-center gap-1.5 font-medium text-teal-700">
                                    <CheckCircle size={13} className="text-teal-600" /> DGHS & ISO Compliant
                                </span>
                                <span className="font-mono text-[11px] text-black">v2.4</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <>
            <div className="h-[calc(100vh-100px)] flex flex-col gap-4 animate-in fade-in duration-300">
                <div className="flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setPatient(null)} className="p-2 hover:bg-slate-100 rounded-full text-black transition-colors"><ArrowLeft size={20} /></button>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-teal-100 rounded-full flex items-center justify-center text-teal-700 font-bold">{patient.name.charAt(0)}</div>
                            <div>
                                <h1 className="text-xl font-bold text-black">{patient.name}</h1>
                                <p className="text-xs text-black font-mono">ID: {patient.id} • {patient.age}Y / {patient.gender}</p>
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setShowClinicalSummary(true)}
                            className="px-4 py-2 bg-white border border-slate-200 text-black rounded-lg text-sm font-bold hover:bg-slate-50 shadow-sm flex items-center gap-2"
                        >
                            <ClipboardList size={16} className="text-indigo-600" /> View Clinical Summary
                        </button>
                        {role !== 'Nurse' && (
                            <>
                                <button
                                    onClick={() => setShowClinicReferModal(true)}
                                    className="px-4 py-2 bg-purple-50 text-purple-700 border border-purple-200 rounded-lg text-sm font-bold hover:bg-purple-100 shadow-sm flex items-center gap-2"
                                >
                                    <ArrowRightLeft size={16} /> Refer to Clinic
                                </button>
                                <button
                                    onClick={() => setShowBillingDispatchModal(true)}
                                    className="px-4 py-2 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-sm font-bold hover:bg-amber-100 shadow-sm flex items-center gap-2"
                                >
                                    <Receipt size={16} /> Prescribe & Billing
                                </button>
                            </>
                        )}
                        {role === 'Nurse' ? (
                            <button onClick={handleNursingSubmit} className="px-6 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-sm flex items-center gap-2">
                                <CheckCircle size={16} /> Finish Workup
                            </button>
                        ) : (
                            <button onClick={handleFinalize} className="px-6 py-2 bg-teal-600 text-white rounded-lg text-sm font-bold hover:bg-teal-700 shadow-sm flex items-center gap-2">
                                <Save size={16} /> Finalize Case
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex flex-col lg:flex-row gap-6 flex-1 overflow-hidden">
                    <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-100 flex flex-col overflow-hidden">
                        <div className="flex border-b border-slate-200 bg-slate-50/50">
                            {[
                                { id: 'vitals', label: 'Vitals & VA', roles: ['Nurse', 'Admin', 'Doctor'] },
                                { id: 'clinical', label: 'Findings', roles: ['Doctor', 'Admin'] },
                                { id: 'refraction', label: 'Refraction', roles: ['Doctor', 'Admin'] },
                                { id: 'visual', label: 'Drawings', roles: ['Doctor', 'Admin'] },
                                { id: 'diagnosis', label: 'Prescription', roles: ['Doctor', 'Admin'] }
                            ].filter(tab => tab.roles.includes(role)).map(tab => (
                                <button key={tab.id} onClick={() => {
                                    const nextTab = tab.id as 'clinical' | 'visual' | 'refraction' | 'vitals' | 'diagnosis';
                                    if (nextTab === 'refraction') {
                                        if (activeTab !== 'refraction') setRefractionReturnTab(activeTab);
                                        setActiveTab('refraction');
                                    } else {
                                        setActiveTab(nextTab);
                                    }
                                }} className={`px-6 py-4 text-sm font-bold border-b-2 transition-colors ${activeTab === tab.id ? 'border-teal-600 text-teal-700 bg-white' : 'border-transparent text-black hover:text-black'}`}>
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            {activeTab === 'vitals' && (
                                <div className="space-y-8">
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="text-sm font-black text-black uppercase tracking-widest">Biometric & Vision Screening</h3>
                                        <label className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 cursor-pointer shadow-lg shadow-indigo-100 transition-all">
                                            {isScanningVitals ? <RefreshCw size={14} className="animate-spin" /> : <Camera size={14} />}
                                            {isScanningVitals ? 'AI Extracting...' : 'Scan Vitals (OCR)'}
                                            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleVitalsOCR} disabled={isScanningVitals} />
                                        </label>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                                        <div className="space-y-2">
                                            <label className="text-xs font-black text-black uppercase tracking-widest flex items-center gap-1"><HeartPulse size={12} /> BP (mmHg)</label>
                                            <input className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold" value={vitals.bp} onChange={e => setVitals({ ...vitals, bp: e.target.value })} placeholder="120/80" />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-black text-black uppercase tracking-widest flex items-center gap-1"><Activity size={12} /> Pulse</label>
                                            <input className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold" value={vitals.pulse} onChange={e => setVitals({ ...vitals, pulse: e.target.value })} placeholder="72" />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-black text-black uppercase tracking-widest flex items-center gap-1"><Thermometer size={12} /> Temp (°F)</label>
                                            <input className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold" value={vitals.temp} onChange={e => setVitals({ ...vitals, temp: e.target.value })} placeholder="98.6" />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-black text-black uppercase tracking-widest flex items-center gap-1"><Zap size={12} /> SpO2 (%)</label>
                                            <input className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold" value={vitals.spo2} onChange={e => setVitals({ ...vitals, spo2: e.target.value })} placeholder="99" />
                                        </div>
                                    </div>

                                    {/* Visual Acuity Screening Section - Mandatory for Eye Hospital Triage */}
                                    <div className="pt-6 border-t border-slate-100">
                                        <h3 className="text-sm font-black text-black uppercase tracking-widest mb-6">Patient Refraction & Visual Acuity (VA)</h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            {/* Right Eye */}
                                            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 shadow-inner">
                                                <div className="flex items-center gap-2 mb-4">
                                                    <div className="w-8 h-8 bg-teal-600 text-white rounded-lg flex items-center justify-center font-black text-xs shadow-sm">RE</div>
                                                    <h4 className="text-sm font-bold text-black uppercase">Right Eye (OD)</h4>
                                                </div>
                                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-black text-black uppercase">Sphere (SPH)</label>
                                                        <input className="w-full p-2 border rounded-lg font-bold text-center text-sm" value={refraction.od.sph} onChange={e => setRefraction({ ...refraction, od: { ...refraction.od, sph: e.target.value } })} placeholder="0.00" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-black text-black uppercase">Cylinder (CYL)</label>
                                                        <input className="w-full p-2 border rounded-lg font-bold text-center text-sm" value={refraction.od.cyl} onChange={e => setRefraction({ ...refraction, od: { ...refraction.od, cyl: e.target.value } })} placeholder="0.00" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-black text-black uppercase">Axis</label>
                                                        <input className="w-full p-2 border rounded-lg font-bold text-center text-sm" value={refraction.od.axis} onChange={e => setRefraction({ ...refraction, od: { ...refraction.od, axis: e.target.value } })} placeholder="0" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-black text-rose-600 uppercase tracking-widest">VA Value</label>
                                                        <input className="w-full p-2 border-2 border-rose-100 rounded-lg font-black text-center text-rose-600 text-sm" value={refraction.od.va} onChange={e => setRefraction({ ...refraction, od: { ...refraction.od, va: e.target.value } })} placeholder="6/6" />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Left Eye */}
                                            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 shadow-inner">
                                                <div className="flex items-center gap-2 mb-4">
                                                    <div className="w-8 h-8 bg-blue-600 text-white rounded-lg flex items-center justify-center font-black text-xs shadow-sm">LE</div>
                                                    <h4 className="text-sm font-bold text-black uppercase">Left Eye (OS)</h4>
                                                </div>
                                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-black text-black uppercase">Sphere (SPH)</label>
                                                        <input className="w-full p-2 border rounded-lg font-bold text-center text-sm" value={refraction.os.sph} onChange={e => setRefraction({ ...refraction, os: { ...refraction.os, sph: e.target.value } })} placeholder="0.00" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-black text-black uppercase">Cylinder (CYL)</label>
                                                        <input className="w-full p-2 border rounded-lg font-bold text-center text-sm" value={refraction.os.cyl} onChange={e => setRefraction({ ...refraction, os: { ...refraction.os, cyl: e.target.value } })} placeholder="0.00" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-black text-black uppercase">Axis</label>
                                                        <input className="w-full p-2 border rounded-lg font-bold text-center text-sm" value={refraction.os.axis} onChange={e => setRefraction({ ...refraction, os: { ...refraction.os, axis: e.target.value } })} placeholder="0" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-black text-rose-600 uppercase tracking-widest">VA Value</label>
                                                        <input className="w-full p-2 border-2 border-rose-100 rounded-lg font-black text-center text-rose-600 text-sm" value={refraction.os.va} onChange={e => setRefraction({ ...refraction, os: { ...refraction.os, va: e.target.value } })} placeholder="6/6" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'clinical' && (
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-black">Chief Complaints</label>
                                        <textarea className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none resize-none" rows={3} value={clinicalData.chiefComplaint} onChange={e => setClinicalData({ ...clinicalData, chiefComplaint: e.target.value })} />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-black">Allergies</label>
                                        <textarea className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none resize-none" rows={2} value={clinicalData.allergies} onChange={e => setClinicalData({ ...clinicalData, allergies: e.target.value })} />
                                    </div>
                                </div>
                            )}

                            {activeTab === 'refraction' && (
                                <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/60 p-4 sm:p-6">
                                    <div role="dialog" aria-modal="true" aria-labelledby="glasses-prescription-title" className="flex max-h-[90dvh] w-full max-w-[1200px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                                    <div className="flex flex-none items-center gap-3 bg-[#102A3A] px-5 py-3 text-white sm:px-6">
                                        <Glasses size={24} className="shrink-0 text-teal-300" />
                                        <h2 id="glasses-prescription-title" className="min-w-0 flex-1 text-lg font-bold sm:text-xl">Glasses Prescription (Advanced Refraction)</h2>
                                        <span className="hidden text-xs font-bold uppercase text-white/75 sm:inline">Refraction Details Entry</span>
                                        <button type="button" onClick={() => setActiveTab(refractionReturnTab)} aria-label="Close refraction prescription" title="Close and return to the patient record" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/30 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"><X size={20} /></button>
                                    </div>
                                    <div className="flex flex-none flex-wrap gap-x-5 gap-y-1 border-b border-slate-200 bg-white px-5 py-3 text-sm text-slate-800 sm:px-6">
                                        <span><strong>Patient:</strong> {patient?.name}</span>
                                        <span><strong>Patient ID:</strong> {patient?.id}</span>
                                        <span><strong>OPD Visit ID:</strong> {patient?.opdVisitId || patient?.tokenNumber || '—'}</span>
                                        <span><strong>Room:</strong> {patient?.currentRoom || patient?.assignedRoom || '—'}</span>
                                    </div>
                                    <div className="min-h-0 flex-1 overflow-y-auto">
                                    <div className="space-y-6 animate-in fade-in duration-500">
                                    <div className="bg-white rounded-2xl overflow-hidden shadow-xl border border-slate-200">
                                        <div className="p-8 space-y-8 bg-white">
                                            {/* AR Section */}
                                            <div className="relative">
                                                <div className="absolute -left-4 top-1/2 -translate-y-1/2 -rotate-90 text-xs font-black text-slate-600 uppercase tracking-widest hidden lg:block">AR Record</div>
                                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 bg-white p-6 rounded-2xl border border-slate-300">
                                                    <div className="space-y-4">
                                                        <h4 className="text-xs font-black text-teal-400 uppercase tracking-widest flex items-center gap-2">Right Eye <span className="text-black">(OD)</span></h4>
                                                        <div className="grid grid-cols-3 gap-3">
                                                            {['sph', 'cyl', 'axis'].map(f => (
                                                                <div key={f} className="space-y-1">
                                                                <label className="text-xs font-black text-slate-700 uppercase">{f}</label>
                                                                    <input className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none" value={(glRx.ar?.re as any)[f]} onChange={e => setGlRx({ ...glRx, ar: { ...glRx.ar!, re: { ...glRx.ar!.re, [f]: e.target.value } } })} />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <h4 className="text-xs font-black text-blue-400 uppercase tracking-widest flex items-center gap-2">Left Eye <span className="text-black">(OS)</span></h4>
                                                        <div className="grid grid-cols-3 gap-3">
                                                            {['sph', 'cyl', 'axis'].map(f => (
                                                                <div key={f} className="space-y-1">
                                                                <label className="text-xs font-black text-slate-700 uppercase">{f}</label>
                                                                    <input className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" value={(glRx.ar?.le as any)[f]} onChange={e => setGlRx({ ...glRx, ar: { ...glRx.ar!, le: { ...glRx.ar!.le, [f]: e.target.value } } })} />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* ACC Section */}
                                            <div className="relative">
                                                <div className="absolute -left-4 top-1/2 -translate-y-1/2 -rotate-90 text-xs font-black text-slate-600 uppercase tracking-widest hidden lg:block">Subjective</div>
                                                <div className="space-y-4 bg-white p-6 rounded-2xl border border-slate-300 shadow-sm">
                                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                                                        {/* RE ACC */}
                                                        <div className="space-y-6">
                                                            <div className="space-y-3">
                                                                <div className="flex justify-between items-center text-xs font-black uppercase"><span className="text-teal-700">Right DV</span><span className="text-slate-600">Distance Vision</span></div>
                                                                <div className="grid grid-cols-4 gap-2">
                                                                    {['sph', 'cyl', 'axis', 'va'].map(f => (
                                                                    <input key={f} className="bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:ring-2 focus:ring-teal-100 focus:border-teal-600 outline-none" placeholder={f.toUpperCase()} value={(glRx.acc.re.dv as any)[f]} onChange={e => setGlRx({ ...glRx, acc: { ...glRx.acc, re: { ...glRx.acc.re, dv: { ...glRx.acc.re.dv, [f]: e.target.value } } } })} />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                            <div className="space-y-3">
                                                                <div className="flex justify-between items-center text-xs font-black uppercase text-amber-400"><span>Right ADD</span><span>Near Vision</span></div>
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <input className="bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:ring-2 focus:ring-amber-100 focus:border-amber-500 outline-none" placeholder="SPH" value={glRx.acc.re.add.sph} onChange={e => setGlRx({ ...glRx, acc: { ...glRx.acc, re: { ...glRx.acc.re, add: { ...glRx.acc.re.add, sph: e.target.value } } } })} />
                                                                    <input className="bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:ring-2 focus:ring-amber-100 focus:border-amber-500 outline-none" placeholder="V/A" value={glRx.acc.re.add.va} onChange={e => setGlRx({ ...glRx, acc: { ...glRx.acc, re: { ...glRx.acc.re, add: { ...glRx.acc.re.add, va: e.target.value } } } })} />
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* LE ACC */}
                                                        <div className="space-y-6">
                                                            <div className="space-y-3">
                                                                <div className="flex justify-between items-center text-xs font-black uppercase"><span className="text-blue-700">Left DV</span><span className="text-slate-600">Distance Vision</span></div>
                                                                <div className="grid grid-cols-4 gap-2">
                                                                    {['sph', 'cyl', 'axis', 'va'].map(f => (
                                                                    <input key={f} className="bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none" placeholder={f.toUpperCase()} value={(glRx.acc.le.dv as any)[f]} onChange={e => setGlRx({ ...glRx, acc: { ...glRx.acc, le: { ...glRx.acc.le, dv: { ...glRx.acc.le.dv, [f]: e.target.value } } } })} />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                            <div className="space-y-3">
                                                                <div className="flex justify-between items-center text-xs font-black uppercase text-amber-400"><span>Left ADD</span><span>Near Vision</span></div>
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <input className="bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:ring-2 focus:ring-amber-100 focus:border-amber-500 outline-none" placeholder="SPH" value={glRx.acc.le.add.sph} onChange={e => setGlRx({ ...glRx, acc: { ...glRx.acc, le: { ...glRx.acc.le, add: { ...glRx.acc.le.add, sph: e.target.value } } } })} />
                                                                    <input className="bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:ring-2 focus:ring-amber-100 focus:border-amber-500 outline-none" placeholder="V/A" value={glRx.acc.le.add.va} onChange={e => setGlRx({ ...glRx, acc: { ...glRx.acc, le: { ...glRx.acc.le, add: { ...glRx.acc.le.add, va: e.target.value } } } })} />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* PD & Lens Section */}
                                            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                                                <div className="lg:col-span-1 space-y-4">
                                                    <h4 className="text-xs font-black text-rose-700 uppercase tracking-widest">Pupillary Distance</h4>
                                                    <div className="space-y-3">
                                                        <div className="flex items-center gap-3">
                                                            <label className="text-xs font-black text-slate-700 uppercase w-12">Dist</label>
                                                            <input className="flex-1 bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none" value={glRx.pd?.dist} onChange={e => setGlRx({ ...glRx, pd: { ...glRx.pd!, dist: e.target.value } })} />
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <label className="text-xs font-black text-slate-700 uppercase w-12">Near</label>
                                                            <input className="flex-1 bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-bold text-center text-xs focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none" value={glRx.pd?.near} onChange={e => setGlRx({ ...glRx, pd: { ...glRx.pd!, near: e.target.value } })} />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="lg:col-span-3 space-y-4">
                                                    <h4 className="text-xs font-black text-emerald-700 uppercase tracking-widest">Lens Characteristics & Features</h4>
                                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                                                        {[
                                                            'GLASS', 'CR-39', 'POLYCARBONATE', 'SP2', 'PHOTOCHROMATIC', 'PROGRESSIVE',
                                                            'KRYPTOK BIFOCAL', 'ARC', 'O-BIFOCAL', 'HARD MULTI COAT(HMC)', 'HI-INDEX',
                                                            'SINGLE VISION DIST', 'SINGLE VISION NEAR'
                                                        ].map(lens => (
                                                            <button
                                                                key={lens}
                                                                onClick={() => {
                                                                    const current = glRx.lensTypes || [];
                                                                    const next = current.includes(lens) ? current.filter(l => l !== lens) : [...current, lens];
                                                                    setGlRx({ ...glRx, lensTypes: next });
                                                                }}
                                                                className={`p-2 rounded-lg text-[10px] font-black uppercase tracking-tighter border transition-all ${glRx.lensTypes?.includes(lens) ? 'bg-emerald-700 text-white border-emerald-600 shadow-sm' : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-500'}`}
                                                            >
                                                                {lens}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Instructions & Refractionist */}
                                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pt-6 border-t border-slate-200">
                                                <div className="lg:col-span-2 space-y-2">
                                                    <label className="text-xs font-black text-slate-700 uppercase tracking-widest">Special Instructions</label>
                                                    <textarea className="w-full bg-white border border-slate-300 rounded-xl p-4 text-slate-900 text-xs font-medium focus:ring-2 focus:ring-teal-100 focus:border-teal-600 outline-none h-24 resize-none" placeholder="Lens dispensing notes, frame preference, or clinical precautions..." value={glRx.instructions} onChange={e => setGlRx({ ...glRx, instructions: e.target.value })} />
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-xs font-black text-slate-700 uppercase tracking-widest">Refractionist Name</label>
                                                    <input className="w-full bg-white border border-slate-300 rounded-xl p-4 text-slate-900 font-bold text-sm focus:ring-2 focus:ring-teal-100 focus:border-teal-600 outline-none" value={glRx.refractionist} onChange={e => setGlRx({ ...glRx, refractionist: e.target.value })} placeholder="Technician Name" />
                                                    <div className="mt-4 p-4 bg-teal-50 rounded-xl border border-teal-200">
                                                        <p className="text-xs font-bold text-teal-800 leading-relaxed uppercase">Validated clinical data will be automatically embedded in the digital prescription ledger once finalized.</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                                        <h4 className="text-xs font-black text-black uppercase mb-4 tracking-widest">Intraocular Pressure (IOP)</h4>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-black">IOP Right (OD)</label>
                                                <input className="w-full p-3 border rounded-xl font-bold" value={refraction.iop.od} onChange={e => setRefraction({ ...refraction, iop: { ...refraction.iop, od: e.target.value } })} placeholder="mmHg" />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-black">IOP Left (OS)</label>
                                                <input className="w-full p-3 border rounded-xl font-bold" value={refraction.iop.os} onChange={e => setRefraction({ ...refraction, iop: { ...refraction.iop, os: e.target.value } })} placeholder="mmHg" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                    </div>
                                    </div>
                                    </div>
                            )}

                            {activeTab === 'visual' && (
                                <div className="flex flex-col h-full">
                                    <div className="flex justify-between items-center mb-4">
                                        <div className="flex gap-2">
                                            <button onClick={() => setVisualTemplate('anterior')} className={`px-4 py-2 rounded-lg text-xs font-bold ${visualTemplate === 'anterior' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-black'}`}>Anterior</button>
                                            <button onClick={() => setVisualTemplate('posterior')} className={`px-4 py-2 rounded-lg text-xs font-bold ${visualTemplate === 'posterior' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-black'}`}>Fundus</button>
                                        </div>
                                        <button onClick={initCanvases} className="p-2 text-black hover:bg-slate-100 rounded-lg"><Eraser size={18} /></button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-6 flex-1">
                                        <div className="border-2 border-slate-100 rounded-2xl bg-slate-50 flex items-center justify-center p-4 relative">
                                            <canvas ref={canvasRefOD} width={400} height={400} className="w-full max-w-[350px] aspect-square cursor-crosshair bg-white rounded-full" onMouseDown={(e) => startDrawing(e, canvasRefOD)} onMouseMove={(e) => handleDraw(e, canvasRefOD)} onMouseUp={() => setIsDrawing(false)} />
                                        </div>
                                        <div className="border-2 border-slate-100 rounded-2xl bg-slate-50 flex items-center justify-center p-4 relative">
                                            <canvas ref={canvasRefOS} width={400} height={400} className="w-full max-w-[350px] aspect-square cursor-crosshair bg-white rounded-full" onMouseDown={(e) => startDrawing(e, canvasRefOS)} onMouseMove={(e) => handleDraw(e, canvasRefOS)} onMouseUp={() => setIsDrawing(false)} />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'diagnosis' && (
                                <div className="space-y-6">
                                    <div>
                                        <h3 className="text-sm font-bold text-black mb-3 uppercase tracking-wider">Clinical Impression</h3>
                                        <div className="flex gap-2 mb-3">
                                            <SuggestionInput id="clinical-diagnosis-input" value={newDiagnosis} options={diagnosisOptions} placeholder="Add diagnosis..." ariaLabel="Add diagnosis" className="w-full p-2 pr-3 border border-slate-200 rounded-lg text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none" onChange={setNewDiagnosis} onSelect={option => addDiagnosis(`${option.value}${option.detail?.startsWith('ICD-10 ') ? ` (${option.detail.slice(7)})` : ''}`)} onEnterEmpty={() => addDiagnosis(newDiagnosis)} />
                                            <button type="button" aria-label="Add diagnosis" onClick={() => addDiagnosis(newDiagnosis)} className="px-4 py-2 bg-slate-800 text-white rounded-lg"><Plus size={14} /></button>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {diagnosisList.map((d, i) => editingDiagnosisIndex === i ? (
                                                <div key={`${d}-${i}`} className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-2">
                                                    <input aria-label={`Edit diagnosis ${d}`} autoFocus value={editingDiagnosisText} onChange={event => setEditingDiagnosisText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); saveDiagnosisEdit(i); } if (event.key === 'Escape') { setEditingDiagnosisIndex(null); setEditingDiagnosisText(''); } }} className="min-w-40 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100" />
                                                    <button type="button" onClick={() => saveDiagnosisEdit(i)} className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white">Save</button>
                                                    <button type="button" onClick={() => { setEditingDiagnosisIndex(null); setEditingDiagnosisText(''); }} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs">Cancel</button>
                                                </div>
                                            ) : <div key={`${d}-${i}`} className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-xs font-bold">
                                                {d}
                                                <button type="button" aria-label={`Edit diagnosis ${d}`} title="Edit diagnosis" onClick={() => { setEditingDiagnosisIndex(i); setEditingDiagnosisText(d); }} className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-blue-100"><PenTool size={12} />Edit</button>
                                                <button type="button" aria-label={`Remove diagnosis ${d}`} title="Remove diagnosis" onClick={() => setDiagnosisList(previous => previous.filter((_, idx) => idx !== i))} className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-blue-100"><X size={12} />Remove</button>
                                            </div>)}
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t border-slate-100">
                                        <h3 className="text-sm font-bold text-black mb-3 uppercase tracking-wider flex items-center gap-2">
                                            <Pill size={16} className="text-teal-600" /> Prescribe Medications
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                                            <SuggestionInput id="prescription-drug-name" value={newMed.name} options={medicationOptions} placeholder="Drug Name" ariaLabel="Drug Name" className="w-full p-2 text-xs border rounded-lg focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none" onChange={value => setNewMed(previous => ({ ...previous, name: value }))} onSelect={option => setNewMed(previous => ({ ...previous, name: option.value }))} />
                                            <SuggestionInput id="prescription-dosage" value={newMed.dosage} options={dosageOptions} placeholder="Dosage (e.g. 1+0+1)" ariaLabel="Medication dosage schedule" className="w-full p-2 text-xs border rounded-lg focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none" onChange={value => setNewMed(previous => ({ ...previous, dosage: value }))} onSelect={option => setNewMed(previous => ({ ...previous, dosage: option.value }))} showAllWhenEmpty />
                                            <input aria-label="Medication duration" placeholder="Duration (e.g. 7 days)" className="p-2 text-xs border rounded-lg" value={newMed.duration} onChange={e => setNewMed({ ...newMed, duration: e.target.value })} />
                                            <div className="flex gap-2">
                                                <SuggestionInput id="prescription-instruction" value={newMed.instruction} options={instructionOptions} placeholder="Instruction" ariaLabel="Medication instruction" className="w-full p-2 text-xs border rounded-lg focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none" onChange={value => setNewMed(previous => ({ ...previous, instruction: value }))} onSelect={option => setNewMed(previous => ({ ...previous, instruction: option.value }))} />
                                                <button type="button" onClick={addMedicine} aria-label={editingMedicineIndex === null ? 'Add medication' : 'Save medication changes'} className="shrink-0 px-3 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700">{editingMedicineIndex === null ? <Plus size={14} /> : 'Save Changes'}</button>
                                                {editingMedicineIndex !== null && <button type="button" onClick={cancelMedicineEdit} className="shrink-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-semibold text-slate-700">Cancel</button>}
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            {medicines.map((m, idx) => (
                                                <div key={idx} className="flex items-center justify-between p-3 bg-white border rounded-xl shadow-sm">
                                                    <div>
                                                        <span className="font-bold text-black text-sm">{m.name}</span>
                                                        <span className="text-xs text-black ml-2 uppercase font-black">{m.dosage} • {m.duration}</span>
                                                        <p className="text-xs text-black italic">{m.instruction}</p>
                                                    </div>
                                                    <div className="flex shrink-0 items-center gap-1">
                                                        <button type="button" aria-label={`Edit medication ${m.name}`} onClick={() => startMedicineEdit(idx)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50"><PenTool size={13} />Edit</button>
                                                        <button type="button" aria-label={`Remove medication ${m.name}`} onClick={() => { setMedicines(previous => previous.filter((_, i) => i !== idx)); if (editingMedicineIndex === idx) cancelMedicineEdit(); }} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"><Trash2 size={13} />Remove</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t border-slate-100">
                                        <h3 className="text-sm font-bold text-black mb-2 uppercase tracking-wider">Clinical Advice</h3>
                                        <div className="relative">
                                            <textarea ref={adviceRef} role="combobox" aria-label="Clinical Advice" aria-autocomplete="list" aria-expanded={adviceSuggestionsOpen && Boolean(adviceQuery)} aria-controls="clinical-advice-suggestions" aria-activedescendant={adviceSuggestionsOpen && adviceMatches[adviceSuggestionIndex] ? `clinical-advice-suggestions-${adviceSuggestionIndex}` : undefined} className="w-full p-3 border border-slate-200 rounded-lg text-sm resize-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none" rows={4} value={advice} onFocus={event => { setAdviceCursor(event.currentTarget.selectionStart); if (adviceQuery) setAdviceSuggestionsOpen(true); }} onClick={event => setAdviceCursor(event.currentTarget.selectionStart)} onKeyUp={event => setAdviceCursor(event.currentTarget.selectionStart)} onChange={event => { setAdvice(event.target.value); setAdviceCursor(event.target.selectionStart); setAdviceSuggestionIndex(0); setAdviceSuggestionsOpen(true); }} onKeyDown={event => {
                                                if (event.key === 'ArrowDown' && adviceQuery) { event.preventDefault(); setAdviceSuggestionsOpen(true); setAdviceSuggestionIndex(index => adviceMatches.length ? (index + 1) % adviceMatches.length : 0); }
                                                else if (event.key === 'ArrowUp' && adviceQuery) { event.preventDefault(); setAdviceSuggestionsOpen(true); setAdviceSuggestionIndex(index => adviceMatches.length ? (index - 1 + adviceMatches.length) % adviceMatches.length : 0); }
                                                else if (event.key === 'Enter' && adviceSuggestionsOpen && adviceMatches.length && adviceMatches[adviceSuggestionIndex]) { event.preventDefault(); event.stopPropagation(); insertAdvice(adviceMatches[adviceSuggestionIndex].value); }
                                                else if (event.key === 'Escape' && adviceSuggestionsOpen) { event.preventDefault(); setAdviceSuggestionsOpen(false); }
                                            }} placeholder="Taper dose of steroids, cold compresses..." />
                                            {adviceSuggestionsOpen && adviceQuery && <div id="clinical-advice-suggestions" role="listbox" className="absolute inset-x-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
                                                {adviceMatches.length ? adviceMatches.map((option, index) => <button id={`clinical-advice-suggestions-${index}`} key={`${option.value}-${index}`} type="button" role="option" aria-selected={adviceSuggestionIndex === index} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setAdviceSuggestionIndex(index)} onClick={() => insertAdvice(option.value)} className={`block w-full rounded-md px-3 py-2 text-left text-sm ${adviceSuggestionIndex === index ? 'bg-teal-50 text-teal-900' : 'text-slate-800 hover:bg-slate-50'}`}><span className="block">{option.value}</span><span className="mt-0.5 block text-xs text-slate-600">{option.detail}</span></button>) : <div role="status" className="px-3 py-2 text-sm text-slate-600">No matches found</div>}
                                            </div>}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="w-full lg:w-96 bg-white rounded-xl shadow-sm border border-slate-100 flex flex-col shrink-0">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between rounded-t-xl">
                            <div>
                                <h3 className="font-bold flex items-center gap-2"><Sparkles size={16} className="text-teal-400" /> AI Specialist Hub</h3>
                                <p className="text-xs text-black">Gemini 3 Pro Clinical Reasoning</p>
                            </div>
                            {isAiAnalyzing && <div className="w-4 h-4 border-2 border-teal-400 border-t-transparent animate-spin rounded-full"></div>}
                        </div>
                        <div className="flex-1 p-5 overflow-y-auto">
                            {aiSuggestion ? (
                                <div className="prose prose-sm text-xs text-black">
                                    <div dangerouslySetInnerHTML={{ __html: aiSuggestion.replace(/\n/g, '<br/>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
                                </div>
                            ) : (
                                <div className="text-center py-12 text-black">
                                    <BrainCircuit size={40} className="mx-auto mb-4 opacity-10" />
                                    <p className="text-xs px-6 font-medium leading-relaxed">Enter chief complaints and vitals data, then click analyze for AI insights.</p>
                                </div>
                            )}
                        </div>
                        {role !== 'Nurse' && (
                            <div className="p-4 border-t border-slate-100 bg-slate-50/50">
                                <button onClick={runAiAnalysis} disabled={isAiAnalyzing || !clinicalData.chiefComplaint} className="w-full py-3 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-md">Run Analysis</button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Clinical Summary Modal */}
            {showClinicalSummary && patient && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-2xl rounded-[2rem] shadow-2xl overflow-hidden border border-slate-100 animate-in zoom-in-95 duration-200">
                        <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white/10 rounded-xl">
                                    <ClipboardList size={20} className="text-teal-400" />
                                </div>
                                <div>
                                    <h3 className="font-black text-lg">Clinical Summary</h3>
                                    <p className="text-xs text-black uppercase tracking-widest">Patient: {patient.name} ({patient.id})</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => downloadPDF('emr-clinical-summary', `ClinicalSummary_${patient.name}.pdf`)}
                                    className="p-2 hover:bg-white/10 rounded-lg text-black transition-colors"
                                    title="Export PDF"
                                >
                                    <Download size={18} />
                                </button>
                                <button
                                    onClick={() => shareToWhatsApp('emr-clinical-summary', `Clinical Summary for ${patient.name} (${patient.id})`)}
                                    className="p-2 hover:bg-white/10 rounded-lg text-green-400 transition-colors"
                                    title="Share to WhatsApp"
                                >
                                    <Mail size={18} />
                                </button>
                                <button
                                    onClick={() => setShowClinicalSummary(false)}
                                    className="p-2 hover:bg-white/10 rounded-full transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar" id="emr-clinical-summary">
                            <div className="space-y-3">
                                <h4 className="text-xs font-black text-black uppercase tracking-widest flex items-center gap-2">
                                    <BrainCircuit size={14} className="text-teal-600" /> Primary Diagnosis
                                </h4>
                                <div className="p-4 bg-teal-50 border border-teal-100 rounded-2xl">
                                    <p className="text-sm font-bold text-teal-900">
                                        {diagnosisList.length > 0 ? diagnosisList.join(', ') : (patient.diagnosis || 'No diagnosis recorded yet.')}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-xs font-black text-black uppercase tracking-widest flex items-center gap-2">
                                    <Activity size={14} className="text-indigo-600" /> Chief Complaint
                                </h4>
                                <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl">
                                    <p className="text-sm font-bold text-indigo-900 leading-relaxed">
                                        {clinicalData.chiefComplaint || 'No chief complaint recorded.'}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-xs font-black text-black uppercase tracking-widest flex items-center gap-2">
                                    <FileText size={14} className="text-amber-600" /> Current Prescription Notes
                                </h4>
                                <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl">
                                    <p className="text-sm font-bold text-amber-900 leading-relaxed">
                                        {patient.prescriptionNotes || 'No prescription notes available.'}
                                    </p>
                                </div>
                            </div>

                            {medicines.length > 0 && (
                                <div className="space-y-3">
                                    <h4 className="text-xs font-black text-black uppercase tracking-widest flex items-center gap-2">
                                        <Pill size={14} className="text-rose-600" /> Current Medications (Draft)
                                    </h4>
                                    <div className="space-y-2">
                                        {medicines.map((m, idx) => (
                                            <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
                                                <div>
                                                    <span className="font-bold text-black text-sm">{m.name}</span>
                                                    <span className="text-xs text-black ml-2 uppercase font-black">{m.dosage} • {m.duration}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end">
                            <button
                                onClick={() => setShowClinicalSummary(false)}
                                className="px-8 py-3 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg"
                            >
                                Close Summary
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Specialized Clinic Referral Modal (Requirement 3) */}
            {showClinicReferModal && patient && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
                    <div role="dialog" aria-modal="true" aria-labelledby="clinic-referral-title" className="flex max-h-[calc(100dvh-1rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl">
                        <div className="flex shrink-0 items-center justify-between gap-3 bg-purple-900 px-4 py-3 text-white sm:px-5">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white/10 rounded-xl">
                                    <ArrowRightLeft size={20} className="text-purple-300" />
                                </div>
                                <div>
                                    <h3 id="clinic-referral-title" className="font-black text-base sm:text-lg">Specialized Clinic Referral</h3>
                                    <p className="text-xs text-purple-200">Review the active visit and destination before transferring</p>
                                </div>
                            </div>
                            <button onClick={() => setShowClinicReferModal(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
                            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3">
                                <div><span className="block text-[10px] font-bold uppercase text-black">Patient</span><strong className="text-black">{patient.name}</strong></div>
                                <div><span className="block text-[10px] font-bold uppercase text-black">Patient ID</span><strong className="text-black">{patient.id}</strong></div>
                                <div><span className="block text-[10px] font-bold uppercase text-black">OPD Visit ID</span><strong className="text-black">{patient.opdVisitId || (patient.tokenNumber ? `OPD-${patient.tokenNumber}` : `OPD-${patient.id}`)}</strong></div>
                                <div><span className="block text-[10px] font-bold uppercase text-black">Sending Room</span><strong className="text-black">Room {patient.currentRoom || patient.assignedRoom || 'Unassigned'}</strong></div>
                                <div className="col-span-2 sm:col-span-2"><span className="block text-[10px] font-bold uppercase text-black">Destination</span><strong className="text-teal-800">{selectedClinic} — Room {getSpecializedClinicRoom(selectedClinic)}</strong></div>
                            </div>
                            <p className="text-xs font-bold text-black uppercase tracking-wider">Select Designated Specialized Clinic:</p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {[
                                    { name: 'Cataract Clinic', defaultRoom: '22', desc: 'Phacoemulsification, IOL evaluation & anterior segment' },
                                    { name: 'Retina Clinic', defaultRoom: '27', desc: 'Vitreoretinal disorders, diabetic retinopathy, ARMD' },
                                    { name: 'Glaucoma Clinic', defaultRoom: '21', desc: 'IOP management, disc assessment, field evaluation' },
                                    { name: 'Cornea Clinic', defaultRoom: '15', desc: 'Keratoconus, corneal ulcers, refractive surgery' }
                                ].map((clinic) => {
                                    const actualRoom = getSpecializedClinicRoom(clinic.name);
                                    const configuredMapping = flowConfig.specializedClinics.find(item => item.clinic === clinic.name);
                                    const roomRecord = rooms.find(room => room.roomNumber === actualRoom && normalizeRoomCategory(room.category) === 'Specialized Clinics');
                                    const isAvailable = Boolean(configuredMapping && configuredMapping.roomNumber === actualRoom && roomRecord && roomRecord.isActive !== false);
                                    const isSelected = selectedClinic === clinic.name;
                                    return (
                                        <button
                                            key={clinic.name}
                                            type="button"
                                            disabled={!isAvailable}
                                            onClick={() => { setSelectedClinic(clinic.name); setClinicTransferError(''); }}
                                            className={`flex w-full min-h-[76px] items-center justify-between gap-2 rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${isSelected
                                                    ? 'border-purple-600 bg-purple-50 ring-2 ring-purple-500/20 shadow-sm'
                                                    : 'border-slate-200 hover:border-purple-300 hover:bg-slate-50'
                                                }`}
                                        >
                                            <div>
                                                <div className="font-bold text-black text-sm flex items-center gap-2">
                                                    {clinic.name}
                                                    {isSelected && <span className="p-0.5 bg-purple-600 text-white rounded-full"><Check size={12} /></span>}
                                                </div>
                                                <p className="mt-0.5 line-clamp-2 text-xs text-black">{clinic.desc}</p>
                                            </div>
                                            <div className="text-right pl-3 shrink-0">
                                                <span className="text-[10px] font-black uppercase text-purple-700 block">Allocated Room</span>
                                                <span className="font-mono font-black text-sm text-purple-900 bg-white px-2.5 py-1 rounded-lg border border-purple-200 shadow-sm">
                                                    Room {actualRoom}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-bold text-black">Referral notes</label>
                                <textarea value={clinicReferralNotes} onChange={event => setClinicReferralNotes(event.target.value)} rows={2} placeholder="Add referral details for the receiving clinic" className="max-h-20 w-full resize-none rounded-xl border border-slate-200 p-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
                            </div>
                            {clinicTransferError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">{clinicTransferError}</div>}
                        </div>
                        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end sm:gap-3 sm:px-5">
                            <button
                                onClick={() => setShowClinicReferModal(false)}
                                className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-black transition-all hover:bg-white"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleReferToClinic(selectedClinic)}
                                disabled={clinicTransferSaving || !flowConfig.specializedClinics.some(item => item.clinic === selectedClinic && item.roomNumber === getSpecializedClinicRoom(selectedClinic)) || !rooms.some(room => room.roomNumber === getSpecializedClinicRoom(selectedClinic) && normalizeRoomCategory(room.category) === 'Specialized Clinics' && room.isActive !== false)}
                                className="flex items-center justify-center gap-2 rounded-xl bg-purple-700 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md transition-all hover:bg-purple-800 disabled:cursor-wait disabled:opacity-60 sm:flex-none"
                            >
                                <ArrowRightLeft size={14} /> {clinicTransferSaving ? 'Saving Transfer…' : 'Confirm & Transfer to Clinic Queue'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Prescribe Refraction & Investigations -> Billing Counter Modal (Requirement 5) */}
            {showBillingDispatchModal && patient && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-xl rounded-[2rem] shadow-2xl overflow-hidden border border-slate-100">
                        <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-amber-500/20 text-amber-400 rounded-xl">
                                    <Receipt size={20} />
                                </div>
                                <div>
                                    <h3 className="font-black text-lg">Prescribe Services & Direct to Billing</h3>
                                    <p className="text-xs text-black">Direct {patient.name} to Billing Counter (Room 08 / 26)</p>
                                </div>
                            </div>
                            <button onClick={() => setShowBillingDispatchModal(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
                                <div>
                                    <span className="font-bold">Designated Billing Counters:</span> Room 08 & Room 26
                                </div>
                                <span className="font-mono bg-white px-2 py-0.5 rounded font-bold border border-amber-300">Next Counter: Room {getBillingCounter()}</span>
                            </div>

                            <p className="text-xs font-bold text-black uppercase tracking-wider">Select Prescribed Services to be Billed:</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {[
                                    { name: 'Refraction', category: 'Refraction (Rotational Rooms 36, 37, 21-1, 21-2)' },
                                    { name: 'OCT Scan', category: 'Investigation (Room 16)' },
                                    { name: 'Fluorescein Angiography (FFA)', category: 'Investigation (Room 16)' },
                                    { name: 'Visual Field Test', category: 'Investigation (Room 24)' },
                                    { name: 'Applanation Tonometry', category: 'Investigation (Room 24)' },
                                    { name: 'Biometry & A-Scan', category: 'Investigation (Room 39)' },
                                    { name: 'Corneal Topography', category: 'Investigation (Room 39)' },
                                    { name: 'B-Scan Ultrasonography', category: 'Investigation (Room 35)' },
                                    { name: 'YAG Laser Capsulotomy', category: 'Investigation (Room 35)' }
                                ].map((svc) => {
                                    const isChecked = prescribedServicesSelection.includes(svc.name);
                                    return (
                                        <label
                                            key={svc.name}
                                            className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${isChecked
                                                    ? 'border-amber-500 bg-amber-50/50 ring-1 ring-amber-400'
                                                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setPrescribedServicesSelection([...prescribedServicesSelection, svc.name]);
                                                    } else {
                                                        setPrescribedServicesSelection(prescribedServicesSelection.filter(s => s !== svc.name));
                                                    }
                                                }}
                                                className="mt-0.5 accent-amber-600 rounded"
                                            />
                                            <div className="flex-1">
                                                <div className="font-bold text-xs text-black">{svc.name}</div>
                                                <div className="text-[10px] text-black font-medium">{svc.category}</div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
                            <button
                                onClick={() => setShowBillingDispatchModal(false)}
                                className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-black hover:bg-white transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={prescribedServicesSelection.length === 0}
                                onClick={handleSendToBillingCounter}
                                className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-slate-800 disabled:opacity-50 transition-all shadow-md flex items-center gap-2"
                            >
                                <Receipt size={14} /> Send to Billing Counter (Room {getBillingCounter()})
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default EMR;
