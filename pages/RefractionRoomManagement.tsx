import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, CheckCircle2, Clock3, Eye, Glasses, Phone, Printer, Search, Stethoscope, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { normalizeRoomCategory, useData } from '../contexts/DataContext';
import { ORG_DETAILS } from '../constants';
import { PrintSettingsModal } from '../components/PrintSettingsModal';
import { GlassPrescription, Patient, PatientFlowStage, PreviousVisionHistory, VisitLog, Vitals } from '../types';

const tokenFor = (patient: Patient) => patient.tokenNumber || `OPD-${patient.id.replace(/\D/g, '').padStart(3, '0')}`;
const queueStart = (patient: Patient) => patient.refractionQueueEnteredAt || patient.registrationTime || patient.createdAt || `${patient.lastVisit}T00:00:00`;
const waitingTime = (startedAt: string, now: number) => {
  const since = new Date(startedAt).getTime();
  if (!Number.isFinite(since)) return '—';
  const minutes = Math.max(0, Math.floor((now - since) / 60000));
  if (minutes < 1) return '<1 min';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
};

const emptyGlassPrescription = (): GlassPrescription => ({
  ar: { re: { sph: '', cyl: '', axis: '' }, le: { sph: '', cyl: '', axis: '' } },
  acc: {
    re: { dv: { sph: '', cyl: '', axis: '', va: '' }, add: { sph: '', va: '' } },
    le: { dv: { sph: '', cyl: '', axis: '', va: '' }, add: { sph: '', va: '' } }
  },
  pd: { dist: '', near: '' }, lensTypes: [], instructions: '', refractionist: ''
});

const restoreGlassPrescription = (saved?: GlassPrescription, history?: PreviousVisionHistory): GlassPrescription => {
  const base = emptyGlassPrescription();
  return {
    ...base,
    ...saved,
    ar: { re: { ...base.ar!.re, ...saved?.ar?.re }, le: { ...base.ar!.le, ...saved?.ar?.le } },
    acc: {
      re: {
        dv: { ...base.acc.re.dv, ...saved?.acc?.re?.dv, ...(history?.re ? { sph: saved?.acc?.re?.dv.sph || history.re.sph, cyl: saved?.acc?.re?.dv.cyl || history.re.cyl, axis: saved?.acc?.re?.dv.axis || history.re.axis, va: saved?.acc?.re?.dv.va || history.re.va } : {}) },
        add: { ...base.acc.re.add, ...saved?.acc?.re?.add }
      },
      le: {
        dv: { ...base.acc.le.dv, ...saved?.acc?.le?.dv, ...(history?.le ? { sph: saved?.acc?.le?.dv.sph || history.le.sph, cyl: saved?.acc?.le?.dv.cyl || history.le.cyl, axis: saved?.acc?.le?.dv.axis || history.le.axis, va: saved?.acc?.le?.dv.va || history.le.va } : {}) },
        add: { ...base.acc.le.add, ...saved?.acc?.le?.add }
      }
    },
    pd: { ...base.pd, ...saved?.pd }, lensTypes: saved?.lensTypes || [],
    instructions: saved?.instructions || '', refractionist: saved?.refractionist || ''
  };
};

type SlipData = { patient: Patient; values: GlassPrescription; sourceRoom: string; destinationRoom: string; destinationName: string; processedBy: string; at: string; visitId: string };

