import React, { useState, useEffect, useMemo } from 'react';
import { normalizeRoomCategory, useData } from '../contexts/DataContext';
import { Patient, Vitals, PatientFlowStage } from '../types';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import {
    Search, Clock, FileText, Printer, Save, Plus, Trash2, Eye,
    Thermometer, Activity, User, ChevronRight, HeartPulse,
    AlertCircle, CheckCircle, Phone, MapPin, AlertTriangle,
    Grid, List, Stethoscope, Edit, MoreHorizontal, ArrowLeft, Download,
    RefreshCw, ArrowRightLeft, BedDouble, Scissors, Users, X, Heart, Info,
    Settings, Compass, Check, Filter, Layers, Building2, SlidersHorizontal
} from 'lucide-react';
import { MOCK_EMPLOYEES } from '../constants';
import { PatientFlowAdminModal } from '../components/PatientFlowAdminModal';

const OPD: React.FC = () => {
    const {
        patients, updatePatient, deletePatient, beds, updateBed,
        progressPatientFlow, transferPatientToSpecializedClinic, getGeneralConsultationRoom, getSpecializedClinicRoom,
        getBillingCounter, getNextRefractionRoom, flowConfig, rooms
    } = useData();
    const navigate = useNavigate();
    const location = useLocation();
    const { clinicSlug } = useParams<{ clinicSlug: string }>();

    // View State
    const [viewMode, setViewMode] = useState<'list' | 'tiles'>('list');
    const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    const activeClinic = useMemo(() => {
        if (!clinicSlug) return null;
        const normalizedSlug = clinicSlug.toLowerCase();
        return flowConfig.specializedClinics.find(clinic =>
            clinic.specialty.toLowerCase() === normalizedSlug || clinic.clinic.toLowerCase().replace(/[^a-z0-9]+/g, '-') === normalizedSlug
        ) || null;
    }, [clinicSlug, flowConfig.specializedClinics]);

    const activeClinicRoom = useMemo(() => {
        if (!activeClinic) return null;
        return rooms.find(room =>
            room.roomNumber === activeClinic.roomNumber && normalizeRoomCategory(room.category) === 'Specialized Clinics'
        ) || null;
    }, [activeClinic, rooms]);

    // Patient Flow & Admin Controls
    const [showFlowAdminModal, setShowFlowAdminModal] = useState(false);
    const [selectedFlowStage, setSelectedFlowStage] = useState<string>(() => {
        return (location.state?.stage as string) || (clinicSlug ? 'Specialized Clinic' : 'All');
    });

    useEffect(() => {
        setSelectedFlowStage(clinicSlug ? 'Specialized Clinic' : ((location.state?.stage as string) || 'All'));
    }, [clinicSlug, location.state?.stage]);

    const [showReassignModal, setShowReassignModal] = useState(false);
    const [reassignPatient, setReassignPatient] = useState<Patient | null>(null);
    const [reassignStage, setReassignStage] = useState<PatientFlowStage>('General Consultation');
    const [reassignRoom, setReassignRoom] = useState<string>('9-A');
    const [reassignClinic, setReassignClinic] = useState<string>('Cataract Clinic');
    const [reassignError, setReassignError] = useState('');

    // Action Modal States
    const [showTransferModal, setShowTransferModal] = useState(false);
    const [transferType, setTransferType] = useState<'Doctor' | 'IPD' | 'OT'>('Doctor');
    const [transferTarget, setTransferTarget] = useState('');
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusTarget, setStatusTarget] = useState<string>('');

    // Triage Modal State
    const [showTriageModal, setShowTriageModal] = useState(false);
    const [triageForm, setTriageForm] = useState<Vitals>({
        bp: '', pulse: '', temp: '', weight: '', vaRight: '', vaLeft: '', spo2: '', rbs: ''
    });

    // Data Filters
    const opdPatients = useMemo(() => {
        return patients.filter(p => p.status === 'OPD');
    }, [patients]);

    const doctors = useMemo(() => {
        return MOCK_EMPLOYEES.filter(e => e.role === 'Doctor' || e.role === 'Chief Ophthalmologist');
    }, []);

    const availableBeds = useMemo(() => {
        return beds.filter(b => b.status === 'Available');
    }, [beds]);

    // Flow stages tabs
    const FLOW_STAGES = useMemo(() => [
        { id: 'All', label: 'All Queues', count: opdPatients.length, icon: Layers },
        { id: 'VAT', label: 'VAT (40 / 41)', count: opdPatients.filter(p => p.flowStage === 'VAT' || (p.vatRoom && !p.flowStage)).length, icon: Eye },
        { id: 'General Consultation', label: 'General Doctors', count: opdPatients.filter(p => p.flowStage === 'General Consultation').length, icon: Stethoscope },
        { id: 'Specialized Clinic', label: 'Specialized Clinics', count: opdPatients.filter(p => p.flowStage === 'Specialized Clinic').length, icon: Building2 },
        { id: 'Post-Op Follow-up', label: 'Post-Op Follow-up', count: opdPatients.filter(p => p.flowStage === 'Post-Op Follow-up').length, icon: Clock },
        { id: 'Billing', label: 'Billing Counters', count: opdPatients.filter(p => p.flowStage === 'Billing').length, icon: FileText },
        { id: 'Refraction', label: 'Refraction (36, 37...)', count: opdPatients.filter(p => p.flowStage === 'Refraction').length, icon: Eye },
        { id: 'Investigation', label: 'Diagnostics', count: opdPatients.filter(p => p.flowStage === 'Investigation').length, icon: Activity },
    ], [opdPatients]);

    const filteredPatients = useMemo(() => {
        return opdPatients.filter(p => {
            // Flow stage filter
            let stageMatches = true;
            if (selectedFlowStage === 'All') {
                stageMatches = true;
            } else if (selectedFlowStage === 'VAT') {
                stageMatches = p.flowStage === 'VAT' || (p.vatRoom && (!p.flowStage || p.flowStage === 'VAT'));
            } else {
                stageMatches = p.flowStage === selectedFlowStage;
            }

            if (!stageMatches) return false;

            if (clinicSlug) {
                if (!activeClinic || !activeClinicRoom || p.flowStage !== 'Specialized Clinic') return false;
                const assignedRoom = (p.currentRoom || p.assignedRoom || '').trim().replace(/^room\s+/i, '').trim();
                if (assignedRoom !== activeClinicRoom.roomNumber || p.specializedClinicQueueStatus === 'Completed') return false;
            }

            // Search filter
            if (!searchQuery.trim()) return true;
            const q = searchQuery.toLowerCase().trim();
            const activeRoom = (p.currentRoom || p.vatRoom || p.assignedRoom || '').toLowerCase();
            return (
                p.name.toLowerCase().includes(q) ||
                p.id.toLowerCase().includes(q) ||
                (p.contact && p.contact.includes(q)) ||
                activeRoom.includes(q) ||
                (p.assignedDoctor && p.assignedDoctor.toLowerCase().includes(q)) ||
                (p.diagnosis && p.diagnosis.toLowerCase().includes(q))
            );
        });
    }, [opdPatients, selectedFlowStage, searchQuery, clinicSlug, activeClinic, activeClinicRoom]);

    const handleQuickVatComplete = (p: Patient) => {
        const nextRoom = p.assignedRoom || (p.consultationRoomStatus === 'Awaiting room assignment' ? '' : getGeneralConsultationRoom());
        if (!rooms.some(room => room.roomNumber === nextRoom && room.isActive !== false)) {
            alert(`${p.name} is awaiting a consultation room assignment. Enable a configured consultation room and retry.`);
            return;
        }
        progressPatientFlow(p.id, 'General Consultation', nextRoom);
        alert(`VAT completed for ${p.name}. Patient directed to General Doctor Consultation in Room ${nextRoom}.`);
    };

    const handleOpenReassignModal = (e: React.MouseEvent, p: Patient) => {
        e.stopPropagation();
        setReassignPatient(p);
        setReassignStage(p.flowStage || 'General Consultation');
        setReassignRoom(p.currentRoom || p.assignedRoom || '9-A');
        setReassignClinic(p.referredClinic || 'Cataract Clinic');
        setReassignError('');
        setShowReassignModal(true);
    };

    const handleConfirmReassign = () => {
        if (!reassignPatient || !reassignRoom) return;
        if (reassignStage === 'Specialized Clinic') {
            const result = transferPatientToSpecializedClinic(
                reassignPatient.id, reassignClinic, reassignRoom,
                reassignPatient.currentRoom || reassignPatient.assignedRoom || 'Unassigned'
            );
            if (!result.ok) {
                setReassignError(`${result.error || 'Transfer could not be saved.'} The patient remains in the sending queue; retry when ready.`);
                return;
            }
            alert(result.alreadyTransferred
                ? `${reassignPatient.name} is already waiting in ${reassignClinic}, Room ${reassignRoom}.`
                : `Transfer saved. ${reassignPatient.name} is now waiting in ${reassignClinic}, Room ${reassignRoom}.`);
            setShowReassignModal(false);
            setReassignPatient(null);
            return;
        }
        progressPatientFlow(reassignPatient.id, reassignStage, reassignRoom);
        alert(`Patient ${reassignPatient.name} reassigned to ${reassignStage} in Room ${reassignRoom}.`);
        setShowReassignModal(false);
        setReassignPatient(null);
    };

    // Stats
    const stats = useMemo(() => {
        return {
            total: patients.filter(p => p.lastVisit === new Date().toISOString().split('T')[0]).length || opdPatients.length,
            pending: opdPatients.length,
            completed: patients.filter(p => p.status === 'Discharged' && p.lastVisit === new Date().toISOString().split('T')[0]).length,
            newReg: patients.filter(p => p.id.includes('P10') || p.id.includes('P00')).length || 0
        };
    }, [patients, opdPatients]);

    // --- Handlers ---
    const handleStartConsultation = (patient: Patient) => {
        navigate('/emr', { state: { patient } });
    };

    const handleDelete = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        if (confirm("Remove patient from queue?")) deletePatient(id);
    };

    const openTransferModal = (e: React.MouseEvent, patient: Patient, type: 'Doctor' | 'IPD' | 'OT') => {
        e.stopPropagation();
        setSelectedPatient(patient);
        setTransferType(type);
        setTransferTarget('');
        setShowTransferModal(true);
    };

    const handleTransfer = () => {
        if (!selectedPatient || !transferTarget) return;

        if (transferType === 'Doctor') {
            updatePatient(selectedPatient.id, { assignedDoctor: transferTarget });
            alert(`Patient referred to ${transferTarget}`);
        } else if (transferType === 'IPD') {
            updateBed(transferTarget, {
                status: 'Occupied',
                patientName: selectedPatient.name,
                admissionDate: new Date().toISOString().split('T')[0]
            });
            updatePatient(selectedPatient.id, { status: 'IPD' });
            alert(`Patient admitted to Bed ID: ${transferTarget}`);
        } else if (transferType === 'OT') {
            alert(`Surgery scheduled for ${transferTarget}`);
        }
        setShowTransferModal(false);
        setSelectedPatient(null);
    };

    const openStatusModal = (e: React.MouseEvent, patient: Patient) => {
        e.stopPropagation();
        setSelectedPatient(patient);
        setStatusTarget(patient.status);
        setShowStatusModal(true);
    };

    const handleStatusUpdate = () => {
        if (selectedPatient && statusTarget) {
            updatePatient(selectedPatient.id, { status: statusTarget as any });
            setShowStatusModal(false);
            setSelectedPatient(null);
        }
    };

    const openTriageModal = (e: React.MouseEvent, patient: Patient) => {
        e.stopPropagation();
        setSelectedPatient(patient);
        if (patient.currentVitals) {
            setTriageForm(patient.currentVitals);
        } else {
            setTriageForm({ bp: '', pulse: '', temp: '', weight: '', vaRight: '', vaLeft: '', spo2: '', rbs: '' });
        }
        setShowTriageModal(true);
    };

    const handleTriageSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedPatient) {
            updatePatient(selectedPatient.id, {
                currentVitals: triageForm,
                previousVisionHistory: selectedPatient.previousVisionHistory ? {
                    ...selectedPatient.previousVisionHistory,
                    re: { ...selectedPatient.previousVisionHistory.re, va: triageForm.vaRight || selectedPatient.previousVisionHistory.re.va },
                    le: { ...selectedPatient.previousVisionHistory.le, va: triageForm.vaLeft || selectedPatient.previousVisionHistory.le.va }
                } : {
                    re: { sph: '', cyl: '', axis: '', va: triageForm.vaRight },
                    le: { sph: '', cyl: '', axis: '', va: triageForm.vaLeft },
                    notes: 'Captured at triage'
                }
            });
            alert(`Vitals recorded for ${selectedPatient.name}`);
            setShowTriageModal(false);
            setSelectedPatient(null);
        }
    };

    const handleViewRx = (e: React.MouseEvent, patient: Patient) => {
        e.stopPropagation();
        navigate('/e-prescription');
    };

    return (
        <div className="space-y-4 sm:space-y-5 animate-in fade-in duration-200">
            {/* 1. Header Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4" style={{ backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.78), rgba(255,255,255,0.68)), url('/opd-header-background.png')", backgroundPosition: 'center 42%', backgroundSize: 'cover' }}>
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-700 shadow-2xs">
                        <Stethoscope size={22} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl sm:text-3xl font-black text-black tracking-tight">{clinicSlug ? `${activeClinic?.clinic || 'Specialized Clinic'} — Room ${activeClinicRoom?.roomNumber || activeClinic?.roomNumber || ''}` : 'OPD Queue & Triage'}</h1>
                            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Live Stream
                            </span>
                        </div>
                        <p className="text-sm text-black font-medium mt-0.5">
                            {clinicSlug ? `Specialized clinic patient queue · ${opdPatients.filter(p => p.flowStage === 'Specialized Clinic' && p.specializedClinicQueueStatus !== 'Completed' && (p.currentRoom || p.assignedRoom || '').trim().replace(/^room\s+/i, '').trim() === activeClinicRoom?.roomNumber).length} waiting${activeClinicRoom?.id ? ` · ${activeClinicRoom.id}` : ''}` : 'Manage daily outpatient visits, triage visual acuity, and clinical room allocation.'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
                    {/* Room Master & Flow Rules Button */}
                    <button
                        type="button"
                        onClick={() => setShowFlowAdminModal(true)}
                        className="px-3 sm:px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer active:scale-95"
                        title="Configure patient flow sequence and active room masters"
                    >
                        <Settings size={14} className="text-teal-300" />
                        <span className="whitespace-nowrap">Room Master & Flow Rules</span>
                    </button>

                    {/* View Mode Toggle */}
                    <div className="bg-slate-100 p-1 rounded-xl flex items-center border border-slate-200/70">
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                                viewMode === 'list' ? 'bg-white text-teal-800 shadow-2xs font-bold' : 'text-black hover:text-black'
                            }`}
                            title="List View"
                        >
                            <List size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('tiles')}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                                viewMode === 'tiles' ? 'bg-white text-teal-800 shadow-2xs font-bold' : 'text-black hover:text-black'
                            }`}
                            title="Grid Tiles View"
                        >
                            <Grid size={16} />
                        </button>
                    </div>

                    {/* Register Patient Button */}
                    <button
                        type="button"
                        onClick={() => navigate('/patients/register')}
                        className="px-3.5 sm:px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-sm font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                    >
                        <Plus size={15} strokeWidth={2.5} />
                        <span>Register Patient</span>
                    </button>
                </div>
            </div>

            {/* 2. KPI Summary Cards (Compact 4-Card Grid) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {/* Total Visits */}
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                    <div>
                        <p className="text-xs sm:text-[13px] font-black uppercase tracking-wider text-black">Total Visits Today</p>
                        <h3 className="text-2xl sm:text-3xl font-black text-black tracking-tight mt-0.5">{stats.total}</h3>
                        <span className="text-xs font-semibold text-black">Registered inflow</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200/60 flex items-center justify-center text-black">
                        <Users size={18} />
                    </div>
                </div>

                {/* Waiting / Pending */}
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-amber-200/80 shadow-xs flex items-center justify-between relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-amber-50 rounded-full -mr-6 -mt-6 pointer-events-none opacity-60"></div>
                    <div>
                        <p className="text-xs sm:text-[13px] font-black uppercase tracking-wider text-amber-700">Waiting / Pending</p>
                        <h3 className="text-2xl sm:text-3xl font-black text-amber-600 tracking-tight mt-0.5">{stats.pending}</h3>
                        <span className="text-xs font-bold text-amber-600">Active in queue</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-100/70 border border-amber-200 flex items-center justify-center text-amber-700 z-10">
                        <Clock size={18} />
                    </div>
                </div>

                {/* Completed */}
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-emerald-200/80 shadow-xs flex items-center justify-between">
                    <div>
                        <p className="text-xs sm:text-[13px] font-black uppercase tracking-wider text-emerald-700">Completed</p>
                        <h3 className="text-2xl sm:text-3xl font-black text-emerald-700 tracking-tight mt-0.5">{stats.completed}</h3>
                        <span className="text-xs font-semibold text-emerald-600">Consulted & cleared</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-700">
                        <CheckCircle size={18} />
                    </div>
                </div>

                {/* New Reg */}
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                    <div>
                        <p className="text-xs sm:text-[13px] font-black uppercase tracking-wider text-teal-800">New Reg.</p>
                        <h3 className="text-2xl sm:text-3xl font-black text-teal-700 tracking-tight mt-0.5">{stats.newReg}</h3>
                        <span className="text-xs font-semibold text-teal-600">First-time visitors</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-700">
                        <Plus size={18} />
                    </div>
                </div>
            </div>

            {/* 3. Flow Stage Tabs & Real-Time Filter Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs space-y-2.5">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
                    {/* Stage Tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar no-scrollbar select-none">
                        {FLOW_STAGES.map((stage) => {
                            const isActive = selectedFlowStage === stage.id;
                            const StageIcon = stage.icon;
                            return (
                                <button
                                    key={stage.id}
                                    type="button"
                                    disabled={Boolean(clinicSlug)}
                                    onClick={() => setSelectedFlowStage(stage.id)}
                                    className={`px-3 py-1.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${clinicSlug ? 'cursor-default' : 'cursor-pointer'} disabled:opacity-100 ${
                                        isActive
                                            ? 'bg-teal-700 text-white shadow-2xs'
                                            : 'text-black hover:text-black hover:bg-slate-100/90 border border-transparent'
                                    }`}
                                >
                                    <StageIcon size={13} className={isActive ? 'text-teal-200' : 'text-black'} />
                                    <span>{stage.label}</span>
                                    <span
                                        className={`px-1.5 py-0.2 rounded-full text-xs font-black ${
                                            isActive
                                                ? 'bg-teal-800 text-teal-100'
                                                : stage.count > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-200/60 text-black'
                                        }`}
                                    >
                                        {stage.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Quick Queue Filter */}
                    <div className="relative w-full lg:w-72 flex-shrink-0">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-black" />
                        <input
                            type="text"
                            placeholder="Filter queue by name, ID, room..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-8 pr-7 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-black placeholder-slate-500 focus:outline-none focus:border-teal-500 focus:bg-white transition-all font-medium"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-black hover:text-black p-0.5"
                            >
                                <X size={12} />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* 4. Patient Queue List View */}
            {viewMode === 'list' && (
                <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50/90 text-black font-bold border-b border-slate-200/80 uppercase text-xs tracking-wider select-none">
                                <tr>
                                    <th className="px-4 sm:px-5 py-3 w-16 text-center">Queue No</th>
                                    <th className="px-4 sm:px-5 py-3 min-w-[200px]">Patient Details</th>
                                    <th className="px-4 sm:px-5 py-3 min-w-[170px]">Allocated Room & Stage</th>
                                    <th className="px-4 sm:px-5 py-3 min-w-[170px]">Triage / VA Status</th>
                                    <th className="px-4 sm:px-5 py-3 min-w-[140px]">Assigned Doctor</th>
                                    <th className="px-4 sm:px-5 py-3 w-28 text-center">Status</th>
                                    <th className="px-4 sm:px-5 py-3 min-w-[260px] text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredPatients.map((patient, idx) => {
                                    const currentStage = patient.flowStage || (patient.vatRoom ? 'VAT' : 'General Consultation');
                                    const activeRoom = patient.currentRoom || patient.vatRoom || patient.assignedRoom || '40';
                                    const cleanRoomText = (activeRoom || '').trim().toLowerCase().startsWith('room')
                                        ? activeRoom
                                        : `Room ${activeRoom}`;
                                    const isVatStage = currentStage === 'VAT';

                                    return (
                                        <tr key={patient.id} className="hover:bg-teal-50/20 transition-colors group">
                                            {/* Queue No */}
                                            <td className="px-4 sm:px-5 py-3 text-center">
                                                <div className="w-8 h-8 rounded-lg bg-slate-100/90 border border-slate-200/80 font-mono font-black text-sm text-black flex items-center justify-center mx-auto shadow-2xs group-hover:border-teal-300 group-hover:bg-teal-50 transition-colors">
                                                    #{String(idx + 1).padStart(2, '0')}
                                                </div>
                                            </td>

                                            {/* Patient Details */}
                                            <td className="px-4 sm:px-5 py-3">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-600 to-teal-800 text-white flex items-center justify-center font-black text-sm shadow-2xs flex-shrink-0">
                                                        {patient.name.charAt(0)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-black group-hover:text-teal-900 text-sm sm:text-base truncate">
                                                            {patient.name}
                                                        </div>
                                                        <div className="text-xs text-black font-medium truncate flex items-center gap-1.5 mt-0.5">
                                                            <span className="font-mono text-black font-semibold">{patient.id}</span>
                                                            <span className="text-black">•</span>
                                                            <span>{patient.age}Y / {patient.gender}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Allocated Room & Stage */}
                                            <td className="px-4 sm:px-5 py-3">
                                                <div className="flex flex-col gap-1 items-start">
                                                    <span className="font-mono font-bold text-sm bg-teal-700 text-white px-2 py-0.5 rounded-md shadow-2xs tracking-tight">
                                                        {cleanRoomText}
                                                    </span>
                                                    <span className="text-xs font-black uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-full">
                                                        {patient.referredClinic || currentStage}
                                                    </span>
                                                    {isVatStage && (
                                                        <span className="text-[11px] font-semibold text-slate-700">
                                                            Consultation: {patient.consultationRoomStatus === 'Awaiting room assignment' ? 'Awaiting room assignment' : patient.assignedRoom ? `Room ${patient.assignedRoom}` : 'Pending assignment'}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Triage / VA Status */}
                                            <td className="px-4 sm:px-5 py-3">
                                                {patient.currentVitals ? (
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                                                            <CheckCircle size={12} className="text-emerald-600" />
                                                            <span>Vitals Recorded</span>
                                                        </span>
                                                        <span className="text-xs text-black font-mono font-semibold">
                                                            BP: {patient.currentVitals.bp || '120/80'} | VA: {patient.currentVitals.vaRight || '6/6'}/{patient.currentVitals.vaLeft || '6/6'}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => openTriageModal(e, patient)}
                                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200/80 transition-all cursor-pointer"
                                                        title="Click to capture patient vitals and visual acuity"
                                                    >
                                                        <AlertCircle size={11} className="text-amber-600" />
                                                        <span>Vitals Pending</span>
                                                    </button>
                                                )}
                                            </td>

                                            {/* Assigned Doctor */}
                                            <td className="px-4 sm:px-5 py-3">
                                                <div className="flex items-center gap-1.5">
                                                    <div className="w-2 h-2 rounded-full bg-teal-600 flex-shrink-0"></div>
                                                    <span className="font-semibold text-black truncate">
                                                        {patient.assignedDoctor || 'General Pool'}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Status */}
                                            <td className="px-4 sm:px-5 py-3 text-center">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200/80">
                                                    {clinicSlug ? (patient.specializedClinicQueueStatus || 'Waiting') : 'In Queue'}
                                                </span>
                                            </td>

                                            {/* Actions */}
                                            <td className="px-4 sm:px-5 py-3 text-right">
                                                <div className="flex items-center justify-end gap-1 flex-wrap">
                                                    {/* VAT Done -> Doctor CTA */}
                                                    {isVatStage && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleQuickVatComplete(patient)}
                                                            className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 active:scale-95 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 shadow-2xs cursor-pointer mr-1"
                                                            title="Complete VAT & Route to Doctor Room"
                                                        >
                                                            <Stethoscope size={13} />
                                                            <span>VAT Done &rarr; Doctor</span>
                                                        </button>
                                                    )}

                                                    {/* Reassign Room / Stage */}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleOpenReassignModal(e, patient)}
                                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-100 hover:bg-teal-50 text-black hover:text-teal-700 border border-slate-200/70 flex items-center justify-center transition-all cursor-pointer"
                                                        title="Reassign Room or Flow Stage"
                                                    >
                                                        <Compass size={15} />
                                                    </button>

                                                    {/* Triage / Vitals */}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => openTriageModal(e, patient)}
                                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200/70 flex items-center justify-center transition-all cursor-pointer"
                                                        title="Triage & Visual Acuity"
                                                    >
                                                        <HeartPulse size={15} />
                                                    </button>

                                                    {/* Start Consultation (EMR) */}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStartConsultation(patient)}
                                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200/80 flex items-center justify-center transition-all cursor-pointer"
                                                        title="Start Consultation (EMR)"
                                                    >
                                                        <Stethoscope size={15} />
                                                    </button>

                                                    {/* Update Status */}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => openStatusModal(e, patient)}
                                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-50 hover:bg-slate-100 text-black hover:text-black border border-slate-200/70 flex items-center justify-center transition-all cursor-pointer"
                                                        title="Update Status"
                                                    >
                                                        <RefreshCw size={14} />
                                                    </button>

                                                    {/* Transfer / Refer */}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => openTransferModal(e, patient, 'Doctor')}
                                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-600 border border-purple-200/70 flex items-center justify-center transition-all cursor-pointer"
                                                        title="Refer / Transfer Patient"
                                                    >
                                                        <ArrowRightLeft size={14} />
                                                    </button>

                                                    {/* View Prescription */}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleViewRx(e, patient)}
                                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-200/70 flex items-center justify-center transition-all cursor-pointer"
                                                        title="View Prescription"
                                                    >
                                                        <FileText size={14} />
                                                    </button>

                                                    {/* Edit Info */}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); navigate('/patients/register', { state: { patient } }); }}
                                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-50 hover:bg-slate-100 text-black hover:text-black border border-slate-200/70 flex items-center justify-center transition-all cursor-pointer"
                                                        title="Edit Patient Information"
                                                    >
                                                        <Edit size={14} />
                                                    </button>

                                                    {/* Delete / Remove */}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleDelete(e, patient.id)}
                                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 flex items-center justify-center transition-all cursor-pointer"
                                                        title="Remove from Queue"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}

                                {filteredPatients.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="px-6 py-12 text-center">
                                            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-black mb-3">
                                                <Users size={22} />
                                            </div>
                                            <p className="text-sm font-bold text-black">No patients in this queue stage</p>
                                            <p className="text-xs text-black mt-1 max-w-sm mx-auto">
                                                {searchQuery ? `No results match "${searchQuery}".` : 'Patients routed to this clinical stage will appear here automatically.'}
                                            </p>
                                            {searchQuery ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setSearchQuery('')}
                                                    className="mt-3 text-xs font-bold text-teal-700 hover:underline"
                                                >
                                                    Clear search query
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => navigate('/patients/register')}
                                                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 text-white rounded-lg text-xs font-bold hover:bg-teal-800"
                                                >
                                                    <Plus size={14} /> Register New Patient
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* 5. Patient Queue Grid Tiles View */}
            {viewMode === 'tiles' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredPatients.map((patient, idx) => {
                        const currentStage = patient.flowStage || (patient.vatRoom ? 'VAT' : 'General Consultation');
                        const activeRoom = patient.currentRoom || patient.vatRoom || patient.assignedRoom || '40';
                        const cleanRoomText = (activeRoom || '').trim().toLowerCase().startsWith('room')
                            ? activeRoom
                            : `Room ${activeRoom}`;
                        const isVatStage = currentStage === 'VAT';

                        return (
                            <div
                                key={patient.id}
                                className="bg-white p-4 sm:p-5 rounded-2xl shadow-xs border border-slate-200/90 hover:shadow-md hover:border-teal-300 transition-all group flex flex-col justify-between"
                            >
                                <div>
                                    {/* Card Header */}
                                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                                        <div className="flex items-center gap-2">
                                            <span className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200/80 font-mono font-black text-xs text-teal-800 flex items-center justify-center">
                                                #{String(idx + 1).padStart(2, '0')}
                                            </span>
                                            <span className="font-mono text-xs font-semibold text-black">{patient.id}</span>
                                        </div>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/70">
                                            In Queue
                                        </span>
                                    </div>

                                    {/* Patient Info */}
                                    <div className="flex items-center gap-3 mb-3.5">
                                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 to-teal-800 text-white flex items-center justify-center font-black text-sm shadow-2xs flex-shrink-0">
                                            {patient.name.charAt(0)}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="font-bold text-black text-sm truncate">{patient.name}</h3>
                                            <p className="text-xs text-black font-medium">{patient.age} Yrs • {patient.gender}</p>
                                        </div>
                                    </div>

                                    {/* Details Grid */}
                                    <div className="space-y-2 bg-slate-50/70 p-3 rounded-xl border border-slate-100 mb-4 text-xs">
                                        <div className="flex justify-between items-center">
                                            <span className="text-black font-medium">Allocated Room</span>
                                            <span className="font-mono font-bold text-teal-800 bg-white border border-slate-200 px-2 py-0.5 rounded-md shadow-2xs">
                                                {cleanRoomText}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-black font-medium">Stage</span>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200/70">
                                                {patient.referredClinic || currentStage}
                                            </span>
                                        </div>
                                        {isVatStage && (
                                            <div className="flex justify-between items-center gap-2">
                                                <span className="text-black font-medium">Consultation Room</span>
                                                <span className="font-mono font-bold text-teal-800 text-right">
                                                    {patient.consultationRoomStatus === 'Awaiting room assignment' ? 'Awaiting assignment' : patient.assignedRoom ? `Room ${patient.assignedRoom}` : 'Pending'}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex justify-between items-center">
                                            <span className="text-black font-medium">Doctor</span>
                                            <span className="font-semibold text-black truncate max-w-[150px]">
                                                {patient.assignedDoctor || 'General Pool'}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-black font-medium">Triage Vitals</span>
                                            <span className={`font-bold text-[11px] ${patient.currentVitals ? 'text-emerald-700' : 'text-amber-600'}`}>
                                                {patient.currentVitals ? 'Recorded' : 'Pending'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Card Actions */}
                                <div className="space-y-2 pt-2 border-t border-slate-100">
                                    {isVatStage && (
                                        <button
                                            type="button"
                                            onClick={() => handleQuickVatComplete(patient)}
                                            className="w-full py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5"
                                        >
                                            <Stethoscope size={14} /> VAT Done &rarr; Doctor
                                        </button>
                                    )}
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={(e) => handleOpenReassignModal(e, patient)}
                                            className="p-2 bg-slate-100 hover:bg-slate-200 text-black rounded-xl text-xs font-bold transition-colors"
                                            title="Reassign Room"
                                        >
                                            <Compass size={16} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => openTriageModal(e, patient)}
                                            className="flex-1 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-bold border border-blue-200/70 flex items-center justify-center gap-1.5 transition-colors"
                                        >
                                            <HeartPulse size={15} /> Triage
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleStartConsultation(patient)}
                                            className="flex-1 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 transition-colors"
                                        >
                                            <Stethoscope size={15} /> Consult
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* 6. Triage / Vitals Modal */}
            {showTriageModal && selectedPatient && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-100">
                        <div className="p-5 sm:p-6 bg-teal-800 text-white flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-xl text-teal-200 border border-white/20">
                                    <HeartPulse size={22} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-lg leading-tight">Patient Triage Station</h3>
                                    <p className="text-xs text-teal-200/80 font-medium mt-0.5">{selectedPatient.name} • {selectedPatient.id}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowTriageModal(false)}
                                className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/80 hover:text-white"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleTriageSubmit} className="p-5 sm:p-6 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Physical Vitals */}
                                <div className="space-y-4">
                                    <h4 className="text-xs font-black text-black uppercase tracking-wider border-b border-slate-100 pb-2">
                                        Physical Vitals
                                    </h4>
                                    <div className="grid grid-cols-2 gap-3.5">
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-bold text-black uppercase">BP (mmHg)</label>
                                            <input className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-black outline-none focus:border-teal-500 focus:bg-white transition-all" value={triageForm.bp} onChange={e => setTriageForm({ ...triageForm, bp: e.target.value })} placeholder="120/80" />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-bold text-black uppercase">Pulse (bpm)</label>
                                            <input className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-black outline-none focus:border-teal-500 focus:bg-white transition-all" value={triageForm.pulse} onChange={e => setTriageForm({ ...triageForm, pulse: e.target.value })} placeholder="72" />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-bold text-black uppercase">Temp (°F)</label>
                                            <input className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold text-black outline-none focus:border-teal-500 focus:bg-white transition-all" value={triageForm.temp} onChange={e => setTriageForm({ ...triageForm, temp: e.target.value })} placeholder="98.6" />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-bold text-black uppercase">Weight (kg)</label>
                                            <input className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold text-black outline-none focus:border-teal-500 focus:bg-white transition-all" value={triageForm.weight} onChange={e => setTriageForm({ ...triageForm, weight: e.target.value })} placeholder="70" />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-bold text-black uppercase">SPO2 (%)</label>
                                            <input className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold text-black outline-none focus:border-teal-500 focus:bg-white transition-all" value={triageForm.spo2} onChange={e => setTriageForm({ ...triageForm, spo2: e.target.value })} placeholder="99" />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-bold text-black uppercase">RBS (mg/dL)</label>
                                            <input className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold text-black outline-none focus:border-teal-500 focus:bg-white transition-all" value={triageForm.rbs} onChange={e => setTriageForm({ ...triageForm, rbs: e.target.value })} placeholder="110" />
                                        </div>
                                    </div>
                                </div>

                                {/* Vision Triage */}
                                <div className="space-y-4">
                                    <h4 className="text-xs font-black text-black uppercase tracking-wider border-b border-slate-100 pb-2">
                                        Vision Screen
                                    </h4>
                                    <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-100 space-y-3.5">
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-bold text-black uppercase">VA Right Eye (OD)</label>
                                            <div className="relative">
                                                <Eye className="absolute left-3 top-1/2 -translate-y-1/2 text-black" size={14} />
                                                <input className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-teal-500" value={triageForm.vaRight} onChange={e => setTriageForm({ ...triageForm, vaRight: e.target.value })} placeholder="e.g. 6/6" />
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-bold text-black uppercase">VA Left Eye (OS)</label>
                                            <div className="relative">
                                                <Eye className="absolute left-3 top-1/2 -translate-y-1/2 text-black" size={14} />
                                                <input className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-teal-500" value={triageForm.vaLeft} onChange={e => setTriageForm({ ...triageForm, vaLeft: e.target.value })} placeholder="e.g. 6/9" />
                                            </div>
                                        </div>
                                        <div className="p-3 bg-teal-50/80 rounded-xl border border-teal-100/80 flex items-start gap-2">
                                            <Info size={14} className="text-teal-700 shrink-0 mt-0.5" />
                                            <p className="text-[11px] text-teal-800 font-medium leading-relaxed">
                                                Screening Visual Acuity is required for all eye clinic patients prior to doctor consultation.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex gap-3">
                                <button type="button" onClick={() => setShowTriageModal(false)} className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-black hover:bg-slate-50 transition-colors">
                                    Discard
                                </button>
                                <button type="submit" className="flex-1 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5">
                                    <Save size={15} /> Save Triage Vitals
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* 7. Transfer / Referral Modal */}
            {showTransferModal && selectedPatient && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-100">
                        <div className="flex justify-between items-center mb-4">
                            <div className="flex items-center gap-2">
                                <ArrowRightLeft size={18} className="text-teal-700" />
                                <h3 className="font-bold text-base text-black">Transfer / Refer Patient</h3>
                            </div>
                            <button type="button" onClick={() => setShowTransferModal(false)} className="text-black hover:text-black">
                                <X size={18} />
                            </button>
                        </div>

                        {/* Tabs */}
                        <div className="flex bg-slate-100 p-1 rounded-xl mb-4 border border-slate-200/60">
                            {['Doctor', 'IPD', 'OT'].map(t => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => { setTransferType(t as any); setTransferTarget(''); }}
                                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                                        transferType === t ? 'bg-white shadow-xs text-teal-800' : 'text-black hover:text-black'
                                    }`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>

                        <div className="space-y-4">
                            <p className="text-xs text-black">
                                Transferring <span className="font-bold text-black">{selectedPatient.name}</span> ({selectedPatient.id}) to:
                            </p>

                            {transferType === 'Doctor' && (
                                <select className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold" value={transferTarget} onChange={(e) => setTransferTarget(e.target.value)}>
                                    <option value="">Select Target Doctor</option>
                                    {doctors.map(d => <option key={d.id} value={d.name}>{d.name} ({d.role})</option>)}
                                </select>
                            )}

                            {transferType === 'IPD' && (
                                <select className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold" value={transferTarget} onChange={(e) => setTransferTarget(e.target.value)}>
                                    <option value="">Select Available Bed</option>
                                    {availableBeds.map(b => <option key={b.id} value={b.id}>{b.ward} - Bed #{b.number} ({b.category || 'General'})</option>)}
                                </select>
                            )}

                            {transferType === 'OT' && (
                                <select className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold" value={transferTarget} onChange={(e) => setTransferTarget(e.target.value)}>
                                    <option value="">Select Procedure</option>
                                    <option value="Cataract Phaco">Cataract Phacoemulsification</option>
                                    <option value="Lasik">Refractive Surgery (LASIK)</option>
                                    <option value="Retina">Retina & Vitreous Surgery</option>
                                    <option value="Corneal Grafting">Corneal Grafting</option>
                                </select>
                            )}
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button type="button" onClick={() => setShowTransferModal(false)} className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-black hover:bg-slate-50">
                                Cancel
                            </button>
                            <button type="button" onClick={handleTransfer} disabled={!transferTarget} className="flex-1 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold disabled:opacity-50">
                                Confirm Referral
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 8. Status Modal */}
            {showStatusModal && selectedPatient && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 border border-slate-100">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-bold text-base text-black">Update Queue Status</h3>
                            <button type="button" onClick={() => setShowStatusModal(false)} className="text-black hover:text-black">
                                <X size={18} />
                            </button>
                        </div>
                        <select className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold mb-5" value={statusTarget} onChange={(e) => setStatusTarget(e.target.value)}>
                            <option value="OPD">OPD (Waiting)</option>
                            <option value="In-Consult">In Consultation</option>
                            <option value="IPD">Admit (IPD)</option>
                            <option value="Discharged">Discharged</option>
                        </select>
                        <div className="flex gap-2">
                            <button type="button" onClick={() => setShowStatusModal(false)} className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-black hover:bg-slate-50">
                                Cancel
                            </button>
                            <button type="button" onClick={handleStatusUpdate} className="flex-1 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold">
                                Update
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 9. Manual Room Reassignment Modal */}
            {showReassignModal && reassignPatient && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border border-slate-100">
                        <div className="flex justify-between items-center mb-4">
                            <div className="flex items-center gap-2">
                                <Compass className="text-teal-700" size={18} />
                                <h3 className="font-black text-base text-black">Manual Room Reassignment</h3>
                            </div>
                            <button type="button" onClick={() => setShowReassignModal(false)} className="text-black hover:text-black">
                                <X size={18} />
                            </button>
                        </div>

                        <p className="text-xs text-black mb-4">
                            Reassigning patient <strong className="text-black">{reassignPatient.name}</strong> ({reassignPatient.id})
                        </p>

                        <div className="space-y-4">
                            <div>
                                <label className="text-[11px] font-bold text-black uppercase tracking-wider block mb-1">Target Flow Stage</label>
                                <select
                                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                                    value={reassignStage}
                                    onChange={(e) => {
                                        const newStg = e.target.value as PatientFlowStage;
                                        setReassignStage(newStg);
                                        if (newStg === 'VAT') setReassignRoom(reassignPatient.gender === 'Female' ? '41' : '40');
                                        else if (newStg === 'General Consultation') setReassignRoom('9-A');
                                        else if (newStg === 'Specialized Clinic') setReassignRoom(getSpecializedClinicRoom(reassignClinic));
                                        else if (newStg === 'Post-Op Follow-up') setReassignRoom('14');
                                        else if (newStg === 'Billing') setReassignRoom('08');
                                        else if (newStg === 'Refraction') setReassignRoom('36');
                                        else if (newStg === 'Investigation') setReassignRoom('16');
                                    }}
                                >
                                    <option value="VAT">VAT (Visual Acuity Test)</option>
                                    <option value="General Consultation">General Doctor Consultation</option>
                                    <option value="Specialized Clinic">Specialized Clinic</option>
                                    <option value="Post-Op Follow-up">Post-Op Follow-up</option>
                                    <option value="Billing">Billing Counter</option>
                                    <option value="Refraction">Refraction</option>
                                    <option value="Investigation">Diagnostic / Investigation</option>
                                </select>
                            </div>

                            {reassignStage === 'Specialized Clinic' ? (
                                <div>
                                    <label className="text-[11px] font-bold text-black uppercase tracking-wider block mb-1">Destination clinic</label>
                                    <select
                                        className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                                        value={reassignClinic}
                                        onChange={event => {
                                            const clinic = flowConfig.specializedClinics.find(item => item.clinic === event.target.value);
                                            setReassignClinic(event.target.value);
                                            if (clinic) setReassignRoom(clinic.roomNumber);
                                            setReassignError('');
                                        }}
                                    >
                                        {flowConfig.specializedClinics.map(clinic => {
                                            const configuredRoom = rooms.find(room => room.roomNumber === clinic.roomNumber && normalizeRoomCategory(room.category) === 'Specialized Clinics');
                                            return <option key={clinic.specialty} value={clinic.clinic} disabled={!configuredRoom || configuredRoom.isActive === false}>{clinic.clinic} — Room {clinic.roomNumber}</option>;
                                        })}
                                    </select>
                                </div>
                            ) : <div>
                                <label className="text-[11px] font-bold text-black uppercase tracking-wider block mb-1">Select Room Number</label>
                                <select
                                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 font-mono"
                                    value={reassignRoom}
                                    onChange={(e) => setReassignRoom(e.target.value)}
                                >
                                    {rooms.filter(r => r.isActive !== false).map((r) => (
                                        <option key={r.id} value={r.roomNumber}>
                                            Room {r.roomNumber} - {r.name} ({r.category})
                                        </option>
                                    ))}
                                </select>
                            </div>}
                            {reassignStage === 'Specialized Clinic' && <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-black">
                                <p><b>Patient:</b> {reassignPatient.name} · <b>ID:</b> {reassignPatient.id}</p>
                                <p><b>OPD Visit:</b> {reassignPatient.opdVisitId || (reassignPatient.tokenNumber ? `OPD-${reassignPatient.tokenNumber}` : `OPD-${reassignPatient.id}`)}</p>
                                <p><b>From:</b> Room {reassignPatient.currentRoom || reassignPatient.assignedRoom || 'Unassigned'} · <b>To:</b> {reassignClinic} — Room {reassignRoom}</p>
                            </div>}
                            {reassignError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">{reassignError}</div>}
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button
                                type="button"
                                onClick={() => setShowReassignModal(false)}
                                className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-black hover:bg-slate-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmReassign}
                                className="flex-1 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Check size={14} /> Confirm Reassignment
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 10. Admin Patient Flow & Room Configuration Modal */}
            <PatientFlowAdminModal
                isOpen={showFlowAdminModal}
                onClose={() => setShowFlowAdminModal(false)}
            />
        </div>
    );
};

export default OPD;
