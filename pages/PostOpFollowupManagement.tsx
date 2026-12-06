import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, Check, Clock3, FileText, Search, Users, X } from 'lucide-react';
import { normalizeRoomCategory, useData } from '../contexts/DataContext';
import { Patient, PatientFlowStage } from '../types';
import { useAuth } from '../contexts/AuthContext';

const FOLLOWUP_TYPES = [
  { surgeryType: 'Cataract', label: 'Cataract Surgery Follow-up', fallbackRoom: '14' },
  { surgeryType: 'Retina', label: 'Retina Surgery Follow-up', fallbackRoom: '27' },
  { surgeryType: 'Glaucoma', label: 'Glaucoma Surgery Follow-up', fallbackRoom: '21' },
  { surgeryType: 'Cornea', label: 'Cornea Surgery Follow-up', fallbackRoom: '15' }
] as const;

const tokenFor = (patient: Patient) => patient.tokenNumber || `OPD-${patient.id.replace(/\D/g, '').padStart(3, '0')}`;
const cleanRoom = (room?: string) => (room || '').trim().replace(/^room\s+/i, '').trim();
const queueStart = (patient: Patient) => patient.registrationTime || patient.createdAt || patient.lastVisit;
const waitLabel = (start: string, now: number) => {
  const minutes = Math.max(0, Math.floor((now - new Date(start).getTime()) / 60000));
  if (!Number.isFinite(minutes)) return '—';
  if (minutes < 1) return '<1 min';
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
};

const stageForRoom = (category?: string): PatientFlowStage => {
  const normalized = normalizeRoomCategory(category);
  if (normalized === 'Visual Acuity Test (VAT)') return 'VAT';
  if (normalized === 'Specialized Clinics') return 'Specialized Clinic';
  if (normalized === 'Post-Operative Follow-up') return 'Post-Op Follow-up';
  if (normalized === 'Billing Counters') return 'Billing';
  if (normalized === 'Refraction Rooms') return 'Refraction';
  if (normalized === 'Investigation Rooms') return 'Investigation';
  return 'General Consultation';
};