const RefractionRoomManagement: React.FC = () => {
  const { patients, rooms, flowConfig, hasPermission, updateFlowConfig, progressPatientFlow, updatePatient } = useData();
  const { currentUser } = useAuth();
  const [now, setNow] = useState(Date.now());
  const [activeRoom, setActiveRoom] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Patient | null>(null);
  const [values, setValues] = useState<GlassPrescription>(emptyGlassPrescription);
  const [showDestination, setShowDestination] = useState(false);
  const [destinationSearch, setDestinationSearch] = useState('');
  const [destination, setDestination] = useState<(typeof rooms)[number] | null>(null);
  const [notice, setNotice] = useState('');
  const [lastSlip, setLastSlip] = useState<SlipData | null>(null);
  const [showPrint, setShowPrint] = useState(false);
  const canEdit = hasPermission('Refraction Room Management', 'edit');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const refractionRooms = useMemo(() => {
    const configured = new Set(flowConfig.refractionRooms);
    return rooms.filter(room => configured.has(room.roomNumber) || normalizeRoomCategory(room.category) === 'Refraction Rooms')
      .sort((a, b) => {
        const aIndex = flowConfig.refractionRooms.indexOf(a.roomNumber);
        const bIndex = flowConfig.refractionRooms.indexOf(b.roomNumber);
        return (aIndex < 0 ? 999 : aIndex) - (bIndex < 0 ? 999 : bIndex) || a.roomNumber.localeCompare(b.roomNumber);
      });
  }, [rooms, flowConfig.refractionRooms]);
  const enabledRooms = refractionRooms.filter(room => room.isActive !== false);
  const roundRobinRooms = rooms.filter(room => (flowConfig.refractionRooms.includes(room.roomNumber) || normalizeRoomCategory(room.category) === 'Refraction Rooms') && room.isActive !== false);
  const selectedRoom = refractionRooms.find(room => room.roomNumber === activeRoom) || enabledRooms[0];
  useEffect(() => {
    const roomNumbers = new Set(refractionRooms.map(room => room.roomNumber));
    let nextRoomIndex = flowConfig.lastRefractionRoomIndex;
    let allocationChanged = false;
    patients.forEach(patient => {
      if (patient.status !== 'OPD' || patient.refractionQueueStatus === 'Completed') return;
      const isRefractionStage = patient.flowStage === 'Refraction';
      const isLegacyQueueRecord = (!patient.flowStage || patient.flowStage === 'Registration')
        && Boolean(patient.refractionRoom || roomNumbers.has(patient.currentRoom || '') || roomNumbers.has(patient.assignedRoom || ''));
      if (!isRefractionStage && !isLegacyQueueRecord) return;

      const assignedRoom = [patient.refractionRoom, patient.currentRoom, patient.assignedRoom]
        .find(roomNumber => roomNumber && roomNumbers.has(roomNumber));
      const enabledAssignedRoom = assignedRoom && enabledRooms.some(room => room.roomNumber === assignedRoom)
        ? assignedRoom
        : undefined;
      let targetRoom = enabledAssignedRoom || assignedRoom;
      if (!enabledAssignedRoom && roundRobinRooms.length > 0) {
        nextRoomIndex = (nextRoomIndex + 1) % roundRobinRooms.length;
        allocationChanged = true;
        targetRoom = roundRobinRooms[nextRoomIndex].roomNumber;
      }
      if (!targetRoom) return;

      const registrationTime = patient.registrationTime || patient.createdAt || new Date().toISOString();
      const enteredAt = patient.refractionQueueEnteredAt || registrationTime;
      const tokenNumber = patient.tokenNumber || tokenFor(patient);
      const queueStatus = patient.refractionQueueStatus || 'Waiting';
      if (patient.flowStage !== 'Refraction' || patient.refractionRoom !== targetRoom || patient.currentRoom !== targetRoom
        || patient.refractionQueueEnteredAt !== enteredAt || patient.tokenNumber !== tokenNumber
        || patient.refractionQueueStatus !== queueStatus) {
        updatePatient(patient.id, {
          flowStage: 'Refraction', refractionRoom: targetRoom, currentRoom: targetRoom,
          refractionQueueEnteredAt: enteredAt, tokenNumber, refractionQueueStatus: queueStatus
        });
      }
    });
    if (allocationChanged) updateFlowConfig({ lastRefractionRoomIndex: nextRoomIndex });
  }, [patients, rooms, refractionRooms, enabledRooms, roundRobinRooms, flowConfig.refractionRooms, flowConfig.lastRefractionRoomIndex, updateFlowConfig, updatePatient]);
  const queue = useMemo(() => patients.filter(patient => patient.status === 'OPD' && patient.flowStage === 'Refraction' && patient.refractionQueueStatus !== 'Completed'), [patients]);
  const roomQueue = (roomNumber: string) => queue.filter(patient => (patient.refractionRoom || patient.currentRoom || patient.assignedRoom) === roomNumber);
  const visibleQueue = (selectedRoom ? roomQueue(selectedRoom.roomNumber) : []).filter(patient => `${tokenFor(patient)} ${patient.id} ${patient.name} ${patient.assignedDoctor || ''}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => new Date(queueStart(a)).getTime() - new Date(queueStart(b)).getTime());
  const destinations = rooms.filter(room => room.isActive !== false && (room.type === 'OPD' || room.type === 'Diagnosis') && normalizeRoomCategory(room.category) !== 'Refraction Rooms');
  const filteredDestinations = destinations.filter(room => `${room.category || 'General Consultation Rooms'} ${room.roomNumber} ${room.name}`.toLowerCase().includes(destinationSearch.toLowerCase()));
  const groupedDestinations = filteredDestinations.reduce<Record<string, typeof destinations>>((groups, room) => {
    const category = normalizeRoomCategory(room.category);
    (groups[category] ||= []).push(room);
    return groups;
  }, {});

  const noteStatus = (patient: Patient) => patient.refractionQueueStatus || 'Waiting';
  const callPatient = (patient: Patient) => {
    if (!canEdit) return;
    const calledAt = new Date().toISOString();
    const targetRoom = patient.refractionRoom || patient.currentRoom || patient.assignedRoom;
    progressPatientFlow(patient.id, 'Refraction', targetRoom, { refractionQueueStatus: 'Called', refractionCalledAt: calledAt, refractionCalledBy: currentUser || 'Refraction Technician' });
    setNotice(`${patient.name} called to Room ${targetRoom || '—'}.`);
  };
  const startRefraction = (patient: Patient) => {
    if (!canEdit) return;
    const startedAt = new Date().toISOString();
    setValues(restoreGlassPrescription(patient.glassPrescription, patient.previousVisionHistory));
    setSelected(patient);
    progressPatientFlow(patient.id, 'Refraction', patient.refractionRoom || patient.currentRoom || patient.assignedRoom, {
      refractionQueueStatus: 'In Progress', refractionStartedAt: startedAt, refractionStartedBy: currentUser || 'Refraction Technician'
    });
  };
  const changeAR = (eye: 're' | 'le', field: 'sph' | 'cyl' | 'axis', value: string) => setValues(previous => {
    const ar = previous.ar || emptyGlassPrescription().ar!;
    return { ...previous, ar: { ...ar, [eye]: { ...ar[eye], [field]: value } } };
  });
  const changeDV = (eye: 're' | 'le', field: 'sph' | 'cyl' | 'axis' | 'va', value: string) => setValues(previous => ({
    ...previous, acc: { ...previous.acc, [eye]: { ...previous.acc[eye], dv: { ...previous.acc[eye].dv, [field]: value } } }
  }));
  const changeADD = (eye: 're' | 'le', field: 'sph' | 'va', value: string) => setValues(previous => ({
    ...previous, acc: { ...previous.acc, [eye]: { ...previous.acc[eye], add: { ...previous.acc[eye].add, [field]: value } } }
  }));
  const openDestinationPicker = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !canEdit || !values.acc.re.dv.va.trim() || !values.acc.le.dv.va.trim()) return;
    setDestination(null);
    setDestinationSearch('');
    setShowDestination(true);
  };
  const stageForDestination = (category?: string): PatientFlowStage => {
    const normalized = normalizeRoomCategory(category);
    if (normalized === 'Specialized Clinics') return 'Specialized Clinic';
    if (normalized === 'Post-Operative Follow-up') return 'Post-Op Follow-up';
    if (normalized === 'Billing Counters') return 'Billing';
    if (normalized === 'Refraction Rooms') return 'Refraction';
    if (normalized === 'Investigation Rooms') return 'Investigation';
    return 'General Consultation';
  };
  const completeTransfer = (printAfter: boolean) => {
    if (!selected || !destination || !canEdit) return;
    const recordedAt = new Date().toISOString();
    const visitId = `VIS-${selected.id}-${recordedAt.replace(/\D/g, '').slice(0, 14)}`;
    const currentRefractionRoom = selected.refractionRoom || selected.currentRoom || selected.assignedRoom || selectedRoom?.roomNumber || '';
    const previous = selected.previousVisionHistory || { re: { sph: '', cyl: '', axis: '', va: '' }, le: { sph: '', cyl: '', axis: '', va: '' }, notes: '' };
    const previousVisionHistory: PreviousVisionHistory = {
      ...previous,
      re: { ...previous.re, sph: values.acc.re.dv.sph.trim(), cyl: values.acc.re.dv.cyl.trim(), axis: values.acc.re.dv.axis.trim(), va: values.acc.re.dv.va.trim() },
      le: { ...previous.le, sph: values.acc.le.dv.sph.trim(), cyl: values.acc.le.dv.cyl.trim(), axis: values.acc.le.dv.axis.trim(), va: values.acc.le.dv.va.trim() },
      notes: previous.notes ? `${previous.notes}; Refraction ${recordedAt}` : `Refraction ${recordedAt}`
    };
    const existingVitals = selected.currentVitals;
    const currentVitals: Vitals = {
      bp: existingVitals?.bp || '', pulse: existingVitals?.pulse || '', temp: existingVitals?.temp || '', weight: existingVitals?.weight || '',
      spo2: existingVitals?.spo2 || '', rbs: existingVitals?.rbs || '',
      vaRight: values.acc.re.dv.va.trim(), vaLeft: values.acc.le.dv.va.trim()
    };
    const log: VisitLog = {
      id: visitId, date: recordedAt.split('T')[0], doctorName: currentUser || 'Refraction Technician',
      diagnosis: selected.diagnosis || 'Refraction assessment',
      treatment: `Refraction: OD AR ${values.ar?.re.sph}/${values.ar?.re.cyl} × ${values.ar?.re.axis}; DV ${values.acc.re.dv.sph}/${values.acc.re.dv.cyl} × ${values.acc.re.dv.axis}, VA ${values.acc.re.dv.va}, ADD ${values.acc.re.add.sph} (${values.acc.re.add.va}); OS AR ${values.ar?.le.sph}/${values.ar?.le.cyl} × ${values.ar?.le.axis}; DV ${values.acc.le.dv.sph}/${values.acc.le.dv.cyl} × ${values.acc.le.dv.axis}, VA ${values.acc.le.dv.va}, ADD ${values.acc.le.add.sph} (${values.acc.le.add.va})`,
      notes: `Visit ${visitId}. AR OD ${values.ar?.re.sph}/${values.ar?.re.cyl} x ${values.ar?.re.axis}; OS ${values.ar?.le.sph}/${values.ar?.le.cyl} x ${values.ar?.le.axis}. DV OD ${values.acc.re.dv.sph}/${values.acc.re.dv.cyl} x ${values.acc.re.dv.axis}, VA ${values.acc.re.dv.va}; OS ${values.acc.le.dv.sph}/${values.acc.le.dv.cyl} x ${values.acc.le.dv.axis}, VA ${values.acc.le.dv.va}. ADD OD ${values.acc.re.add.sph} V/A ${values.acc.re.add.va}; OS ${values.acc.le.add.sph} V/A ${values.acc.le.add.va}. PD distance ${values.pd?.dist || ''}, near ${values.pd?.near || ''}. Lens types: ${(values.lensTypes || []).join(', ') || 'None selected'}. Instructions: ${values.instructions || 'None'}. Refractionist: ${values.refractionist || currentUser || '—'}. Completed in Refraction Room ${currentRefractionRoom}; transferred to ${destination.name} (Room ${destination.roomNumber}).`
    };
    progressPatientFlow(selected.id, stageForDestination(destination.category), destination.roomNumber, {
      refractionQueueStatus: 'Completed', glassPrescription: values, previousVisionHistory, currentVitals,
      visitHistory: [log, ...(selected.visitHistory || [])]
    });
    const slip: SlipData = { patient: selected, values, sourceRoom: currentRefractionRoom, destinationRoom: destination.roomNumber, destinationName: destination.name, processedBy: currentUser || 'Refraction Technician', at: recordedAt, visitId };
    setLastSlip(slip);
    setNotice(`${selected.name} transferred to Room ${destination.roomNumber}. Refraction results were saved to the medical record.`);
    setSelected(null);
    setShowDestination(false);
    if (printAfter) setShowPrint(true);
  };

  const slipContent = lastSlip && <article className="mx-auto w-full max-w-[340px] bg-white p-4 font-sans text-slate-900 print:max-w-none print:p-2">
    <header className="mb-3 border-b border-dashed border-slate-400 pb-3 text-center"><img src={ORG_DETAILS.logo} alt="Hospital logo" className="mx-auto mb-2 h-12 w-12 rounded-full object-cover" /><h2 className="text-base font-black">{ORG_DETAILS.name}</h2><p className="text-[10px]">{ORG_DETAILS.address}</p><p className="text-[10px]">{ORG_DETAILS.contact}</p></header>
    <h3 className="mb-2 text-center text-sm font-black uppercase tracking-wide">Refraction Transfer Slip</h3>
    <div className="space-y-1 text-xs"><p><b>Patient:</b> {lastSlip.patient.name}</p><p><b>Patient ID (UHID):</b> {lastSlip.patient.id}</p><p><b>Age / Gender:</b> {lastSlip.patient.age} / {lastSlip.patient.gender}</p><p><b>Visit ID:</b> {lastSlip.visitId}</p><p><b>Token:</b> {tokenFor(lastSlip.patient)}</p><p><b>Date &amp; Time:</b> {new Date(lastSlip.at).toLocaleString()}</p><p><b>AR OD:</b> {lastSlip.values.ar?.re.sph} / {lastSlip.values.ar?.re.cyl} / {lastSlip.values.ar?.re.axis}</p><p><b>AR OS:</b> {lastSlip.values.ar?.le.sph} / {lastSlip.values.ar?.le.cyl} / {lastSlip.values.ar?.le.axis}</p><p><b>Distance OD:</b> {lastSlip.values.acc.re.dv.sph} / {lastSlip.values.acc.re.dv.cyl} / {lastSlip.values.acc.re.dv.axis} · VA {lastSlip.values.acc.re.dv.va}</p><p><b>Distance OS:</b> {lastSlip.values.acc.le.dv.sph} / {lastSlip.values.acc.le.dv.cyl} / {lastSlip.values.acc.le.dv.axis} · VA {lastSlip.values.acc.le.dv.va}</p><p><b>Near ADD OD / OS:</b> {lastSlip.values.acc.re.add.sph} ({lastSlip.values.acc.re.add.va}) / {lastSlip.values.acc.le.add.sph} ({lastSlip.values.acc.le.add.va})</p><p><b>From Room:</b> {lastSlip.sourceRoom}</p></div>
    <section className="my-3 border-y-2 border-slate-900 py-3 text-center"><p className="text-[10px] font-bold uppercase tracking-widest">Proceed to Room</p><p className="text-4xl font-black leading-tight">{lastSlip.destinationRoom}</p><p className="text-sm font-bold">{lastSlip.destinationName}</p></section>
    <p className="text-xs"><b>Assigned Doctor:</b> {lastSlip.patient.assignedDoctor || 'To be assigned'}</p><p className="mt-1 text-xs"><b>Processed By:</b> {lastSlip.processedBy}</p>
    <footer className="mt-3 border-t border-dashed border-slate-400 pt-2 text-center text-[10px]">Please proceed to your assigned room.</footer>
  </article>;

  return <main className="space-y-5 p-5">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div><div className="flex items-center gap-2 text-teal-700"><Glasses size={20} /><span className="text-xs font-bold uppercase tracking-widest">Patient Flow / Refraction</span></div><h1 className="mt-1 text-2xl font-black text-slate-900">Refraction Room Management</h1><p className="mt-1 text-sm text-slate-500">Refraction queues assigned after billing using round-robin allocation</p></div>
      <div className="rounded-xl bg-teal-50 px-4 py-3 text-right"><div className="text-xs font-bold uppercase text-teal-700">{enabledRooms.length} active room{enabledRooms.length === 1 ? '' : 's'}</div><div className="mt-1 text-sm text-slate-600">{queue.length} patients in refraction queues</div></div>
    </header>
    {notice && <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-teal-100 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800"><span>{notice}</span>{lastSlip && <button onClick={() => setShowPrint(true)} className="inline-flex items-center gap-1 font-bold underline"><Printer size={14} /> Reprint Slip</button>}<button onClick={() => setNotice('')} className="ml-auto underline">Dismiss</button></div>}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">{refractionRooms.map(room => {
        const active = room.roomNumber === (selectedRoom?.roomNumber || activeRoom);
        const count = roomQueue(room.roomNumber).length;
        return <button key={room.id} onClick={() => setActiveRoom(room.roomNumber)} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${active ? 'bg-teal-700 text-white' : 'border border-slate-200 text-slate-600'} ${room.isActive === false ? 'opacity-50' : ''}`}><Glasses size={15} /> Room {room.roomNumber}<span className="rounded-full bg-white/20 px-2">{count}</span>{room.isActive === false && <span className="text-[10px]">Disabled</span>}</button>;
      })}{refractionRooms.length === 0 && <p className="p-3 text-sm text-amber-700">No refraction rooms are configured in Room Master.</p>}
        <label className="relative ml-auto"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, ID or token" className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500" /></label>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1080px] text-left"><thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr>{['Token', 'Patient ID', 'Patient Name', 'Age / Gender', 'Waiting Time', 'Assigned Room', 'Queue Status', 'Actions'].map(title => <th key={title} className="px-4 py-3 font-bold">{title}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{visibleQueue.map(patient => <tr key={patient.id} className="text-sm"><td className="px-4 py-3 font-bold text-teal-700">{tokenFor(patient)}</td><td className="px-4 py-3 text-slate-600">{patient.id}</td><td className="px-4 py-3 font-bold text-slate-800">{patient.name}</td><td className="px-4 py-3 text-slate-600">{patient.age} · {patient.gender}</td><td className="px-4 py-3 text-slate-600"><span className="inline-flex items-center gap-1"><Clock3 size={13} />{waitingTime(queueStart(patient), now)}</span></td><td className="px-4 py-3 font-semibold text-slate-700">Room {patient.refractionRoom || patient.currentRoom || patient.assignedRoom || '—'}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${noteStatus(patient) === 'In Progress' ? 'bg-blue-100 text-blue-800' : noteStatus(patient) === 'Called' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>{noteStatus(patient)}</span></td><td className="px-4 py-3"><div className="flex gap-2">{noteStatus(patient) === 'Waiting' && <button disabled={!canEdit} onClick={() => callPatient(patient)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"><Phone size={13} /> Call</button>}<button disabled={!canEdit || selectedRoom?.isActive === false} onClick={() => startRefraction(patient)} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"><Eye size={13} /> {noteStatus(patient) === 'In Progress' ? 'Continue' : 'Start Refraction'}</button></div></td></tr>)}{visibleQueue.length === 0 && <tr><td colSpan={8} className="p-12 text-center"><Users size={26} className="mx-auto text-slate-300" /><p className="mt-2 text-sm font-bold text-slate-700">No patients in Room {selectedRoom?.roomNumber || '—'} queue</p><p className="mt-1 text-xs text-slate-500">Patients are allocated after refraction billing is completed.</p></td></tr>}</tbody></table></div>
    </section>
    <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900"><Stethoscope size={18} /><p><strong>Patient flow:</strong> Billing allocates the next enabled refraction room through the existing round-robin rule. Saved refraction values appear in the Medical Records &amp; Clinical Hub.</p><ArrowRight size={17} className="ml-auto" /></div>
    {selected && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-sm"><form onSubmit={openDestinationPicker} className="flex h-[90dvh] max-h-[90dvh] w-full max-w-[1120px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="refraction-title">
      <header className="flex flex-none flex-col gap-2 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-5"><div className="flex items-center gap-3"><span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-teal-800">Room {selected.refractionRoom || selected.currentRoom || selected.assignedRoom}</span><h2 id="refraction-title" className="min-w-0 flex-1 text-lg font-black leading-tight text-slate-900">Glasses Prescription (Advanced Refraction)</h2><button type="button" onClick={() => setSelected(null)} aria-label="Close" className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-lg font-semibold text-slate-500 hover:bg-slate-100">×</button></div><div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-2 text-sm text-slate-700"><span><strong className="text-slate-900">Patient:</strong> {selected.name}</span><span><strong className="text-slate-900">Patient ID:</strong> {selected.id}</span><span><strong className="text-slate-900">OPD ID:</strong> {tokenFor(selected)}</span></div></header>      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto bg-slate-50 p-2 text-slate-900 sm:px-3">
        <section className="contents">
          <header className="hidden"><h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-slate-800"><Glasses size={16} className="text-teal-700" /> Refraction Details</h3><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Clinical Prescription Record</span></header>
          <div className="space-y-1 p-1">
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <h4 className="border-b border-teal-100 bg-teal-50 px-3 py-1.5 text-sm font-black text-teal-900">Auto Refraction (AR Record)</h4>
              <div className="overflow-x-auto"><table className="w-full table-fixed text-sm"><thead className="bg-slate-50 text-xs font-bold text-slate-700"><tr><th className="w-28 px-2 py-1 text-left sm:w-36 sm:px-3">Eye</th><th className="px-1 py-1 text-left sm:px-2">SPH (D)</th><th className="px-1 py-1 text-left sm:px-2">CYL (D)</th><th className="px-1 py-1 text-left sm:px-2">Axis (°)</th></tr></thead><tbody className="divide-y divide-slate-100">{(['re', 'le'] as const).map(eye => <tr key={eye}><th scope="row" className={`px-2 py-1 text-left sm:px-3 sm:py-1.5 text-sm font-bold ${eye === 're' ? 'text-teal-800' : 'text-blue-700'}`}>{eye === 're' ? 'Right Eye (OD)' : 'Left Eye (OS)'}</th>{(['sph', 'cyl', 'axis'] as const).map(field => <td key={field} className="px-1 py-1 sm:px-2"><input aria-label={`${eye.toUpperCase()} AR ${field}`} value={values.ar?.[eye]?.[field] || ''} onChange={event => changeAR(eye, field, event.target.value)} className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></td>)}</tr>)}</tbody></table></div>
            </section>
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <h4 className="border-b border-teal-100 bg-teal-50 px-3 py-1.5 text-sm font-black text-teal-900">Subjective Refraction — Distance Vision</h4>
              <div className="overflow-x-auto"><table className="w-full table-fixed text-sm"><thead className="bg-slate-50 text-xs font-bold text-slate-700"><tr><th className="w-28 px-2 py-1 text-left sm:w-36 sm:px-3">Eye</th><th className="px-1 py-1 text-left sm:px-2">SPH (D)</th><th className="px-1 py-1 text-left sm:px-2">CYL (D)</th><th className="px-1 py-1 text-left sm:px-2">Axis (°)</th><th className="px-1 py-1 text-left sm:px-2">VA</th></tr></thead><tbody className="divide-y divide-slate-100">{(['re', 'le'] as const).map(eye => <tr key={eye}><th scope="row" className={`px-2 py-1 text-left sm:px-3 sm:py-1.5 text-sm font-bold ${eye === 're' ? 'text-teal-800' : 'text-blue-700'}`}>{eye === 're' ? 'Right Eye (OD)' : 'Left Eye (OS)'}</th>{(['sph', 'cyl', 'axis', 'va'] as const).map(field => <td key={field} className="px-1 py-1 sm:px-2"><input aria-label={`${eye.toUpperCase()} distance ${field}`} value={values.acc[eye].dv[field] || ''} onChange={event => changeDV(eye, field, event.target.value)} className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></td>)}</tr>)}</tbody></table></div>
            </section>
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <h4 className="border-b border-teal-100 bg-teal-50 px-3 py-1.5 text-sm font-black text-teal-900">Near Vision</h4>
              <div className="overflow-x-auto"><table className="w-full table-fixed text-sm"><thead className="bg-slate-50 text-xs font-bold text-slate-700"><tr><th className="w-28 px-2 py-1 text-left sm:w-36 sm:px-3">Eye</th><th className="px-1 py-1 text-left sm:px-2">ADD (D)</th><th className="px-1 py-1 text-left sm:px-2">Near VA</th></tr></thead><tbody className="divide-y divide-slate-100">{(['re', 'le'] as const).map(eye => <tr key={eye}><th scope="row" className={`px-2 py-1 text-left sm:px-3 sm:py-1.5 text-sm font-bold ${eye === 're' ? 'text-teal-800' : 'text-blue-700'}`}>{eye === 're' ? 'Right Eye (OD)' : 'Left Eye (OS)'}</th><td className="px-1 py-1 sm:px-2"><input aria-label={`${eye.toUpperCase()} near sphere`} value={values.acc[eye].add.sph} onChange={event => changeADD(eye, 'sph', event.target.value)} className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100" /></td><td className="px-1 py-1 sm:px-2"><input aria-label={`${eye.toUpperCase()} near visual acuity`} value={values.acc[eye].add.va} onChange={event => changeADD(eye, 'va', event.target.value)} className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100" /></td></tr>)}</tbody></table></div>
            </section>
            <div className="grid gap-2 sm:grid-cols-2">
              <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"><h4 className="mb-2 border-b border-slate-100 pb-2 text-xs font-black uppercase tracking-wide text-teal-800">04. Pupillary Distance</h4><div className="grid grid-cols-2 gap-2">{(['dist', 'near'] as const).map(field => <label key={field} className="space-y-1"><span className="text-[11px] font-medium text-slate-600">{field === 'dist' ? 'Distance PD (mm)' : 'Near PD (mm)'}</span><input aria-label={`${field} pupillary distance`} value={values.pd?.[field] || ''} onChange={event => setValues(previous => ({ ...previous, pd: { ...previous.pd, [field]: event.target.value } }))} className="h-9 w-full rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>)}</div></section>
              <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"><h4 className="mb-2 border-b border-slate-100 pb-2 text-xs font-black uppercase tracking-wide text-teal-800">05. Lens Characteristics &amp; Features</h4><p className="mb-1.5 text-[11px] font-medium text-slate-600">Select applicable lens types</p><div className="flex flex-wrap gap-1.5">{['GLASS', 'CR-39', 'POLYCARBONATE', 'SP2', 'PHOTOCHROMATIC', 'PROGRESSIVE', 'KRYPTOK BIFOCAL', 'ARC', 'O-BIFOCAL', 'HARD MULTI COAT(HMC)', 'HI-INDEX', 'SINGLE VISION DIST', 'SINGLE VISION NEAR'].map(lens => <button key={lens} type="button" onClick={() => setValues(previous => ({ ...previous, lensTypes: (previous.lensTypes || []).includes(lens) ? previous.lensTypes!.filter(item => item !== lens) : [...(previous.lensTypes || []), lens] }))} className={`rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide transition ${values.lensTypes?.includes(lens) ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-teal-300'}`}>{lens}</button>)}</div></section>
            </div>
            <section className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-3"><label className="space-y-1 sm:col-span-2"><span className="text-[10px] font-bold uppercase tracking-wide text-slate-600">Special Instructions</span><textarea rows={2} value={values.instructions || ''} onChange={event => setValues(previous => ({ ...previous, instructions: event.target.value }))} placeholder="Lens dispensing notes, frame preference, or clinical precautions..." className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" /></label><label className="space-y-1"><span className="text-[10px] font-bold uppercase tracking-wide text-slate-600">Refractionist Name</span><input value={values.refractionist || ''} onChange={event => setValues(previous => ({ ...previous, refractionist: event.target.value }))} placeholder={currentUser || 'Technician Name'} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" /></label></section>
          </div>
        </section>
      </div>
      <div className="flex flex-none flex-col-reverse gap-2 border-t border-slate-200 bg-white p-2.5 sm:flex-row sm:justify-end"><button type="button" onClick={() => setSelected(null)} className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-sm font-bold text-slate-600">Cancel</button><button type="submit" disabled={!values.acc.re.dv.va.trim() || !values.acc.le.dv.va.trim()} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-bold text-white disabled:opacity-50">Complete Refraction &amp; Transfer</button></div>
    </form></div>}
    {showDestination && selected && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="destination-title" className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><header className="border-b border-slate-100 p-5"><h2 id="destination-title" className="text-xl font-black text-slate-900">Select destination room</h2><p className="mt-1 text-sm text-slate-500">Choose an enabled room for {selected.name}.</p><label className="relative mt-4 block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input autoFocus value={destinationSearch} onChange={event => setDestinationSearch(event.target.value)} placeholder="Search by room or category" className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500" /></label></header><div className="flex-1 space-y-4 overflow-y-auto p-5">{(Object.entries(groupedDestinations) as [string, typeof destinations][]).map(([category, categoryRooms]) => <section key={category}><h3 className="mb-2 text-xs font-black uppercase tracking-wider text-slate-500">{category}</h3><div className="grid gap-2 sm:grid-cols-2">{categoryRooms.map(room => <button key={room.id} type="button" onClick={() => setDestination(room)} className={`flex items-center justify-between rounded-xl border p-3 text-left ${destination?.id === room.id ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600' : 'border-slate-200 hover:border-teal-300'}`}><span><span className="block text-sm font-bold text-slate-800">Room {room.roomNumber}</span><span className="block text-xs text-slate-500">{room.name}</span></span><span className="text-xs text-slate-500">{room.currentLoad} queued</span></button>)}</div></section>)}{Object.keys(groupedDestinations).length === 0 && <p className="py-10 text-center text-sm text-slate-500">No enabled rooms match this search.</p>}</div><footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"><button onClick={() => setShowDestination(false)} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600">Back</button><div className="flex flex-col gap-2 sm:flex-row"><button disabled={!destination} onClick={() => completeTransfer(false)} className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Complete &amp; Transfer</button><button disabled={!destination} onClick={() => completeTransfer(true)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Printer size={15} /> Complete, Transfer &amp; Print</button></div></footer></section></div>}
    {lastSlip && <><div id="printable-slip" className="hidden print:block">{slipContent}</div><PrintSettingsModal isOpen={showPrint} onClose={() => setShowPrint(false)} previewContent={slipContent} defaultPaperSize="80mm" defaultOrientation="Portrait" documentTitle={`Refraction Transfer Slip - ${lastSlip.patient.name} - ${lastSlip.patient.id}`} /></>}
  </main>;
};

export default RefractionRoomManagement;
