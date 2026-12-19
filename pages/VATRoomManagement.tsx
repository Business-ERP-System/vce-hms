import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, CheckCircle2, Clock3, Eye, Search, Stethoscope, Users, Venus, Mars, Printer, ChevronRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { normalizeRoomCategory, useData } from '../contexts/DataContext';
import { Patient, PreviousVisionHistory, RoomMaster, VisitLog } from '../types';
import { ORG_DETAILS } from '../constants';
import { PrintSettingsModal } from '../components/PrintSettingsModal';

type GenderQueue = 'Male' | 'Female';
const tokenFor = (patient: Patient) => patient.tokenNumber || `OPD-${patient.id.replace(/\D/g, '').padStart(3, '0')}`;
const startTimeFor = (patient: Patient) => patient.vatQueueEnteredAt || patient.registrationTime || patient.createdAt || `${patient.lastVisit}T00:00:00`;
const queueGender = (patient: Patient): GenderQueue => patient.gender === 'Male' ? 'Male' : 'Female';
const isPendingVatPatient = (patient: Patient) => patient.status === 'OPD'
  && (patient.flowStage === 'VAT' || patient.flowStage === 'Registration' || !patient.flowStage)
  && patient.vatQueueStatus !== 'Completed';
const elapsed = (start: string, now: number) => {
  const minutes = Math.max(0, Math.floor((now - new Date(start).getTime()) / 60000));
  return !Number.isFinite(minutes) ? '—' : minutes < 1 ? '<1 min' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
};

