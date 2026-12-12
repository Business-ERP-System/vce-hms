
import React, { useState, useEffect, useRef } from 'react';
import { useData } from '../contexts/DataContext';
import { Bed, Patient, WardMaster, FloorMaster, Admission, BedCategory, BillingItem } from '../types';
import {
    BedDouble, CheckCircle, Clock, AlertCircle, ArrowRightLeft,
    X, FileText, User, Plus, Grid, List, Edit, Eye,
    LogOut, Save, Printer, DollarSign, Stethoscope, Scissors,
    Search, Info, ShieldCheck, Download, Trash2, ChevronRight, ArrowLeft,
    Settings as CogIcon, LayoutGrid, Layers, MapPin, Building, Activity,
    MoreVertical, ChevronDown, ChevronUp, Database, Mail, RefreshCw
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { MOCK_EMPLOYEES } from '../constants';
import { downloadPDF, shareToWhatsApp, shareToEmail } from '../services/exportService';
import { CustomDatePicker } from '../components/CustomDatePicker';

const IPD = () => {
    const {
        patients, beds, wards, floors, admissions,
        addBed, updateBed, deleteBed,
        addWard, updateWard, deleteWard,
        addFloor, updateFloor, deleteFloor,
        addAdmission, updateAdmission, deleteAdmission, addAdmissionItem,
        updatePatient, addTransaction, formatCurrency, currency, billingItems,
        bedCategories, addBedCategory, updateBedCategory, deleteBedCategory, dateFormat,
        addBillingItem, updateBillingItem, deleteBillingItem
    } = useData();
    const navigate = useNavigate();
    const location = useLocation();

    const [view, setView] = useState<'dashboard' | 'admission' | 'infrastructure' | 'config' | 'reports'>(() => {
        return location.state?.openAdmission ? 'admission' : 'dashboard';
    });

    useEffect(() => {
        if (location.state?.openAdmission) {
            setView('admission');
        }
    }, [location.state?.openAdmission]);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => location.state?.ipdRestore?.viewMode || 'grid');
    const [groupBy, setGroupBy] = useState<'none' | 'category' | 'floor' | 'ward'>(() => location.state?.ipdRestore?.groupBy || 'ward');
    const [wardFilter, setWardFilter] = useState(() => location.state?.ipdRestore?.wardFilter || 'All');
    const [bedTypeFilter, setBedTypeFilter] = useState(() => location.state?.ipdRestore?.bedTypeFilter || 'All');
    const [bedSearch, setBedSearch] = useState(() => location.state?.ipdRestore?.bedSearch || '');
    const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => location.state?.ipdRestore?.collapsedGroups || {});
    const [openBedMenu, setOpenBedMenu] = useState<string | null>(null);
    const [infraTab, setInfraTab] = useState<'beds' | 'wards' | 'floors' | 'categories' | 'charges'>('beds');
    const [showInfraModal, setShowInfraModal] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [viewingAdmissionBill, setViewingAdmissionBill] = useState<Admission | null>(null);
    const [showAddItemModal, setShowAddItemModal] = useState(false);
    const [selectedServiceId, setSelectedServiceId] = useState('');
    const [reportFilters, setReportFilters] = useState({
        startDate: '', endDate: '', category: 'All', floor: 'All', ward: 'All'
    });

    useEffect(() => {
        const restore = location.state?.ipdRestore;
        if (!restore) return;
        requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: Number(restore.scrollY) || 0, behavior: 'instant' })));
        navigate(location.pathname, { replace: true, state: null });
    }, [location.key, location.pathname, location.state, navigate]);

    const openAssignedPatient = (bed: Bed) => {
        const activeAdmission = admissions.find(admission => admission.status === 'Active' && admission.id === bed.admissionId)
            || admissions.find(admission => admission.status === 'Active' && admission.bedId === bed.id);
        const patientId = activeAdmission?.patientId || bed.patientId;
        const patient = patientId ? patients.find(item => item.id === String(patientId)) : undefined;
        if (!patient) {
            window.alert(`The active patient record for occupied bed ${bed.number} could not be matched. Verify this bed's admission assignment before opening a profile.`);
            return;
        }

        navigate('/patients', {
            state: {
                selectedPatientId: patient.id,
                profileReturn: {
                    path: location.pathname,
                    scrollY: window.scrollY,
                    viewMode,
                    groupBy,
                    wardFilter,
                    bedTypeFilter,
                    bedSearch,
                    collapsedGroups
                }
            }
        });
    };

    // Form States
    const [bedForm, setBedForm] = useState<Partial<Bed>>({ number: '', wardId: '', status: 'Available' });
    const [wardForm, setWardForm] = useState<Partial<WardMaster>>({ name: '', floorId: '', description: '' });
    const [floorForm, setFloorForm] = useState<Partial<FloorMaster>>({ name: '', level: 0 });
    const [categoryForm, setCategoryForm] = useState<Partial<BedCategory>>({ name: '', dailyRent: 0, description: '' });
    const [chargeForm, setChargeForm] = useState<Partial<BillingItem>>({ name: '', price: 0, department: 'IPD', code: '' });

    const [admissionForm, setAdmissionForm] = useState<Partial<Admission>>({
        patientId: '', bedId: '', surgeryName: '', doctorId: '', advancePaid: 0, notes: '', expectedDischargeDate: '',
        relativeName: '', relativeContact: '', caseType: 'Normal', admittedFrom: 'OPD', referredBy: ''
    });
    const [patientSearch, setPatientSearch] = useState('');
    const [patientDropdownOpen, setPatientDropdownOpen] = useState(false);
    const [patientHighlightedIndex, setPatientHighlightedIndex] = useState(0);
    const [isAdmissionSubmitting, setIsAdmissionSubmitting] = useState(false);
    const admissionSubmittingRef = useRef(false);
    const nativeDropdownOpenRef = useRef(false);
    const admissionFormRef = useRef<HTMLFormElement>(null);
    const patientSearchRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (view === 'admission') requestAnimationFrame(() => patientSearchRef.current?.focus());
    }, [view]);

    const doctors = MOCK_EMPLOYEES.filter(e =>
        e.role.toLowerCase().includes('doctor') ||
        e.role.toLowerCase().includes('ophthalmologist') ||
        e.role.toLowerCase().includes('surgeon') ||
        e.name.toLowerCase().startsWith('dr.')
    );
    const availableBeds = beds.filter(b => b.status === 'Available');
    const occupiedBedCount = beds.filter(b => b.status === 'Occupied').length;
    const sanitizationBedCount = beds.filter(b => b.status === 'Cleaning').length;
    const bedPercent = (value: number) => beds.length ? Math.round((value / beds.length) * 100) : 0;
    const getWardName = (bed: Bed) => wards.find(w => w.id === bed.wardId)?.name || bed.ward || 'General Unit';
    const wardFilterOptions = [...new Set([...wards.map(ward => ward.name), ...beds.map(getWardName)])];
    const bedTypeOptions = [...new Set([...bedCategories.map(category => category.name), ...beds.map(bed => bed.category || 'General')])];
    const filteredBeds = beds.filter(bed => {
        const wardName = getWardName(bed);
        const patientName = patients.find(patient => patient.id === bed.patientId)?.name || bed.patientName || '';
        const matchesWard = wardFilter === 'All' || wardName === wardFilter;
        const matchesType = bedTypeFilter === 'All' || (bed.category || 'General') === bedTypeFilter;
        const query = bedSearch.trim().toLowerCase();
        const matchesQuery = !query || [bed.number, bed.category || 'General', wardName, patientName].some(value => value.toLowerCase().includes(query));
        return matchesWard && matchesType && matchesQuery;
    });

    // Infrastructure Grouping Logic
    const groupedBeds = (() => {
        if (groupBy === 'none') return { 'All Beds': filteredBeds };
        const groups: { [key: string]: Bed[] } = {};
        filteredBeds.forEach(bed => {
            let key = 'Unassigned';
            if (groupBy === 'category') key = bed.category || 'General';
            else if (groupBy === 'floor') {
                const ward = wards.find(w => w.id === bed.wardId);
                const floor = floors.find(f => f.id === ward?.floorId);
                key = floor?.name || bed.floor || 'Unknown Floor';
            } else if (groupBy === 'ward') {
                key = getWardName(bed);
            }
            if (!groups[key]) groups[key] = [];
            groups[key].push(bed);
        });
        return groups;
    })();

    // Infrastructure Handlers
    const handleInfraSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (infraTab === 'beds') {
            if (editingItem) updateBed(editingItem.id, bedForm);
            else addBed({ id: `B-${Date.now()}`, ...bedForm } as Bed);
        } else if (infraTab === 'wards') {
            if (editingItem) updateWard(editingItem.id, wardForm);
            else addWard({ id: `W-${Date.now()}`, ...wardForm } as WardMaster);
        } else if (infraTab === 'floors') {
            if (editingItem) updateFloor(editingItem.id, floorForm);
            else addFloor({ id: `F-${Date.now()}`, ...floorForm } as FloorMaster);
        } else if (infraTab === 'categories') {
            if (editingItem) updateBedCategory(editingItem.id, categoryForm);
            else addBedCategory({ id: `CAT-${Date.now()}`, ...categoryForm } as BedCategory);
        } else if (infraTab === 'charges') {
            if (editingItem) updateBillingItem(editingItem.id, chargeForm);
            else addBillingItem({ id: `IPD-${Date.now()}`, ...chargeForm } as BillingItem);
        }
        setShowInfraModal(false);
        setEditingItem(null);
    };

    const handleAdmission = (e: React.FormEvent) => {
        e.preventDefault();
        if (admissionSubmittingRef.current) return;
        admissionSubmittingRef.current = true;
        setIsAdmissionSubmitting(true);
        const p = patients.find(pat => pat.id === admissionForm.patientId);
        const b = beds.find(bed => bed.id === admissionForm.bedId);
        const d = doctors.find(doc => doc.id === admissionForm.doctorId);

        if (!p || !b || !d) {
            admissionSubmittingRef.current = false;
            setIsAdmissionSubmitting(false);
            return alert("Select valid patient, bed, and doctor.");
        }

        const newAdmission: Admission = {
            id: `ADM-${Date.now().toString().slice(-6)}`,
            patientId: p.id,
            patientName: p.name,
            bedId: b.id,
            bedNumber: b.number,
            doctorId: d.id,
            doctorName: d.name,
            admissionDate: new Date().toISOString().split('T')[0],
            expectedDischargeDate: admissionForm.expectedDischargeDate,
            surgeryName: admissionForm.surgeryName,
            advancePaid: admissionForm.advancePaid || 0,
            status: 'Active',
            notes: admissionForm.notes,
            billItems: [],
            bedCategory: admissionForm.bedCategory,
            relativeName: admissionForm.relativeName,
            relativeContact: admissionForm.relativeContact,
            caseType: admissionForm.caseType as any || 'Normal',
            admittedFrom: admissionForm.admittedFrom as any || 'OPD',
            referredBy: admissionForm.referredBy
        };

        addAdmission(newAdmission);
        updateBed(b.id, { status: 'Occupied', patientId: p.id, admissionId: newAdmission.id });
        updatePatient(p.id, { status: 'IPD', assignedDoctor: d.name });

        if (newAdmission.advancePaid > 0) {
            addTransaction({
                id: `TXN-${Date.now()}`, date: new Date().toISOString().split('T')[0],
                description: `IPD Advance: ${p.name} (${newAdmission.id})`, category: 'Income',
                amount: newAdmission.advancePaid, method: 'Cash'
            });
        }
        alert("Patient Admitted Successfully.");
        admissionSubmittingRef.current = false;
        setIsAdmissionSubmitting(false);
        setView('dashboard');
    };

    const handleExport = (type: 'admissions' | 'beds') => {
        const data = type === 'admissions' ? admissions : beds;
        const csv = JSON.stringify(data, null, 2);
        const blob = new Blob([csv], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ipd_${type}_data.json`;
        a.click();
    };

    const handleAddBillItem = (admission: Admission) => {
        const service = billingItems.find(s => s.id === selectedServiceId);
        if (service && admission) {
            addAdmissionItem(admission.id, { id: service.id, description: service.name, price: service.price, qty: 1 });
            setSelectedServiceId('');
            setShowAddItemModal(false);
            setViewingAdmissionBill(admissions.find(a => a.id === admission.id) || null);
        }
    };

    const handleProcessDischarge = (adm: Admission) => {
        const patient = patients.find(p => p.id === adm.patientId);
        if (!patient) return;
        navigate('/billing', {
            state: {
                view: 'create_bill',
                department: 'IPD',
                patient: patient,
                items: adm.billItems
            }
        });
    };

    if (view === 'admission') {
        const admissionInputClass = "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-black shadow-sm outline-none transition placeholder:font-normal placeholder:text-black hover:border-teal-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
        const admissionLabelClass = "mb-1.5 block text-xs font-bold text-black";
        const sectionCardClass = "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm";
        const selectedPatient = patients.find(patient => patient.id === admissionForm.patientId);
        const entryDate = new Date();
        const entryDateParts: Record<string, string> = {
            YYYY: String(entryDate.getFullYear()),
            MM: String(entryDate.getMonth() + 1).padStart(2, '0'),
            DD: String(entryDate.getDate()).padStart(2, '0')
        };
        const formattedEntryDate = dateFormat.replace(/YYYY|MM|DD/g, token => entryDateParts[token]);
        const filteredAdmissionPatients = patients.filter(patient => {
            if (patient.status === 'IPD') return false;
            const query = patientSearch.trim().toLowerCase();
            return !query || patient.name.toLowerCase().includes(query) || patient.id.toLowerCase().includes(query);
        });
        const hasAdmissionEdits = Boolean(
            admissionForm.patientId || admissionForm.bedId || admissionForm.doctorId ||
            admissionForm.relativeName || admissionForm.relativeContact || admissionForm.surgeryName ||
            admissionForm.referredBy || admissionForm.notes || (admissionForm.advancePaid || 0) > 0 || patientSearch.trim()
        );
        const closeAdmission = () => {
            if (hasAdmissionEdits && !window.confirm('Discard the admission details entered so far?')) return;
            setPatientSearch('');
            setPatientDropdownOpen(false);
            setView('dashboard');
        };
        const focusNextAdmissionField = (current: HTMLElement) => {
            const fields = Array.from(admissionFormRef.current?.querySelectorAll<HTMLElement>('[data-admission-field="true"]') || [])
                .filter(field => !field.hasAttribute('disabled'));
            const nextIndex = fields.indexOf(current) + 1;
            (fields[nextIndex] || admissionFormRef.current?.querySelector<HTMLElement>('[data-admission-submit="true"]'))?.focus();
        };
        const handleAdmissionKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
            if (event.target instanceof HTMLSelectElement && ((event.altKey && event.key === 'ArrowDown') || ['ArrowDown', 'ArrowUp', ' '].includes(event.key))) {
                nativeDropdownOpenRef.current = true;
            }
            if (event.key === 'Enter' && event.ctrlKey) {
                event.preventDefault();
                admissionFormRef.current?.requestSubmit();
                return;
            }
            if (event.key === 'Escape') {
                if (event.target instanceof HTMLSelectElement && nativeDropdownOpenRef.current) {
                    nativeDropdownOpenRef.current = false;
                    event.preventDefault();
                    return;
                }
                if (patientDropdownOpen) {
                    event.preventDefault();
                    setPatientDropdownOpen(false);
                    setPatientSearch('');
                    return;
                }
                event.preventDefault();
                closeAdmission();
                return;
            }
            if (event.key === 'Tab') nativeDropdownOpenRef.current = false;
            if (event.key !== 'Enter' || event.defaultPrevented) return;
            const target = event.target;
            if (!(target instanceof HTMLElement) || target instanceof HTMLTextAreaElement) return;
            if (target.getAttribute('role') === 'combobox' && patientDropdownOpen) return;
            if (target.matches('[data-admission-field="true"]')) {
                if (target instanceof HTMLSelectElement) {
                    window.setTimeout(() => {
                        nativeDropdownOpenRef.current = false;
                        focusNextAdmissionField(target);
                    }, 0);
                } else {
                    event.preventDefault();
                    focusNextAdmissionField(target);
                }
            }
        };
        return (
            <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/45 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-labelledby="ipd-admission-title">
              <div className="flex max-h-[94dvh] w-full max-w-6xl animate-in zoom-in-95 duration-200 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl">
                <header className="relative flex shrink-0 flex-col gap-3 overflow-hidden border-b border-slate-200 bg-white px-4 py-3 pr-12 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:pr-14" style={{ backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.94), rgba(255,255,255,0.77)), url('/ipd-ward-background.png')", backgroundPosition: 'center 42%', backgroundSize: 'cover' }}>
                    <div className="relative z-10 flex items-center gap-3">
                        <button type="button" onClick={closeAdmission} title="Esc to close" aria-keyshortcuts="Escape" aria-label="Back to IPD & Bed Management" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white/90 text-black shadow-sm transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"><ArrowLeft size={20} /></button>
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-md shadow-teal-900/20"><BedDouble size={25} /></div>
                        <div className="min-w-0">
                            <h1 id="ipd-admission-title" className="text-xl font-black tracking-tight text-black sm:text-2xl">In-Patient Admission (IPD)</h1>
                            <p className="text-sm font-medium text-black">New Patient Admission &amp; Bed Allocation</p>
                        </div>
                    </div>
                    <div className="relative z-10 flex items-center gap-2 self-end rounded-xl border border-teal-100 bg-white/90 px-3 py-2 text-sm shadow-sm sm:self-auto">
                        <Clock size={18} className="text-teal-700" />
                        <span className="text-black">Entry Date</span>
                        <strong className="font-semibold text-black">{formattedEntryDate}</strong>
                    </div>
                    <button type="button" onClick={closeAdmission} title="Esc to close" aria-keyshortcuts="Escape" aria-label="Close admission form" className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-lg bg-white/90 text-black shadow-sm transition hover:bg-rose-50 hover:text-rose-700"><X size={19} /></button>
                </header>

                <form ref={admissionFormRef} onSubmit={handleAdmission} onKeyDown={handleAdmissionKeyDown} onFocusCapture={event => { if (event.target instanceof HTMLSelectElement) nativeDropdownOpenRef.current = true; }} onChangeCapture={event => { if (event.target instanceof HTMLSelectElement) nativeDropdownOpenRef.current = false; }} className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-3 sm:p-4">
                    <section className={sectionCardClass}>
                        <div className="flex items-center gap-3 border-b border-teal-100 bg-teal-50 px-4 py-2.5">
                            <BedDouble size={20} className="text-teal-700" />
                            <h2 className="text-base font-extrabold text-black">Patient &amp; Bed Allocation</h2>
                        </div>
                        <div className="grid grid-cols-1 gap-x-4 gap-y-3 p-4 sm:grid-cols-2 xl:grid-cols-6">
                            <div className="relative xl:col-span-3" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPatientDropdownOpen(false); }}>
                                <label htmlFor="ipd-patient-search" className={admissionLabelClass}>Registered Patient <span className="text-rose-600">*</span></label>
                                <div className="relative">
                                    <input ref={patientSearchRef} id="ipd-patient-search" data-admission-field="true" type="text" required autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={patientDropdownOpen} aria-controls="ipd-patient-options" placeholder="Search by patient name or ID..." className={`${admissionInputClass} pr-10`} value={patientDropdownOpen ? patientSearch : selectedPatient ? `${selectedPatient.name} (${selectedPatient.id})` : ''} onFocus={() => { setPatientDropdownOpen(true); setPatientSearch(''); setPatientHighlightedIndex(0); }} onChange={event => { setPatientSearch(event.target.value); setPatientHighlightedIndex(0); setPatientDropdownOpen(true); if (admissionForm.patientId) setAdmissionForm({ ...admissionForm, patientId: '' }); }} onKeyDown={event => {
                                        if (event.altKey && event.key === 'ArrowDown') {
                                            event.preventDefault();
                                            setPatientDropdownOpen(true);
                                            setPatientSearch('');
                                            setPatientHighlightedIndex(0);
                                        } else if (patientDropdownOpen && event.key === 'ArrowDown') {
                                            event.preventDefault();
                                            setPatientHighlightedIndex(index => Math.min(index + 1, filteredAdmissionPatients.length - 1));
                                        } else if (patientDropdownOpen && event.key === 'ArrowUp') {
                                            event.preventDefault();
                                            setPatientHighlightedIndex(index => Math.max(index - 1, 0));
                                        } else if (event.key === 'Escape' && patientDropdownOpen) {
                                            event.preventDefault();
                                            setPatientDropdownOpen(false);
                                            setPatientSearch('');
                                        } else if (event.key === 'Enter' && patientDropdownOpen && filteredAdmissionPatients.length > 0) {
                                            event.preventDefault();
                                            const patient = filteredAdmissionPatients[Math.min(patientHighlightedIndex, filteredAdmissionPatients.length - 1)];
                                            setAdmissionForm({ ...admissionForm, patientId: patient.id });
                                            setPatientSearch('');
                                            setPatientDropdownOpen(false);
                                            const picker = event.currentTarget;
                                            window.setTimeout(() => focusNextAdmissionField(picker), 0);
                                        }
                                    }} />
                                    <button type="button" aria-label="Show patient options" aria-expanded={patientDropdownOpen} onClick={() => { setPatientDropdownOpen(open => !open); setPatientSearch(''); }} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-black hover:text-teal-700"><ChevronDown size={17} className={`transition-transform ${patientDropdownOpen ? 'rotate-180' : ''}`} /></button>
                                </div>
                                {patientDropdownOpen && <div id="ipd-patient-options" role="listbox" className="absolute left-0 top-full z-40 mt-1 max-h-[min(20rem,60dvh)] w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                                    {filteredAdmissionPatients.length ? filteredAdmissionPatients.map((patient, index) => <button key={patient.id} type="button" role="option" aria-selected={patient.id === admissionForm.patientId} onMouseDown={event => event.preventDefault()} onClick={() => { setAdmissionForm({ ...admissionForm, patientId: patient.id }); setPatientSearch(''); setPatientDropdownOpen(false); }} className={`flex w-full items-center justify-between px-3.5 py-2 text-left transition hover:bg-teal-50 ${index === patientHighlightedIndex ? 'bg-teal-50 text-teal-900' : 'text-black'}`}>
                                        <span className="truncate text-sm font-semibold">{patient.name}</span><span className="ml-3 shrink-0 text-xs font-medium text-black">{patient.id}</span>
                                    </button>) : <p className="px-3.5 py-3 text-sm text-black">No matching patients found.</p>}
                                </div>}
                            </div>
                            <div className="xl:col-span-3"><label className={admissionLabelClass}>Select Available Bed <span className="text-rose-600">*</span></label><select data-admission-field="true" required className={admissionInputClass} value={admissionForm.bedId} onChange={e => {
                                const bed = beds.find(b => b.id === e.target.value);
                                setAdmissionForm({ ...admissionForm, bedId: e.target.value, bedCategory: bed?.category });
                            }}>
                                <option value="">-- Choose Available Bed --</option>
                                {availableBeds.map(b => {
                                    const ward = wards.find(w => w.id === b.wardId);
                                    const cat = bedCategories.find(c => c.name === b.category);
                                    return <option key={b.id} value={b.id}>{b.number} - {b.category || 'General'} ({cat ? formatCurrency(cat.dailyRent) : 'N/A'}/day) - {ward?.name || 'Unit'}</option>;
                                })}
                            </select></div>
                            <div className="sm:col-span-2 xl:col-span-2"><label className={admissionLabelClass}>Primary Doctor <span className="text-rose-600">*</span></label><select data-admission-field="true" required className={admissionInputClass} value={admissionForm.doctorId} onChange={e => setAdmissionForm({ ...admissionForm, doctorId: e.target.value })}>
                                <option value="">-- Select Specialist --</option>
                                {doctors.map(d => <option key={d.id} value={d.id}>{d.name} ({d.role})</option>)}
                            </select></div>
                            <div className="sm:col-span-1 xl:col-span-2"><label className={admissionLabelClass}>Case Type <span className="text-rose-600">*</span></label><select data-admission-field="true" required className={admissionInputClass} value={admissionForm.caseType} onChange={e => setAdmissionForm({ ...admissionForm, caseType: e.target.value as any })}>
                                <option value="Normal">Normal</option><option value="MLC">MLC (Medico-Legal Case)</option><option value="Free">Free / Charity</option>
                            </select></div>
                            <div className="sm:col-span-1 xl:col-span-2"><label className={admissionLabelClass}>Admitted From <span className="text-rose-600">*</span></label><select data-admission-field="true" required className={admissionInputClass} value={admissionForm.admittedFrom} onChange={e => setAdmissionForm({ ...admissionForm, admittedFrom: e.target.value as any })}>
                                <option value="OPD">OPD Clinic</option><option value="Emergency">Emergency / ER</option><option value="Direct">Direct Admission</option>
                            </select></div>
                        </div>
                    </section>

                    <section className={sectionCardClass}>
                        <div className="flex items-center gap-3 border-b border-blue-100 bg-blue-50 px-4 py-2.5">
                            <User size={20} className="text-blue-700" />
                            <h2 className="text-base font-extrabold text-black">Relative &amp; Attendant Information</h2>
                        </div>
                        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
                            <div><label className={admissionLabelClass}>Relative / Attendant Name</label><input data-admission-field="true" className={admissionInputClass} placeholder="Full name of Next of Kin" value={admissionForm.relativeName} onChange={e => setAdmissionForm({ ...admissionForm, relativeName: e.target.value })} /></div>
                            <div><label className={admissionLabelClass}>Attendant Contact No.</label><input data-admission-field="true" className={admissionInputClass} placeholder="Contact number" value={admissionForm.relativeContact} onChange={e => setAdmissionForm({ ...admissionForm, relativeContact: e.target.value })} /></div>
                        </div>
                    </section>

                    <section className={sectionCardClass}>
                        <div className="flex items-center gap-3 border-b border-emerald-100 bg-emerald-50 px-4 py-2.5">
                            <Activity size={20} className="text-emerald-700" />
                            <h2 className="text-base font-extrabold text-black">Clinical &amp; Financial Information</h2>
                        </div>
                        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
                            <div><label className={admissionLabelClass}>Planned Procedure (If Any)</label><input data-admission-field="true" className={admissionInputClass} placeholder="e.g. Cataract Phaco" value={admissionForm.surgeryName} onChange={e => setAdmissionForm({ ...admissionForm, surgeryName: e.target.value })} /></div>
                            <div><label className={admissionLabelClass}>Referred By</label><input data-admission-field="true" className={admissionInputClass} placeholder="Referring Doctor name" value={admissionForm.referredBy} onChange={e => setAdmissionForm({ ...admissionForm, referredBy: e.target.value })} /></div>
                            <div><label className={admissionLabelClass}>Admission Advance ({currency === 'BDT' ? '৳' : '$'})</label><input data-admission-field="true" type="number" className={`${admissionInputClass} font-extrabold text-teal-800`} value={admissionForm.advancePaid} onChange={e => setAdmissionForm({ ...admissionForm, advancePaid: parseFloat(e.target.value) })} /></div>
                        </div>
                    </section>

                    <section className={sectionCardClass}>
                        <div className="flex items-center gap-3 border-b border-indigo-100 bg-indigo-50 px-4 py-2.5">
                            <FileText size={20} className="text-indigo-700" />
                            <h2 className="text-base font-extrabold text-black">Clinical Admission Notes</h2>
                        </div>
                        <div className="p-4"><textarea data-admission-field="true" className="min-h-[76px] w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-black shadow-sm outline-none transition placeholder:text-black hover:border-indigo-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" value={admissionForm.notes} onChange={e => setAdmissionForm({ ...admissionForm, notes: e.target.value })} placeholder="Any special instructions or pre-op requirements..." /></div>
                    </section>

                    <div className="sticky bottom-0 z-10 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-lg backdrop-blur sm:p-2.5">
                        <button type="submit" data-admission-submit="true" title="Ctrl + Enter to confirm admission" aria-keyshortcuts="Control+Enter" disabled={isAdmissionSubmitting} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-extrabold text-white shadow-md shadow-teal-900/15 transition hover:bg-teal-800 focus:outline-none focus:ring-4 focus:ring-teal-200 active:translate-y-px disabled:cursor-wait disabled:opacity-70">
                            <CheckCircle size={19} /> Confirm Admission &amp; Allocate Resources
                        </button>
                    </div>
                </form>
              </div>
            </div>
        );
    }
    if (view === 'infrastructure') {
        return (
            <div className="space-y-6 animate-in fade-in duration-300 pb-20">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setView('dashboard')} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><ArrowLeft size={24} /></button>
                        <h1 className="text-2xl font-bold text-black">Hospital Infrastructure Master</h1>
                    </div>
                    <button onClick={() => { setEditingItem(null); setShowInfraModal(true); }} className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm shadow-lg flex items-center gap-2">
                        <Plus size={18} /> Add {infraTab.slice(0, -1)}
                    </button>
                </div>

                <div className="flex bg-white p-1 rounded-2xl border border-slate-200 w-fit shadow-sm overflow-x-auto">
                    <button onClick={() => setInfraTab('floors')} className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${infraTab === 'floors' ? 'bg-indigo-600 text-white shadow-md' : 'text-black hover:bg-slate-50'}`}>Floors</button>
                    <button onClick={() => setInfraTab('wards')} className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${infraTab === 'wards' ? 'bg-indigo-600 text-white shadow-md' : 'text-black hover:bg-slate-50'}`}>Wards</button>
                    <button onClick={() => setInfraTab('beds')} className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${infraTab === 'beds' ? 'bg-indigo-600 text-white shadow-md' : 'text-black hover:bg-slate-50'}`}>Beds</button>
                    <button onClick={() => setInfraTab('categories')} className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${infraTab === 'categories' ? 'bg-indigo-600 text-white shadow-md' : 'text-black hover:bg-slate-50'}`}>Bed Categories</button>
                    <button onClick={() => setInfraTab('charges')} className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${infraTab === 'charges' ? 'bg-indigo-600 text-white shadow-md' : 'text-black hover:bg-slate-50'}`}>IPD Charges</button>
                </div>

                <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-black font-black uppercase text-xs tracking-widest">
                                <tr>
                                    <th className="px-8 py-5">Identity / Name</th>
                                    {(infraTab === 'beds' || infraTab === 'charges') && <th className="px-8 py-5">Category / Dept</th>}
                                    {infraTab === 'wards' && <th className="px-8 py-5">Floor</th>}
                                    <th className="px-8 py-5">Status / Detail / Price</th>
                                    <th className="px-8 py-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {infraTab === 'floors' && floors.map(f => (
                                    <tr key={f.id} className="hover:bg-slate-50 group">
                                        <td className="px-8 py-5 font-bold">{f.name}</td>
                                        <td className="px-8 py-5 text-black">Level {f.level}</td>
                                        <td className="px-8 py-5 text-right">
                                            <button onClick={() => { setEditingItem(f); setFloorForm(f); setShowInfraModal(true); }} className="p-2 text-black hover:text-indigo-600"><Edit size={16} /></button>
                                            <button onClick={() => deleteFloor(f.id)} className="p-2 text-black hover:text-rose-600"><Trash2 size={16} /></button>
                                        </td>
                                    </tr>
                                ))}
                                {infraTab === 'wards' && wards.map(w => (
                                    <tr key={w.id} className="hover:bg-slate-50 group">
                                        <td className="px-8 py-5 font-bold">{w.name}</td>
                                        <td className="px-8 py-5">{floors.find(f => f.id === w.floorId)?.name || 'Unknown'}</td>
                                        <td className="px-8 py-5 text-black">{w.description}</td>
                                        <td className="px-8 py-5 text-right">
                                            <button onClick={() => { setEditingItem(w); setWardForm(w); setShowInfraModal(true); }} className="p-2 text-black hover:text-indigo-600"><Edit size={16} /></button>
                                            <button onClick={() => deleteWard(w.id)} className="p-2 text-black hover:text-rose-600"><Trash2 size={16} /></button>
                                        </td>
                                    </tr>
                                ))}
                                {infraTab === 'beds' && beds.map(b => {
                                    const ward = wards.find(w => w.id === b.wardId);
                                    return (
                                        <tr key={b.id} className="hover:bg-slate-50 group">
                                            <td className="px-8 py-5 font-bold">Bed {b.number}</td>
                                            <td className="px-8 py-5">{ward?.name || 'General'}</td>
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-2">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-black uppercase ${b.status === 'Occupied' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{b.status}</span>
                                                    {b.category && <span className="px-2 py-0.5 bg-slate-100 text-black rounded text-xs font-bold">{b.category}</span>}
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-right">
                                                <button onClick={() => { setEditingItem(b); setBedForm(b); setShowInfraModal(true); }} className="p-2 text-black hover:text-indigo-600"><Edit size={16} /></button>
                                                <button onClick={() => deleteBed(b.id)} className="p-2 text-black hover:text-rose-600"><Trash2 size={16} /></button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {infraTab === 'categories' && bedCategories.map(c => (
                                    <tr key={c.id} className="hover:bg-slate-50 group">
                                        <td className="px-8 py-5 font-bold">{c.name}</td>
                                        <td className="px-8 py-5 text-black">{c.description || '--'}</td>
                                        <td className="px-8 py-5 font-black text-indigo-600">{formatCurrency(c.dailyRent)}/day</td>
                                        <td className="px-8 py-5 text-right">
                                            <button onClick={() => { setEditingItem(c); setCategoryForm(c); setShowInfraModal(true); }} className="p-2 text-black hover:text-indigo-600"><Edit size={16} /></button>
                                            <button onClick={() => deleteBedCategory(c.id)} className="p-2 text-black hover:text-rose-600"><Trash2 size={16} /></button>
                                        </td>
                                    </tr>
                                ))}
                                {infraTab === 'charges' && billingItems.filter(bi => bi.department === 'IPD').map(bi => (
                                    <tr key={bi.id} className="hover:bg-slate-50 group">
                                        <td className="px-8 py-5 font-bold">{bi.name}</td>
                                        <td className="px-8 py-5"><span className="text-xs font-bold text-black uppercase tracking-widest">{bi.department}</span></td>
                                        <td className="px-8 py-5 font-black text-teal-600">{formatCurrency(bi.price)}</td>
                                        <td className="px-8 py-5 text-right">
                                            <button onClick={() => { setEditingItem(bi); setChargeForm(bi); setShowInfraModal(true); }} className="p-2 text-black hover:text-indigo-600"><Edit size={16} /></button>
                                            <button onClick={() => deleteBillingItem(bi.id)} className="p-2 text-black hover:text-rose-600"><Trash2 size={16} /></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Infrastructure Modal */}
                {showInfraModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
                            <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                                <h3 className="font-bold">Manage {infraTab.charAt(0).toUpperCase() + infraTab.slice(1, -1)}</h3>
                                <button onClick={() => setShowInfraModal(false)}><X /></button>
                            </div>
                            <form onSubmit={handleInfraSubmit} className="p-8 space-y-4">
                                {infraTab === 'floors' && (
                                    <>
                                        <input required placeholder="Floor Name" className="w-full p-3 border rounded-xl" value={floorForm.name} onChange={e => setFloorForm({ ...floorForm, name: e.target.value })} />
                                        <input required type="number" placeholder="Level Index" className="w-full p-3 border rounded-xl" value={floorForm.level} onChange={e => setFloorForm({ ...floorForm, level: parseInt(e.target.value) })} />
                                    </>
                                )}
                                {infraTab === 'wards' && (
                                    <>
                                        <input required placeholder="Ward Name" className="w-full p-3 border rounded-xl" value={wardForm.name} onChange={e => setWardForm({ ...wardForm, name: e.target.value })} />
                                        <select required className="w-full p-3 border rounded-xl bg-white" value={wardForm.floorId} onChange={e => setWardForm({ ...wardForm, floorId: e.target.value })}>
                                            <option value="">-- Select Floor --</option>
                                            {floors.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                                        </select>
                                        <textarea placeholder="Description" className="w-full p-3 border rounded-xl" value={wardForm.description} onChange={e => setWardForm({ ...wardForm, description: e.target.value })} />
                                    </>
                                )}
                                {infraTab === 'beds' && (
                                    <>
                                        <input required placeholder="Bed Number / Label" className="w-full p-3 border rounded-xl" value={bedForm.number} onChange={e => setBedForm({ ...bedForm, number: e.target.value })} />
                                        <select required className="w-full p-3 border rounded-xl bg-white" value={bedForm.wardId} onChange={e => setBedForm({ ...bedForm, wardId: e.target.value })}>
                                            <option value="">-- Select Ward --</option>
                                            {wards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                        </select>
                                        <select className="w-full p-3 border rounded-xl bg-white" value={bedForm.status} onChange={e => setBedForm({ ...bedForm, status: e.target.value as any })}>
                                            <option>Available</option><option>Occupied</option><option>Cleaning</option><option>Maintenance</option>
                                        </select>
                                        <select className="w-full p-3 border rounded-xl bg-white font-bold" value={bedForm.category} onChange={e => setBedForm({ ...bedForm, category: e.target.value })}>
                                            <option value="">-- Select Bed Category --</option>
                                            {bedCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                        </select>
                                    </>
                                )}
                                {infraTab === 'categories' && (
                                    <>
                                        <input required placeholder="Category Name (e.g. VIP Cabin)" className="w-full p-3 border rounded-xl" value={categoryForm.name} onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })} />
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-black font-bold">{currency === 'BDT' ? '৳' : '$'}</span>
                                            <input required type="number" placeholder="Daily Rent" className="w-full p-3 pl-8 border rounded-xl font-black text-teal-700" value={categoryForm.dailyRent} onChange={e => setCategoryForm({ ...categoryForm, dailyRent: parseFloat(e.target.value) })} />
                                        </div>
                                        <textarea placeholder="Category Description" className="w-full p-3 border rounded-xl" value={categoryForm.description} onChange={e => setCategoryForm({ ...categoryForm, description: e.target.value })} />
                                    </>
                                )}
                                {infraTab === 'charges' && (
                                    <>
                                        <input required placeholder="Charge Name (e.g. Nursing Fee)" className="w-full p-3 border rounded-xl font-bold" value={chargeForm.name} onChange={e => setChargeForm({ ...chargeForm, name: e.target.value })} />
                                        <input placeholder="Service Code" className="w-full p-3 border rounded-xl font-mono" value={chargeForm.code} onChange={e => setChargeForm({ ...chargeForm, code: e.target.value })} />
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-black font-bold">{currency === 'BDT' ? '৳' : '$'}</span>
                                            <input required type="number" placeholder="Charge Price" className="w-full p-3 pl-8 border rounded-xl font-black text-teal-700" value={chargeForm.price} onChange={e => setChargeForm({ ...chargeForm, price: parseFloat(e.target.value) })} />
                                        </div>
                                    </>
                                )}
                                <button type="submit" className="w-full py-4 bg-teal-600 text-white rounded-2xl font-bold uppercase text-xs tracking-widest hover:bg-teal-700">Save Asset Configuration</button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (view === 'reports') {
        return (
            <div className="space-y-6 animate-in fade-in duration-300 pb-20">
                <div className="flex justify-between items-center bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
                    <button onClick={() => setView('dashboard')} className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-black hover:bg-slate-100 transition-all flex items-center gap-2 font-black text-xs uppercase tracking-widest">
                        <ArrowLeft size={18} /> Back to Dashboard
                    </button>
                    <div className="flex gap-2">
                        <button onClick={() => window.print()} className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 flex items-center gap-2 shadow-lg shadow-indigo-100">
                            <Printer size={18} /> Print Statement
                        </button>
                        <button onClick={() => handleExport('admissions')} className="px-5 py-2.5 bg-white border border-slate-200 text-black rounded-xl font-bold text-sm hover:bg-slate-50 flex items-center gap-2">
                            <Download size={18} /> Export Data
                        </button>
                    </div>
                </div>

                <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
                    <div className="flex flex-col md:flex-row justify-between items-end gap-6 mb-8 border-b border-slate-50 pb-8">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 flex-1 w-full">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-black uppercase tracking-widest">Start Date</label>
                                <CustomDatePicker
                                    value={reportFilters.startDate}
                                    onChange={e => setReportFilters({ ...reportFilters, startDate: e.target.value })}
                                    className="!p-2.5 !rounded-xl !bg-slate-50 !font-bold"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-black uppercase tracking-widest">End Date</label>
                                <CustomDatePicker
                                    value={reportFilters.endDate}
                                    onChange={e => setReportFilters({ ...reportFilters, endDate: e.target.value })}
                                    className="!p-2.5 !rounded-xl !bg-slate-50 !font-bold"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-black uppercase tracking-widest">Bed Category</label>
                                <select className="w-full p-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white transition-all outline-none" value={reportFilters.category} onChange={e => setReportFilters({ ...reportFilters, category: e.target.value })}>
                                    <option value="All">All Categories</option>
                                    {bedCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-black uppercase tracking-widest">Hospital Floor</label>
                                <select className="w-full p-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white transition-all outline-none" value={reportFilters.floor} onChange={e => setReportFilters({ ...reportFilters, floor: e.target.value })}>
                                    <option value="All">All Floors</option>
                                    {floors.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-black uppercase tracking-widest">Clinical Ward</label>
                                <select className="w-full p-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white transition-all outline-none" value={reportFilters.ward} onChange={e => setReportFilters({ ...reportFilters, ward: e.target.value })}>
                                    <option value="All">All Wards</option>
                                    {wards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    <div id="ipd-ledger-report" className="overflow-x-auto">
                        <div className="mb-10 text-center hidden print:block">
                            <h2 className="text-3xl font-black uppercase tracking-tighter text-black">Bed Ledger Statement</h2>
                            <p className="text-black font-bold mt-1 uppercase text-xs tracking-widest">Visionary Care HMS Enterprise</p>
                        </div>
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 text-black border-b border-slate-100">
                                <tr>
                                    <th className="px-6 py-5 text-xs font-black uppercase tracking-widest">Adm. Date</th>
                                    <th className="px-6 py-5 text-xs font-black uppercase tracking-widest">Patient Details</th>
                                    <th className="px-6 py-5 text-xs font-black uppercase tracking-widest">Bed / Allocation</th>
                                    <th className="px-6 py-5 text-xs font-black uppercase tracking-widest">Clinical Team</th>
                                    <th className="px-6 py-5 text-xs font-black uppercase tracking-widest text-right">Advance Paid</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {admissions.filter(adm => {
                                    const bed = beds.find(b => b.id === adm.bedId);
                                    const ward = wards.find(w => w.id === bed?.wardId);
                                    const floor = floors.find(f => f.id === ward?.floorId);
                                    const matchCategory = reportFilters.category === 'All' || adm.bedCategory === reportFilters.category;
                                    const matchFloor = reportFilters.floor === 'All' || floor?.id === reportFilters.floor;
                                    const matchWard = reportFilters.ward === 'All' || ward?.id === reportFilters.ward;
                                    const matchStart = !reportFilters.startDate || adm.admissionDate >= reportFilters.startDate;
                                    const matchEnd = !reportFilters.endDate || adm.admissionDate <= reportFilters.endDate;
                                    return matchCategory && matchFloor && matchWard && matchStart && matchEnd;
                                }).map(adm => {
                                    const bed = beds.find(b => b.id === adm.bedId);
                                    const ward = wards.find(w => w.id === bed?.wardId);
                                    const floor = floors.find(f => f.id === ward?.floorId);
                                    return (
                                        <tr key={adm.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-6 py-5 font-mono text-xs font-bold text-black">{adm.admissionDate}</td>
                                            <td className="px-6 py-5">
                                                <div className="font-black text-black">{adm.patientName}</div>
                                                <div className="text-xs text-indigo-600 font-black uppercase tracking-tighter">{adm.id}</div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-black text-black">{adm.bedNumber}</span>
                                                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-black uppercase">{adm.bedCategory}</span>
                                                </div>
                                                <div className="text-xs text-black font-bold uppercase tracking-tighter mt-1">{floor?.name || 'NA'} • {ward?.name || 'NA'}</div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="font-bold text-black">{adm.doctorName}</div>
                                                <div className="text-xs text-teal-600 font-black uppercase tracking-widest">{adm.caseType}</div>
                                            </td>
                                            <td className="px-6 py-5 text-right font-black text-black">{formatCurrency(adm.advancePaid)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div id="ipd-print" className="space-y-5 animate-in fade-in duration-300 pb-8">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/80 px-5 py-4 shadow-sm backdrop-blur-sm" style={{ backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.78), rgba(255,255,255,0.68)), url('/ipd-ward-background.png')", backgroundPosition: 'center 42%', backgroundSize: 'cover' }}>
                <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-md shadow-teal-900/15"><BedDouble size={25} /></div>
                    <div>
                        <h1 className="text-2xl font-black tracking-tight text-black">IPD &amp; Bed Management</h1>
                        <p className="mt-0.5 text-sm text-black">In-Patient Department (IPD) • Bed Allocation, Admission &amp; Bed Status</p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button onClick={() => setView('reports')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-black shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800">
                        <FileText size={17} /> Bed Ledger Reports
                    </button>
                    <button onClick={() => setView('infrastructure')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-black shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800">
                        <CogIcon size={17} /> IPD Setup &amp; Configuration
                    </button>
                    <button onClick={() => setView('admission')} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-teal-900/15 transition hover:bg-teal-800">
                        <Plus size={17} /> Process New Admission
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                {[
                    { label: 'Total Beds', value: beds.length, icon: BedDouble, tone: 'border-sky-200 bg-gradient-to-br from-sky-50 to-blue-100/80 text-sky-700', hint: 'Registered in Room Master', percent: null, ring: '#0284c7' },
                    { label: 'Admitted / Occupied', value: occupiedBedCount, icon: User, tone: 'border-rose-200 bg-gradient-to-br from-rose-50 to-pink-100/80 text-rose-700', hint: 'Currently assigned', percent: bedPercent(occupiedBedCount), ring: '#e11d48' },
                    { label: 'Available Beds', value: availableBeds.length, icon: CheckCircle, tone: 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-green-100/80 text-emerald-700', hint: 'Ready for admission', percent: bedPercent(availableBeds.length), ring: '#059669' },
                    { label: 'Sanitization', value: sanitizationBedCount, icon: Clock, tone: 'border-amber-200 bg-gradient-to-br from-amber-50 to-orange-100/80 text-amber-700', hint: 'Being prepared', percent: bedPercent(sanitizationBedCount), ring: '#d97706' },
                ].map((stat) => (
                    <div key={stat.label} className={`relative flex min-h-[112px] items-center justify-between overflow-hidden rounded-2xl border p-4 shadow-sm ${stat.tone}`}>
                        <div className="relative z-10">
                            <p className="text-xs font-black uppercase tracking-[0.12em] opacity-80">{stat.label}</p>
                            <p className="mt-1 text-3xl font-black leading-none text-black">{stat.value}</p>
                            <p className="mt-2 text-xs font-medium text-black">{stat.hint}</p>
                        </div>
                        {stat.percent === null ? <>
                            <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-sky-500 text-white shadow-md shadow-sky-800/15"><stat.icon size={29} /></div>
                            <img src="/ipd-bed-illustration.png" alt="" className="absolute -bottom-4 right-2 h-20 w-28 object-contain opacity-30" />
                        </> : <div className="relative flex h-[62px] w-[62px] items-center justify-center">
                            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
                                <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="5" />
                                <circle cx="24" cy="24" r="19" fill="none" stroke={stat.ring} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(stat.percent / 100) * 119.4} 119.4`} />
                            </svg>
                            <span className="text-sm font-black text-black">{stat.percent}%</span>
                        </div>}
                    </div>
                ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="print:hidden flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="inline-flex w-fit rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                        <button onClick={() => setViewMode('grid')} className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-bold transition ${viewMode === 'grid' ? 'bg-teal-700 text-white shadow-sm' : 'text-black hover:bg-slate-50'}`}><Grid size={17} /> Bed View</button>
                        <button onClick={() => setViewMode('list')} className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-bold transition ${viewMode === 'list' ? 'bg-teal-700 text-white shadow-sm' : 'text-black hover:bg-slate-50'}`}><List size={17} /> List View</button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select aria-label="Filter by ward" className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-black outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100" value={wardFilter} onChange={e => setWardFilter(e.target.value)}>
                            <option value="All">All Wards</option>{wardFilterOptions.map(ward => <option key={ward} value={ward}>{ward}</option>)}
                        </select>
                        <select aria-label="Filter by bed type" className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-black outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100" value={bedTypeFilter} onChange={e => setBedTypeFilter(e.target.value)}>
                            <option value="All">All Bed Types</option>{bedTypeOptions.map(type => <option key={type} value={type}>{type}</option>)}
                        </select>
                        <select className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-black outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100" value={groupBy} onChange={(e) => setGroupBy(e.target.value as any)}>
                            <option value="none">Ungrouped View</option>
                            <option value="category">By Bed Category</option>
                            <option value="floor">By Floor Level</option>
                            <option value="ward">By Clinical Ward</option>
                        </select>
                        <button onClick={() => handleExport('admissions')} className="rounded-xl border border-slate-200 bg-white p-2.5 text-black transition hover:border-teal-200 hover:text-teal-700" title="Export JSON Data"><Download size={18} /></button>
                        <button onClick={() => window.print()} className="rounded-xl border border-slate-200 bg-white p-2.5 text-black transition hover:border-teal-200 hover:text-teal-700" title="Print Current View"><Printer size={18} /></button>
                        <button onClick={() => window.location.reload()} className="rounded-xl border border-slate-200 bg-white p-2.5 text-black transition hover:border-teal-200 hover:text-teal-700" title="Refresh Bed Data"><RefreshCw size={18} /></button>
                        <label className="relative min-w-[220px] flex-1 lg:w-64 lg:flex-none">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black" size={17} />
                            <input value={bedSearch} onChange={e => setBedSearch(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-black focus:border-teal-500 focus:ring-2 focus:ring-teal-100" placeholder="Search beds or patients..." />
                        </label>
                    </div>
                </div>

                {viewMode === 'grid' ? (
                    <div className="space-y-5 p-4 sm:p-5">
                        {Object.entries(groupedBeds).map(([groupName, groupBeds]) => (
                            <section key={groupName} className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
                                <button type="button" onClick={() => setCollapsedGroups(current => ({ ...current, [groupName]: !current[groupName] }))} className="flex w-full items-center gap-3 border-b border-teal-100 bg-teal-50/80 px-4 py-3 text-left transition hover:bg-teal-100/80">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-teal-700 shadow-sm">
                                        {groupBy === 'floor' ? <Layers size={18} /> : groupBy === 'ward' ? <MapPin size={18} /> : <Building size={18} />}
                                    </div>
                                    <h4 className="font-black text-black">{groupName}</h4>
                                    <span className="rounded-full bg-teal-100 px-2.5 py-1 text-xs font-bold text-teal-800">{groupBeds.length} Beds</span>
                                    <span className="ml-auto text-teal-800">{collapsedGroups[groupName] ? <ChevronDown size={19} /> : <ChevronUp size={19} />}</span>
                                </button>
                                {!collapsedGroups[groupName] && <div className="grid grid-cols-1 gap-3 p-3 xl:grid-cols-2 2xl:grid-cols-3">
                                    {groupBeds.map(bed => {
                                        const ward = wards.find(w => w.id === bed.wardId);
                                        const floor = floors.find(f => f.id === ward?.floorId);
                                        const patient = patients.find(p => p.id === bed.patientId);
                                        const patientName = patient?.name || bed.patientName || '';
                                        const admission = admissions.find(a => a.id === bed.admissionId);
                                        const admittedDate = admission?.admissionDate || bed.admissionDate;
                                        const stayDays = admittedDate ? Math.max(1, Math.floor((Date.now() - new Date(admittedDate).getTime()) / 86400000) + 1) : null;
                                        const isOccupied = bed.status === 'Occupied';
                                        const statusStyle = bed.status === 'Occupied'
                                            ? { card: 'border-rose-200 bg-gradient-to-br from-rose-50/90 to-white', art: 'bg-rose-100/70', badge: 'bg-rose-100 text-rose-800', label: 'Occupied' }
                                            : bed.status === 'Available'
                                                ? { card: 'border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-white', art: 'bg-emerald-100/70', badge: 'bg-emerald-100 text-emerald-800', label: 'Available' }
                                                : bed.status === 'Cleaning'
                                                    ? { card: 'border-amber-200 bg-gradient-to-br from-amber-50/90 to-white', art: 'bg-amber-100/70', badge: 'bg-amber-100 text-amber-800', label: 'Sanitization' }
                                                    : { card: 'border-slate-200 bg-gradient-to-br from-slate-100 to-white', art: 'bg-slate-200/70', badge: 'bg-slate-200 text-black', label: 'Unavailable' };
                                        return (
                                            <article key={bed.id} className={`flex min-h-[220px] gap-3 rounded-2xl border p-3 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ${statusStyle.card}`}>
                                                <div className={`relative flex w-[36%] min-w-[112px] items-center justify-center overflow-hidden rounded-xl ${statusStyle.art}`}>
                                                    <div className="absolute -bottom-7 -left-5 h-24 w-24 rounded-full bg-white/50" />
                                                    <div className="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-white/50" />
                                                    <img src="/ipd-bed-illustration.png" alt="Hospital bed" className="relative z-10 h-full max-h-[190px] w-full object-contain drop-shadow-sm" />
                                                </div>
                                                <div className="flex min-w-0 flex-1 flex-col">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <h3 className="truncate text-2xl font-black leading-none text-black">{bed.number}</h3>
                                                            <p className="mt-1 truncate text-sm font-semibold text-black">{bed.category || 'General'} · {ward?.name || 'General Unit'}</p>
                                                        </div>
                                                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${statusStyle.badge}`}>{statusStyle.label}</span>
                                                    </div>
                                                    <div className="my-2.5 h-px bg-slate-200/80" />
                                                    {isOccupied ? (
                                                        <div className="min-w-0">
                                                            <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-black"><User size={13} />Patient Assigned</p>
                                                            <p className="mt-0.5 truncate text-sm font-bold text-black">{patientName || 'Patient details unavailable'}</p>
                                                            <p className="mt-1 text-xs text-black">Admitted: {admittedDate || '—'}{stayDays ? ` · Stay: ${stayDays} ${stayDays === 1 ? 'Day' : 'Days'}` : ''}</p>
                                                        </div>
                                                    ) : bed.status === 'Available' ? (
                                                        <div className="min-w-0 text-xs text-black">
                                                            <p className="flex items-center gap-1.5 font-semibold text-emerald-800"><CheckCircle size={14} /> Ready for admission</p>
                                                            <p className="mt-1 truncate">Bed Type: {bed.category || 'General'}</p>
                                                            <p className="mt-1 flex items-center gap-1.5 truncate"><Building size={13} />{floor?.name || bed.floor || ward?.name || 'Ward not assigned'}</p>
                                                        </div>
                                                    ) : (
                                                        <div className="min-w-0 text-xs text-black">
                                                            <p className={`flex items-center gap-1.5 font-semibold ${bed.status === 'Cleaning' ? 'text-amber-800' : 'text-black'}`}>
                                                                {bed.status === 'Cleaning' ? <Clock size={14} /> : <AlertCircle size={14} />}
                                                                {bed.status === 'Cleaning' ? 'Sanitization in progress' : 'Unavailable for assignment'}
                                                            </p>
                                                            <p className="mt-1 truncate">{floor?.name || bed.floor || ward?.name || 'Ward not assigned'}</p>
                                                        </div>
                                                    )}
                                                    <div className="mt-auto flex items-center gap-2 pt-2.5">
                                                        {isOccupied ? <button onClick={() => openAssignedPatient(bed)} className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-black transition hover:border-teal-400 hover:bg-teal-50"><span className="inline-flex items-center justify-center gap-1.5"><User size={15} />View Patient</span></button> : bed.status === 'Available' ? <button onClick={() => setView('admission')} className="flex-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-800"><span className="inline-flex items-center justify-center gap-2"><Plus size={15} /> Assign Patient</span></button> : <span className="flex-1 rounded-lg bg-white/70 px-2 py-2 text-center text-[11px] font-semibold text-black">Assignment paused</span>}
                                                        <div className="relative">
                                                            <button type="button" onClick={() => setOpenBedMenu(openBedMenu === bed.id ? null : bed.id)} className="rounded-lg border border-slate-300 bg-white p-2 text-black transition hover:bg-slate-50" aria-label={`Actions for bed ${bed.number}`}><MoreVertical size={17} /></button>
                                                            {openBedMenu === bed.id && <div className="absolute bottom-full right-0 z-20 mb-1 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                                                                {isOccupied && <>
                                                                    <button onClick={() => { const adm = admissions.find(a => a.id === bed.admissionId); if (adm) setViewingAdmissionBill(adm); setOpenBedMenu(null); }} className="w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-black hover:bg-teal-50">View Running Bill</button>
                                                                    <button onClick={() => { const adm = admissions.find(a => a.id === bed.admissionId); if (adm) handleProcessDischarge(adm); setOpenBedMenu(null); }} className="w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-black hover:bg-teal-50">Process Checkout</button>
                                                                </>}
                                                                <button onClick={() => { setInfraTab('beds'); setEditingItem(bed); setBedForm(bed); setShowInfraModal(true); setView('infrastructure'); setOpenBedMenu(null); }} className="w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-black hover:bg-teal-50">Edit Bed Details</button>
                                                            </div>}
                                                        </div>
                                                    </div>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>}
                            </section>
                        ))}
                        {filteredBeds.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center"><BedDouble className="mx-auto text-black" size={36} /><p className="mt-3 font-bold text-black">No beds match these filters</p><p className="mt-1 text-sm text-black">Adjust the ward, bed type, or search to see more beds.</p></div>}
                    </div>
                ) : (
                    <div className="overflow-x-auto p-3 sm:p-4">
                        <table className="w-full min-w-[820px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs font-black uppercase tracking-wider text-black">
                                <tr>
                                    <th className="rounded-l-xl px-4 py-3">Admission ID</th>
                                    <th className="px-4 py-3">Patient Name</th>
                                    <th className="px-4 py-3">Bed / Unit</th>
                                    <th className="px-4 py-3">Surgeon / Doctor</th>
                                    <th className="px-4 py-3">Admission Date</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="rounded-r-xl px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {admissions.map(adm => (
                                    <tr key={adm.id} className="transition-colors hover:bg-teal-50/40">
                                        <td className="px-4 py-4 font-mono text-xs font-bold text-teal-700">{adm.id}</td>
                                        <td className="px-4 py-4"><div className="font-bold text-black">{adm.patientName}</div><div className="mt-0.5 text-xs text-black">ID: {adm.patientId}</div></td>
                                        <td className="px-4 py-4 font-bold text-black">{adm.bedNumber}</td>
                                        <td className="px-4 py-4 text-black">{adm.doctorName}</td>
                                        <td className="px-4 py-4 font-mono text-black">{adm.admissionDate}</td>
                                        <td className="px-4 py-4"><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${adm.status === 'Active' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-100 text-black'}`}>{adm.status}</span></td>
                                        <td className="px-4 py-4 text-right"><div className="flex justify-end gap-1.5">
                                            <button onClick={() => setViewingAdmissionBill(adm)} className="rounded-lg p-2 text-black transition hover:bg-teal-50 hover:text-teal-700" title="View Running Bill"><DollarSign size={16} /></button>
                                            <button onClick={() => handleProcessDischarge(adm)} className="rounded-lg p-2 text-black transition hover:bg-emerald-50 hover:text-emerald-700" title="Process Discharge"><LogOut size={16} /></button>
                                            <button className="rounded-lg p-2 text-black transition hover:bg-slate-100 hover:text-black" title="Edit Admission"><Edit size={16} /></button>
                                        </div></td>
                                    </tr>
                                ))}
                                {admissions.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-black">No active patient admissions found.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            {/* Admission Bill Modal */}
            {viewingAdmissionBill && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-lg">Running Bill: {viewingAdmissionBill.patientName}</h3>
                                <p className="text-xs text-black font-mono">{viewingAdmissionBill.id}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => downloadPDF('ipd-running-bill', `Bill_${viewingAdmissionBill.patientName}.pdf`)}
                                    className="p-2 hover:bg-slate-800 rounded-lg text-black transition-colors"
                                    title="Export PDF"
                                >
                                    <Download size={18} />
                                </button>
                                <button
                                    onClick={() => shareToWhatsApp('ipd-running-bill', `Running Bill for ${viewingAdmissionBill.patientName}: ${viewingAdmissionBill.id}`)}
                                    className="p-2 hover:bg-slate-800 rounded-lg text-green-500 transition-colors"
                                    title="Share to WhatsApp"
                                >
                                    <Mail size={18} />
                                </button>
                                <button onClick={() => setViewingAdmissionBill(null)} className="p-2 hover:bg-slate-800 rounded-full transition-colors"><X /></button>
                            </div>
                        </div>
                        <div className="p-8 flex-1 overflow-y-auto" id="ipd-running-bill">
                            <div className="flex justify-between items-center mb-6">
                                <h4 className="text-sm font-black uppercase text-black tracking-widest">Billable Items</h4>
                                <button onClick={() => setShowAddItemModal(true)} className="px-4 py-2 bg-teal-50 text-teal-700 rounded-xl text-xs font-bold border border-teal-100 flex items-center gap-2 transition-all hover:bg-teal-600 hover:text-white"><Plus size={14} /> Add Service</button>
                            </div>

                            <table className="w-full text-sm">
                                <thead className="text-black font-bold border-b border-slate-100">
                                    <tr>
                                        <th className="py-3 text-left">Description</th>
                                        <th className="py-3 text-center">Qty</th>
                                        <th className="py-3 text-right">Unit Price</th>
                                        <th className="py-3 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {viewingAdmissionBill.billItems.map((item, idx) => (
                                        <tr key={idx}>
                                            <td className="py-3 font-medium text-black">{item.description}</td>
                                            <td className="py-3 text-center">{item.qty}</td>
                                            <td className="py-3 text-right">{formatCurrency(item.price)}</td>
                                            <td className="py-3 text-right font-bold">{formatCurrency(item.price * item.qty)}</td>
                                        </tr>
                                    ))}
                                    {viewingAdmissionBill.billItems.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="py-10 text-center text-black italic">No billable items added yet.</td>
                                        </tr>
                                    )}
                                </tbody>
                                <tfoot>
                                    <tr className="border-t-2 border-slate-900">
                                        <td colSpan={3} className="py-4 text-right font-black uppercase text-xs tracking-widest text-black">Total Outstanding</td>
                                        <td className="py-4 text-right font-black text-xl text-black">{formatCurrency(viewingAdmissionBill.billItems.reduce((acc, i) => acc + (i.price * i.qty), 0))}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                        <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-4">
                            <button onClick={() => handleProcessDischarge(viewingAdmissionBill)} className="flex-1 py-4 bg-teal-600 text-white rounded-2xl font-black uppercase text-xs tracking-[0.2em] shadow-lg shadow-teal-100 hover:bg-teal-700 transition-all">Proceed to Checkout</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Item Modal */}
            {showAddItemModal && viewingAdmissionBill && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in zoom-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                            <h3 className="font-bold">Add Service to Bill</h3>
                            <button onClick={() => setShowAddItemModal(false)}><X /></button>
                        </div>
                        <div className="p-8 space-y-6">
                            <div className="space-y-1">
                                <label className="text-xs font-black text-black uppercase tracking-widest">Select Service</label>
                                <select className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:ring-2 focus:ring-teal-500" value={selectedServiceId} onChange={e => setSelectedServiceId(e.target.value)}>
                                    <option value="">-- Choose Service / Item --</option>
                                    {billingItems.filter(s => s.department === 'IPD' || s.department === 'General').map(s => (
                                        <option key={s.id} value={s.id}>{s.name} - {formatCurrency(s.price)}</option>
                                    ))}
                                </select>
                            </div>
                            <button onClick={() => handleAddBillItem(viewingAdmissionBill)} disabled={!selectedServiceId} className="w-full py-4 bg-teal-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-teal-700 disabled:opacity-50 disabled:bg-slate-400">Add to Running Bill</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default IPD;