const PostOpFollowupManagement: React.FC = () => {
  const { patients, rooms, flowConfig, hasPermission, progressPatientFlow } = useData();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [selectedType, setSelectedType] = useState<string>('Cataract');
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(Date.now());
  const [transferPatient, setTransferPatient] = useState<Patient | null>(null);
  const [destinationRoomId, setDestinationRoomId] = useState('');
  const [notice, setNotice] = useState('');
  const canEdit = hasPermission('OPD Queue', 'edit');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const roomTabs = useMemo(() => FOLLOWUP_TYPES.map(item => {
    const mapping = flowConfig.postOpFollowupRooms.find(config => config.surgeryType === item.surgeryType);
    const roomNumber = mapping?.roomNumber || item.fallbackRoom;
    const room = rooms.find(candidate => candidate.roomNumber === roomNumber && normalizeRoomCategory(candidate.category) === 'Post-Operative Follow-up');
    const count = patients.filter(patient => {
      if (patient.status !== 'OPD' || patient.flowStage !== 'Post-Op Follow-up') return false;
      return cleanRoom(patient.currentRoom || patient.assignedRoom) === roomNumber;
    }).length;
    return { ...item, roomNumber, room, count };
  }), [flowConfig.postOpFollowupRooms, patients, rooms]);

  const selectedRoom = roomTabs.find(item => item.surgeryType === selectedType) || roomTabs[0];
  const queue = useMemo(() => patients.filter(patient => {
    if (patient.status !== 'OPD' || patient.flowStage !== 'Post-Op Follow-up') return false;
    if (cleanRoom(patient.currentRoom || patient.assignedRoom) !== selectedRoom?.roomNumber) return false;
    if (patient.postOpType && patient.postOpType !== selectedRoom.surgeryType) return false;
    return `${patient.name} ${patient.id} ${tokenFor(patient)} ${patient.assignedDoctor || ''} ${patient.diagnosis || ''}`.toLowerCase().includes(search.toLowerCase().trim());
  }).sort((a, b) => new Date(queueStart(a)).getTime() - new Date(queueStart(b)).getTime()), [patients, selectedRoom, search]);

  const destinations = useMemo(() => rooms.filter(room => room.isActive !== false && (room.type === 'OPD' || room.type === 'Diagnosis')), [rooms]);

  const openTransfer = (patient: Patient) => {
    if (!canEdit) return;
    setTransferPatient(patient);
    setDestinationRoomId('');
  };

  const completeTransfer = () => {
    if (!canEdit || !transferPatient) return;
    const destination = destinations.find(room => room.id === destinationRoomId);
    if (!destination) return;
    const nextStage = stageForRoom(destination.category);
    progressPatientFlow(transferPatient.id, nextStage, destination.roomNumber, {
      ...(nextStage === 'Post-Op Follow-up' ? { postOpType: destination.specialty as Patient['postOpType'] } : {})
    });
    setNotice(`${transferPatient.name} transferred to ${destination.name} (Room ${destination.roomNumber}) by ${currentUser}.`);
    setTransferPatient(null);
  };

  return <div className="space-y-4 animate-in fade-in duration-200">
    <header className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5" style={{ backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.78), rgba(255,255,255,0.68)), url('/ipd-ward-background.png')", backgroundPosition: 'center 42%', backgroundSize: 'cover' }}>
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm"><Clock3 size={21} /></div>
        <div>
          <h1 className="text-xl font-black tracking-tight text-black sm:text-2xl">Post-Op Follow-up</h1>
          <p className="mt-0.5 text-xs font-medium text-black">Surgery follow-up queues · room assignments from Room Master</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live queue · {roomTabs.reduce((sum, item) => sum + item.count, 0)} waiting</div>
        <button type="button" onClick={() => navigate('/opd', { state: { stage: 'Post-Op Follow-up' } })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-black hover:border-teal-300 hover:text-teal-800">OPD Queue Tools</button>
      </div>
    </header>

    {notice && <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss" className="rounded p-1 hover:bg-emerald-100"><X size={15} /></button></div>}

    <section className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="Follow-up rooms">
      {roomTabs.map(item => <button key={item.surgeryType} type="button" onClick={() => setSelectedType(item.surgeryType)} className={`rounded-xl border p-3 text-left transition-all ${selectedType === item.surgeryType ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-100' : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50'}`}>
        <span className="flex items-start justify-between gap-2"><span className="text-xs font-bold text-black">{item.label}</span><span className={`rounded-full px-2 py-0.5 text-xs font-black ${selectedType === item.surgeryType ? 'bg-teal-700 text-white' : 'bg-slate-100 text-black'}`}>{item.count}</span></span>
        <span className="mt-1 block text-[11px] font-semibold text-black">Room {item.roomNumber}{item.room?.isActive === false ? ' · Inactive' : ''}</span>
      </button>)}
    </section>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-base font-black text-black">{selectedRoom.label}</h2><p className="text-xs text-black">Room {selectedRoom.roomNumber} · {queue.length} waiting</p></div>
        <label className="relative block w-full sm:max-w-xs"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-black" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, ID, token..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
      </div>
      {selectedRoom.room?.isActive === false && <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">This Room Master entry is inactive. Existing queue records remain visible.</div>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px] text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-black"><tr>{['Token', 'Patient', 'Visit', 'Age / Gender', 'Follow-up Reason', 'Assigned Room', 'Wait', 'Status', 'Actions'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {queue.map(patient => <tr key={patient.id} className="hover:bg-teal-50/30">
              <td className="px-4 py-3 font-mono font-bold text-teal-800">{tokenFor(patient)}</td>
              <td className="px-4 py-3"><div className="font-bold text-black">{patient.name}</div><div className="mt-0.5 text-[11px] text-black">{patient.id}</div></td>
              <td className="px-4 py-3 font-mono text-black">{patient.opdVisitId || `OPD-${tokenFor(patient)}`}</td>
              <td className="px-4 py-3 text-black">{patient.age} / {patient.gender}</td>
              <td className="max-w-[230px] px-4 py-3 text-black"><span className="font-semibold">{patient.postOpType || selectedRoom.surgeryType}</span><span className="mt-0.5 block truncate text-[11px] text-black">{patient.diagnosis || patient.previousHistory || 'Post-operative review'}</span></td>
              <td className="px-4 py-3 font-semibold text-black">Room {patient.currentRoom || patient.assignedRoom || selectedRoom.roomNumber}</td>
              <td className="px-4 py-3 text-black">{waitLabel(queueStart(patient), now)}</td>
              <td className="px-4 py-3"><span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">Waiting</span></td>
              <td className="px-4 py-3"><div className="flex gap-2"><button type="button" onClick={() => navigate('/emr', { state: { patient } })} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-bold text-black hover:border-teal-300 hover:text-teal-800"><FileText size={13} /> Clinical Record</button><button type="button" disabled={!canEdit} onClick={() => openTransfer(patient)} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"><ArrowRightLeft size={13} /> Transfer</button></div></td>
            </tr>)}
            {queue.length === 0 && <tr><td colSpan={9} className="px-4 py-14 text-center"><Users size={26} className="mx-auto text-black" /><p className="mt-2 font-bold text-black">No patients waiting in Room {selectedRoom.roomNumber}</p><p className="mt-1 text-xs text-black">Patients routed to this post-operative follow-up room appear here.</p></td></tr>}
          </tbody>
        </table>
      </div>
    </section>

    {transferPatient && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="post-op-transfer-title" className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-teal-800 px-5 py-4 text-white"><div><h2 id="post-op-transfer-title" className="font-black">Transfer Patient</h2><p className="text-xs text-teal-100">Choose an enabled destination room</p></div><button type="button" onClick={() => setTransferPatient(null)} aria-label="Close" className="rounded-lg p-2 hover:bg-white/10"><X size={18} /></button></div>
        <div className="space-y-4 p-5"><div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"><p><b>Patient:</b> {transferPatient.name} · <b>ID:</b> {transferPatient.id}</p><p className="mt-1"><b>From:</b> Room {transferPatient.currentRoom || transferPatient.assignedRoom || selectedRoom.roomNumber} · <b>Visit:</b> {transferPatient.opdVisitId || `OPD-${tokenFor(transferPatient)}`}</p></div>
          <label className="block text-xs font-bold text-black">Destination room<select value={destinationRoomId} onChange={event => setDestinationRoomId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"><option value="">Select a room</option>{destinations.map(room => <option key={room.id} value={room.id}>Room {room.roomNumber} · {room.name} ({normalizeRoomCategory(room.category)})</option>)}</select></label>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3"><button type="button" onClick={() => setTransferPatient(null)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-black">Cancel</button><button type="button" disabled={!destinationRoomId} onClick={completeTransfer} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-black text-white disabled:opacity-40"><Check size={14} /> Complete Transfer</button></div>
      </div>
    </div>}
  </div>;
};

export default PostOpFollowupManagement;