const VATRoomManagement: React.FC = () => {
  const { patients, rooms, flowConfig, hasPermission, getVatRoomForGender, progressPatientFlow, updatePatient } = useData();
  const { currentUser } = useAuth();
  const [gender, setGender] = useState<GenderQueue>('Male');
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(Date.now());
  const [legacyStart] = useState(() => new Date().toISOString());
  const [selected, setSelected] = useState<Patient | null>(null);
  const [od, setOd] = useState('');
  const [os, setOs] = useState('');
  const [notice, setNotice] = useState('');
  const [showTransferPicker, setShowTransferPicker] = useState(false);
  const [roomSearch, setRoomSearch] = useState('');
  const [destination, setDestination] = useState<(typeof rooms)[number] | null>(null);
  const [lastSlip, setLastSlip] = useState<{ patient: Patient; od: string; os: string; sourceRoom: string; destinationRoom: string; destinationName: string; processedBy: string; at: string; visitId: string } | null>(null);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const canEdit = hasPermission('VAT Room Management', 'edit');
  const isVatRoom = (room: (typeof rooms)[number]) => normalizeRoomCategory(room.category) === 'Visual Acuity Test (VAT)' || normalizeRoomCategory(room.category) === 'VAT';
  const getRoom = (sex: GenderQueue) => {
    const configured = sex === 'Male' ? flowConfig.vatRooms.male : flowConfig.vatRooms.female;
    return rooms.find(item => item.roomNumber === configured && isVatRoom(item)) || rooms.find(item => isVatRoom(item) && item.genderSpecific?.toLowerCase() === sex.toLowerCase());
  };
  const room = getRoom(gender);
  const configuredRoom = gender === 'Male' ? flowConfig.vatRooms.male : flowConfig.vatRooms.female;
  const transferRooms = rooms.filter(item => item.isActive !== false && normalizeRoomCategory(item.category) !== 'Visual Acuity Test (VAT)');
  const filteredTransferRooms = transferRooms.filter(item => `${item.category || 'General Consultation Rooms'} ${item.roomNumber} ${item.name}`.toLowerCase().includes(roomSearch.toLowerCase()));
  const transferRoomGroups = filteredTransferRooms.reduce<Record<string, typeof transferRooms>>((groups, item) => {
    const category = normalizeRoomCategory(item.category);
    (groups[category] ||= []).push(item);
    return groups;
  }, {});

  // Migrate legacy active OPD patients and repair incomplete VAT assignments without pulling later-stage patients back into VAT.
  useEffect(() => {
    patients.forEach(patient => {
      if (!isPendingVatPatient(patient)) return;
      const sex = queueGender(patient);
      const assignedRoom = getVatRoomForGender(patient.gender) || getRoom(sex)?.roomNumber || (sex === 'Male' ? flowConfig.vatRooms.male : flowConfig.vatRooms.female);
      const registrationTime = patient.registrationTime || patient.createdAt || legacyStart;
      const vatQueueEnteredAt = patient.vatQueueEnteredAt || registrationTime;
      const tokenNumber = patient.tokenNumber || tokenFor(patient);
      const vatQueueStatus = patient.vatQueueStatus || 'Waiting';
      if (patient.flowStage !== 'VAT' || patient.currentRoom !== assignedRoom || patient.vatRoom !== assignedRoom
        || patient.registrationTime !== registrationTime || patient.vatQueueEnteredAt !== vatQueueEnteredAt
        || patient.tokenNumber !== tokenNumber || patient.vatQueueStatus !== vatQueueStatus) {
        updatePatient(patient.id, {
          flowStage: 'VAT', currentRoom: assignedRoom, vatRoom: assignedRoom,
          registrationTime, vatQueueEnteredAt, tokenNumber, vatQueueStatus
        });
      }
    });
  }, [patients, rooms, flowConfig.vatRooms, getVatRoomForGender, legacyStart]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const queue = useMemo(() => patients.filter(patient => isPendingVatPatient(patient) && queueGender(patient) === gender).sort((a, b) => new Date(startTimeFor(a)).getTime() - new Date(startTimeFor(b)).getTime()), [patients, gender]);
  const filtered = queue.filter(patient => `${patient.name} ${patient.id} ${tokenFor(patient)}`.toLowerCase().includes(search.toLowerCase()));
  const waiting = queue.filter(patient => patient.vatQueueStatus !== 'Called').length;
  const called = queue.length - waiting;

  const openForm = (patient: Patient) => {
    if (!canEdit) return;
    setSelected(patient);
    setOd(patient.vatResult?.od || patient.previousVisionHistory?.re.va || '');
    setOs(patient.vatResult?.os || patient.previousVisionHistory?.le.va || '');
  };
  const openTransferPicker = () => {
    if (!canEdit || !selected || !od.trim() || !os.trim()) return;
    setRoomSearch('');
    setDestination(null);
    setShowTransferPicker(true);
  };
  const transferStageForRoom = (category?: string): 'General Consultation' | 'Specialized Clinic' | 'Post-Op Follow-up' | 'Billing' | 'Refraction' | 'Investigation' => {
    const normalized = normalizeRoomCategory(category);
    if (normalized === 'Specialized Clinics') return 'Specialized Clinic';
    if (normalized === 'Post-Operative Follow-up') return 'Post-Op Follow-up';
    if (normalized === 'Billing Counters') return 'Billing';
    if (normalized === 'Refraction Rooms') return 'Refraction';
    if (normalized === 'Investigation Rooms') return 'Investigation';
    return 'General Consultation';
  };
  const completeVAT = (printAfterTransfer: boolean, targetDestination: RoomMaster | null = destination) => {
    if (!canEdit || !selected || !targetDestination || !od.trim() || !os.trim()) return;
    const time = new Date().toISOString();
    const targetRoom = targetDestination.roomNumber;
    const visitId = `VIS-${selected.id}-${time.replace(/\D/g, '').slice(0, 14)}`;
    const sourceRoom = selected.vatRoom || room?.roomNumber || configuredRoom;
    const previous = selected.previousVisionHistory || { re: { sph: '', cyl: '', axis: '', va: '' }, le: { sph: '', cyl: '', axis: '', va: '' }, notes: '' };
    const previousVisionHistory: PreviousVisionHistory = { ...previous, re: { ...previous.re, va: od.trim() }, le: { ...previous.le, va: os.trim() } };
    const log: VisitLog = { id: visitId, date: time.split('T')[0], doctorName: currentUser || 'VAT Technician', diagnosis: selected.diagnosis || 'Visual acuity assessment', treatment: `VAT recorded — OD ${od.trim()}, OS ${os.trim()}`, notes: `Visit ${visitId}. Completed in Room ${sourceRoom}; routed to ${targetDestination.name} (Room ${targetRoom}).` };
    progressPatientFlow(selected.id, transferStageForRoom(targetDestination.category), targetRoom, { vatQueueStatus: 'Completed', consultationRoomStatus: 'Assigned', consultationRoomAssignedAt: selected.consultationRoomAssignedAt || time, consultationRoomRequestedAt: undefined, vatResult: { od: od.trim(), os: os.trim(), recordedAt: time, recordedBy: currentUser || 'VAT Technician' }, previousVisionHistory, visitHistory: [log, ...(selected.visitHistory || [])] });
    setLastSlip({ patient: selected, od: od.trim(), os: os.trim(), sourceRoom, destinationRoom: targetRoom, destinationName: targetDestination.name, processedBy: currentUser || 'VAT Technician', at: time, visitId });
    setNotice(targetRoom === selected.assignedRoom ? `${selected.name} completed VAT and returned to the previously assigned consultation room ${targetRoom}.` : `${selected.name} completed VAT and transferred to Room ${targetRoom}.`);
    setSelected(null);
    setShowTransferPicker(false);
    if (printAfterTransfer) setShowPrintPreview(true);
  };
  const completeVATToAssignedRoom = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected?.assignedRoom) return;
    const assignedRoom = rooms.find(item => item.roomNumber === selected.assignedRoom)
      || ({ id: `assigned-${selected.assignedRoom}`, roomNumber: selected.assignedRoom, name: `General Consultation Room ${selected.assignedRoom}`, type: 'OPD', currentLoad: 0, category: 'General Consultation Rooms' } as RoomMaster);
    completeVAT(false, assignedRoom);
  };
  const slipContent = lastSlip && <article className="mx-auto w-full max-w-[340px] bg-white p-4 font-sans text-black print:max-w-none print:p-2">
    <header className="mb-3 border-b border-dashed border-slate-400 pb-3 text-center"><img src={ORG_DETAILS.logo} alt="Hospital logo" className="mx-auto mb-2 h-12 w-12 rounded-full object-cover" /><h2 className="text-base font-black">{ORG_DETAILS.name}</h2><p className="text-[10px]">{ORG_DETAILS.address}</p><p className="text-[10px]">{ORG_DETAILS.contact}</p></header>
    <h3 className="mb-2 text-center text-sm font-black uppercase tracking-wide">VAT Completion / Transfer Slip</h3>
    <div className="space-y-1 text-xs"><p><b>Patient:</b> {lastSlip.patient.name}</p><p><b>Patient ID (UHID):</b> {lastSlip.patient.id}</p><p><b>Age / Gender:</b> {lastSlip.patient.age} / {lastSlip.patient.gender}</p><p><b>Visit ID:</b> {lastSlip.visitId}</p><p><b>Token:</b> {tokenFor(lastSlip.patient)}</p><p><b>Date &amp; Time:</b> {new Date(lastSlip.at).toLocaleString()}</p><p><b>Visual Acuity:</b> OD {lastSlip.od} &nbsp; OS {lastSlip.os}</p><p><b>VAT Room:</b> {lastSlip.sourceRoom}</p></div>
    <section className="my-3 border-y-2 border-slate-900 py-3 text-center"><p className="text-[10px] font-bold uppercase tracking-widest">Proceed to Room</p><p className="text-4xl font-black leading-tight">{lastSlip.destinationRoom}</p><p className="text-sm font-bold">{lastSlip.destinationName}</p></section>
    <p className="text-xs"><b>Assigned Doctor:</b> {lastSlip.patient.assignedDoctor || 'To be assigned'}</p><p className="mt-1 text-xs"><b>Processed By:</b> {lastSlip.processedBy}</p>
    <footer className="mt-3 border-t border-dashed border-slate-400 pt-2 text-center text-[10px]">Please proceed to your assigned destination room.</footer>
  </article>;

  return <main className="space-y-5 p-5">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" style={{ backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.78), rgba(255,255,255,0.68)), url('/ipd-ward-background.png')", backgroundPosition: 'center 42%', backgroundSize: 'cover' }}>
      <div><div className="flex items-center gap-2 text-teal-700"><Activity size={20} /><span className="text-xs font-bold uppercase tracking-widest">Patient Flow / VAT</span></div><h1 className="mt-1 text-2xl font-black text-black">VAT Room Management</h1><p className="mt-1 text-sm text-black">Visual acuity screening and routing to consultation</p></div>
      <div className="rounded-xl bg-teal-50 px-4 py-3 text-right"><div className="text-xs font-bold uppercase text-teal-700">{room ? `Room ${room.roomNumber} · ${room.name}` : `Room ${configuredRoom} · Room Master assignment`}</div><div className="mt-1 text-sm text-black">{waiting} waiting · {called} called</div></div>
    </header>
    {notice && <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-teal-100 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800"><span>{notice}</span>{lastSlip && <button onClick={() => setShowPrintPreview(true)} className="inline-flex items-center gap-1 font-bold underline"><Printer size={14} /> Reprint Slip</button>}<button onClick={() => setNotice('')} className="ml-auto underline">Dismiss</button></div>}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
        <div className="flex gap-2"><button onClick={() => setGender('Male')} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${gender === 'Male' ? 'bg-teal-700 text-white' : 'border border-slate-200 text-black'}`}><Mars size={16} /> Male VAT Room <span className="rounded-full bg-white/20 px-2">{patients.filter(patient => isPendingVatPatient(patient) && queueGender(patient) === 'Male').length}</span></button><button onClick={() => setGender('Female')} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${gender === 'Female' ? 'bg-teal-700 text-white' : 'border border-slate-200 text-black'}`}><Venus size={16} /> Female VAT Room <span className="rounded-full bg-white/20 px-2">{patients.filter(patient => isPendingVatPatient(patient) && queueGender(patient) === 'Female').length}</span></button></div>
        <label className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-black" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, ID or token" className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500" /></label>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-black"><tr>{['Token', 'Patient', 'Age / Gender', 'Registered', 'Waiting', 'Status', 'Actions'].map(label => <th key={label} className="px-4 py-3 font-bold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{filtered.map(patient => <tr key={patient.id} className="text-sm"><td className="px-4 py-3 font-bold text-teal-700">{tokenFor(patient)}</td><td className="px-4 py-3"><div className="font-bold text-black">{patient.name}</div><div className="text-xs text-black">{patient.id}</div></td><td className="px-4 py-3 text-black">{patient.age} · {patient.gender}</td><td className="px-4 py-3 text-black">{new Date(patient.registrationTime || patient.createdAt || patient.lastVisit).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td><td className="px-4 py-3 text-black"><span className="inline-flex items-center gap-1"><Clock3 size={13} />{elapsed(startTimeFor(patient), now)}</span></td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${patient.vatQueueStatus === 'Called' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>{patient.vatQueueStatus || 'Waiting'}</span></td><td className="px-4 py-3"><div className="flex gap-2"><button disabled={!canEdit} onClick={() => openForm(patient)} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"><Eye size={13} /> Record VA</button></div></td></tr>)}{filtered.length === 0 && <tr><td colSpan={7} className="p-12 text-center"><Users size={26} className="mx-auto text-black" /><p className="mt-2 text-sm font-bold text-black">No patients waiting in the {gender.toLowerCase()} VAT queue</p><p className="mt-1 text-xs text-black">New OPD registrations appear here automatically.</p></td></tr>}</tbody></table></div>
    </section>
    <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900"><Stethoscope size={18} /><p><strong>Patient flow:</strong> The general consultation room is assigned during registration. After VAT, return the patient to that room or choose another destination.</p><ArrowRight size={17} className="ml-auto" /></div>
    {selected && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"><form onSubmit={completeVATToAssignedRoom} className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="vat-title">
      <div className="flex items-start justify-between border-b border-slate-100 p-5"><div><p className="text-xs font-bold uppercase tracking-wider text-teal-700">Room {selected.vatRoom || room?.roomNumber || configuredRoom}</p><h2 id="vat-title" className="mt-1 text-xl font-black text-black">Visual acuity results</h2><p className="mt-1 text-sm text-black">{selected.name} · {selected.id} · {tokenFor(selected)}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close" className="rounded-lg p-2 text-black hover:bg-slate-100 hover:text-black">×</button></div>
      <div className="grid gap-4 p-5 sm:grid-cols-2"><label className="space-y-1.5"><span className="text-xs font-black uppercase tracking-wide text-black">OD · Right eye</span><input autoFocus required value={od} onChange={event => setOd(event.target.value)} placeholder="e.g. 6/6" className="w-full rounded-lg border border-slate-200 px-3 py-3 text-base font-semibold text-black outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" /></label><label className="space-y-1.5"><span className="text-xs font-black uppercase tracking-wide text-black">OS · Left eye</span><input required value={os} onChange={event => setOs(event.target.value)} placeholder="e.g. 6/9" className="w-full rounded-lg border border-slate-200 px-3 py-3 text-base font-semibold text-black outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" /></label></div>
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 p-4 sm:flex-row sm:flex-wrap sm:justify-end"><button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-black hover:bg-slate-100">Cancel</button><button type="button" onClick={openTransferPicker} disabled={!od.trim() || !os.trim()} className="rounded-lg border border-teal-700 bg-white px-4 py-2.5 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50">Transfer to another room</button><button type="submit" disabled={!od.trim() || !os.trim() || !selected.assignedRoom} className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"><CheckCircle2 size={16} /> {selected.assignedRoom ? `Complete VAT & Return to Room ${selected.assignedRoom}` : 'Awaiting room assignment'}</button></div>
    </form></div>}
    {showTransferPicker && selected && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="transfer-title" className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><header className="border-b border-slate-100 p-5"><h2 id="transfer-title" className="text-xl font-black text-black">Select destination room</h2><p className="mt-1 text-sm text-black">Choose an enabled room for {selected.name}.</p><label className="relative mt-4 block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-black" /><input autoFocus value={roomSearch} onChange={event => setRoomSearch(event.target.value)} placeholder="Search rooms or categories" className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500" /></label></header><div className="flex-1 space-y-4 overflow-y-auto p-5">{Object.entries(transferRoomGroups).map(([category, items]) => <section key={category}><h3 className="mb-2 text-xs font-black uppercase tracking-wider text-black">{category}</h3><div className="grid gap-2 sm:grid-cols-2">{items.map(item => <button key={item.id} type="button" onClick={() => setDestination(item)} className={`flex items-center justify-between rounded-xl border p-3 text-left ${destination?.id === item.id ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600' : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50'}`}><span><span className="block text-sm font-bold text-black">Room {item.roomNumber}</span><span className="block text-xs text-black">{item.name}</span></span><span className="text-xs font-semibold text-black">{item.currentLoad} in queue</span></button>)}</div></section>)}{Object.keys(transferRoomGroups).length === 0 && <p className="py-10 text-center text-sm text-black">No enabled rooms match this search.</p>}</div><footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"><button onClick={() => setShowTransferPicker(false)} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-black">Back</button><div className="flex flex-col gap-2 sm:flex-row"><button disabled={!destination} onClick={() => completeVAT(false)} className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Complete &amp; Transfer</button><button disabled={!destination} onClick={() => completeVAT(true)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Printer size={15} /> Complete, Transfer &amp; Print</button></div></footer></section></div>}
    {lastSlip && <><div id="printable-slip" className="hidden print:block">{slipContent}</div><PrintSettingsModal isOpen={showPrintPreview} onClose={() => setShowPrintPreview(false)} previewContent={slipContent} defaultPaperSize="80mm" defaultOrientation="Portrait" documentTitle={`VAT Transfer Slip - ${lastSlip.patient.name} - ${lastSlip.patient.id}`} /></>}
  </main>;
};

export default VATRoomManagement;
