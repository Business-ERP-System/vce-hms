import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, Check, Search, Stethoscope, UserRound, Users, X } from 'lucide-react';
import { normalizeRoomCategory, useData } from '../contexts/DataContext';
import { Patient, PatientFlowStage, RoomMaster } from '../types';

type TransferMode = 'room' | 'doctor' | 'clinic';
const tokenFor = (patient: Patient) => patient.tokenNumber || `OPD-${patient.id.replace(/\D/g, '').padStart(3, '0')}`;
const cleanRoom = (value?: string) => (value || '').trim().replace(/^room\s+/i, '').trim();
const queueStart = (patient: Patient) => patient.registrationTime || patient.createdAt || patient.lastVisit;
const waitText = (value: string, now: number) => {
  const elapsed = Math.max(0, Math.floor((now - new Date(value).getTime()) / 60000));
  if (!Number.isFinite(elapsed)) return '—';
  return elapsed < 1 ? '<1 min' : elapsed < 60 ? `${elapsed} min` : `${Math.floor(elapsed / 60)} hr ${elapsed % 60} min`;
};
const flowStageForRoom = (room: RoomMaster): PatientFlowStage => {
  const category = normalizeRoomCategory(room.category);
  if (category === 'Visual Acuity Test (VAT)') return 'VAT';
  if (category === 'Specialized Clinics') return 'Specialized Clinic';
  if (category === 'Post-Operative Follow-up') return 'Post-Op Follow-up';
  if (category === 'Billing Counters') return 'Billing';
  if (category === 'Refraction Rooms') return 'Refraction';
  if (category === 'Investigation Rooms') return 'Investigation';
  return 'General Consultation';
};

const GeneralDoctors: React.FC = () => {
  const { patients, rooms, flowConfig, employees, hasPermission, updatePatient, progressPatientFlow, transferPatientToSpecializedClinic } = useData();
  const navigate = useNavigate();
  const canEdit = hasPermission('OPD Queue', 'edit');
  const [selectedRoomNumber, setSelectedRoomNumber] = useState('');
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(Date.now());
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [transferMode, setTransferMode] = useState<TransferMode>('room');
  const [destinationId, setDestinationId] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [notice, setNotice] = useState('');
  const [transferError, setTransferError] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const generalRooms = useMemo(() => {
    const configured = new Set(flowConfig.generalConsultationRooms);
    return rooms.filter(room =>
      (configured.has(room.roomNumber) || normalizeRoomCategory(room.category) === 'General Consultation Rooms') &&
      (room.type === 'OPD' || room.type === 'Diagnosis')
    ).sort((a, b) => {
      const ai = flowConfig.generalConsultationRooms.indexOf(a.roomNumber);
      const bi = flowConfig.generalConsultationRooms.indexOf(b.roomNumber);
      return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true });
    });
  }, [flowConfig.generalConsultationRooms, rooms]);

  const visibleRooms = generalRooms.filter(room => room.isActive !== false);
  const selectedRoom = generalRooms.find(room => room.roomNumber === selectedRoomNumber) || visibleRooms[0];
  const doctors = employees.filter(employee => employee.status === 'Active' && (employee.role === 'Doctor' || employee.role === 'Chief Ophthalmologist'));

  const queue = useMemo(() => {
    if (!selectedRoom) return [];
    return patients.filter(patient => {
      if (patient.status !== 'OPD') return false;
      const inGeneralStage = patient.flowStage === 'General Consultation' || (!patient.flowStage && (patient.currentRoom || patient.assignedRoom));
      if (!inGeneralStage || cleanRoom(patient.currentRoom || patient.assignedRoom) !== selectedRoom.roomNumber) return false;
      return `${tokenFor(patient)} ${patient.id} ${patient.name} ${patient.assignedDoctor || ''} ${patient.diagnosis || ''}`.toLowerCase().includes(search.toLowerCase().trim());
    }).sort((a, b) => new Date(queueStart(a)).getTime() - new Date(queueStart(b)).getTime());
  }, [patients, selectedRoom, search]);

  const counts = useMemo(() => new Map(generalRooms.map(room => [room.roomNumber, patients.filter(patient =>
    patient.status === 'OPD' &&
    (patient.flowStage === 'General Consultation' || (!patient.flowStage && (patient.currentRoom || patient.assignedRoom))) &&
    cleanRoom(patient.currentRoom || patient.assignedRoom) === room.roomNumber
  ).length])), [generalRooms, patients]);

  const roomDestinations = rooms.filter(room => room.isActive !== false && (room.type === 'OPD' || room.type === 'Diagnosis'));
  const selectedDestination = roomDestinations.find(room => room.id === destinationId);
  const clinicMappings = flowConfig.specializedClinics;
  const selectedClinic = clinicMappings.find(clinic => clinic.clinic === destinationId);

  const openTransfer = (patient: Patient) => {
    setSelectedPatient(patient);
    setTransferMode('room');
    setDestinationId('');
    setDoctorName(patient.assignedDoctor || '');
    setTransferError('');
  };

  const confirmAction = () => {
    if (!canEdit || !selectedPatient) return;
    if (transferMode === 'doctor') {
      if (!doctorName) return;
      updatePatient(selectedPatient.id, { assignedDoctor: doctorName });
      setNotice(`${doctorName} assigned to ${selectedPatient.name}.`);
      setSelectedPatient(null);
      return;
    }

    if (transferMode === 'clinic') {
      if (!selectedClinic) return;
      const fromRoom = selectedPatient.currentRoom || selectedPatient.assignedRoom || 'Unassigned';
      const result = transferPatientToSpecializedClinic(
        selectedPatient.id,
        selectedClinic.clinic,
        selectedClinic.roomNumber,
        fromRoom
      );
      if (!result.ok) {
        setTransferError(`${result.error || 'Referral could not be saved.'} The patient remains in the current queue; retry when ready.`);
        return;
      }
      setNotice(result.alreadyTransferred
        ? `${selectedPatient.name} is already waiting in ${selectedClinic.clinic}, Room ${selectedClinic.roomNumber}.`
        : `${selectedPatient.name} referred to ${selectedClinic.clinic}, Room ${selectedClinic.roomNumber}.`);
      setSelectedPatient(null);
      return;
    }

    if (!selectedDestination) return;
    if (normalizeRoomCategory(selectedDestination.category) === 'Specialized Clinics') {
      const clinic = clinicMappings.find(mapping => mapping.roomNumber === selectedDestination.roomNumber);
      if (!clinic) {
        setTransferError('No configured specialized clinic matches this room. The patient remains in the current queue.');
        return;
      }
      const result = transferPatientToSpecializedClinic(
        selectedPatient.id,
        clinic.clinic,
        selectedDestination.roomNumber,
        selectedPatient.currentRoom || selectedPatient.assignedRoom || 'Unassigned'
      );
      if (!result.ok) {
        setTransferError(`${result.error || 'Transfer could not be saved.'} The patient remains in the current queue; retry when ready.`);
        return;
      }
      setNotice(`${selectedPatient.name} referred to ${clinic.clinic}, Room ${selectedDestination.roomNumber}.`);
      setSelectedPatient(null);
      return;
    }
    const nextStage = flowStageForRoom(selectedDestination);
    progressPatientFlow(selectedPatient.id, nextStage, selectedDestination.roomNumber, {
      ...(nextStage === 'Post-Op Follow-up' ? { postOpType: selectedDestination.specialty as Patient['postOpType'] } : {})
    });
    setNotice(`${selectedPatient.name} transferred to ${selectedDestination.name}, Room ${selectedDestination.roomNumber}.`);
    setSelectedPatient(null);
  };

  return <div className="space-y-4 animate-in fade-in duration-200">
    <header className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5" style={{ backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.78), rgba(255,255,255,0.68)), url('/ipd-ward-background.png')", backgroundPosition: 'center 42%', backgroundSize: 'cover' }}>
      <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm"><Stethoscope size={21} /></div><div><h1 className="text-xl font-black tracking-tight text-black sm:text-2xl">General Doctors</h1><p className="mt-0.5 text-xs font-medium text-black">Consultation rooms · shared with OPD Queue & Triage</p></div></div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end"><span className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> {generalRooms.reduce((total, room) => total + (counts.get(room.roomNumber) || 0), 0)} waiting</span><button type="button" onClick={() => navigate('/opd', { state: { stage: 'General Consultation' } })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-black hover:border-teal-300 hover:text-teal-800">OPD Queue Tools</button></div>
    </header>

    {notice && <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss" className="rounded p-1 hover:bg-emerald-100"><X size={15} /></button></div>}

    <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7" aria-label="General consultation rooms">
      {generalRooms.map(room => <button key={room.id} type="button" disabled={room.isActive === false} onClick={() => setSelectedRoomNumber(room.roomNumber)} className={`rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${selectedRoom?.roomNumber === room.roomNumber ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-100' : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50'}`}><span className="flex items-start justify-between gap-2"><span className="text-xs font-bold text-black">Room {room.roomNumber}</span><span className={`rounded-full px-2 py-0.5 text-xs font-black ${selectedRoom?.roomNumber === room.roomNumber ? 'bg-teal-700 text-white' : 'bg-slate-100 text-black'}`}>{counts.get(room.roomNumber) || 0}</span></span><span className="mt-1 block truncate text-[11px] text-black">{room.name}</span></button>)}
    </section>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-black text-black">{selectedRoom?.name || 'General Consultation Queue'}</h2><p className="text-xs text-black">Room {selectedRoom?.roomNumber || '—'} · {queue.length} waiting · {queue.filter(patient => patient.assignedDoctor).length} assigned doctor{queue.filter(patient => patient.assignedDoctor).length === 1 ? '' : 's'}</p></div><label className="relative block w-full sm:max-w-xs"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-black" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search patient, token, doctor..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-xs"><thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-black"><tr>{['Token', 'Patient', 'Age / Gender', 'Doctor', 'Reason', 'Waiting', 'Status', 'Actions'].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
        {queue.map(patient => <tr key={patient.id} className="hover:bg-teal-50/30"><td className="px-4 py-3 font-mono font-bold text-teal-800">{tokenFor(patient)}</td><td className="px-4 py-3"><div className="font-bold text-black">{patient.name}</div><div className="mt-0.5 text-[11px] text-black">{patient.id} · {patient.opdVisitId || `OPD-${tokenFor(patient)}`}</div></td><td className="px-4 py-3 text-black">{patient.age} / {patient.gender}</td><td className="px-4 py-3"><span className={`inline-flex items-center gap-1.5 font-semibold ${patient.assignedDoctor ? 'text-black' : 'text-black'}`}><UserRound size={13} />{patient.assignedDoctor || 'Unassigned'}</span></td><td className="max-w-[220px] px-4 py-3 text-black"><span className="line-clamp-2">{patient.diagnosis || patient.remarks || 'Consultation'}</span></td><td className="px-4 py-3 text-black">{waitText(queueStart(patient), now)}</td><td className="px-4 py-3"><span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">Waiting</span></td><td className="px-4 py-3"><div className="flex gap-2"><button type="button" onClick={() => navigate('/emr', { state: { patient } })} className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-bold text-black hover:border-teal-300 hover:text-teal-800">Start Consultation</button><button type="button" disabled={!canEdit} onClick={() => openTransfer(patient)} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-40"><ArrowRightLeft size={13} /> Transfer</button></div></td></tr>)}
        {queue.length === 0 && <tr><td colSpan={8} className="px-4 py-14 text-center"><Users size={26} className="mx-auto text-black" /><p className="mt-2 font-bold text-black">No patients waiting in Room {selectedRoom?.roomNumber || '—'}</p><p className="mt-1 text-xs text-black">Patients routed to a general consultation room appear here automatically.</p></td></tr>}
      </tbody></table></div>
    </section>

    {selectedPatient && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm"><div role="dialog" aria-modal="true" aria-labelledby="general-transfer-title" className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between bg-teal-800 px-5 py-4 text-white"><div><h2 id="general-transfer-title" className="font-black">Assign or Transfer Patient</h2><p className="text-xs text-teal-100">Update the shared OPD queue</p></div><button type="button" onClick={() => setSelectedPatient(null)} aria-label="Close" className="rounded-lg p-2 hover:bg-white/10"><X size={18} /></button></div>
      <div className="space-y-4 p-5"><div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"><p><b>Patient:</b> {selectedPatient.name} · <b>ID:</b> {selectedPatient.id}</p><p className="mt-1"><b>Visit:</b> {selectedPatient.opdVisitId || `OPD-${tokenFor(selectedPatient)}`} · <b>From:</b> Room {selectedPatient.currentRoom || selectedPatient.assignedRoom || selectedRoom?.roomNumber}</p></div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">{([['room', 'Room Transfer'], ['doctor', 'Assign Doctor'], ['clinic', 'Clinic Referral']] as const).map(([mode, label]) => <button key={mode} type="button" onClick={() => { setTransferMode(mode); setDestinationId(''); setTransferError(''); }} className={`rounded-lg px-2 py-2 text-xs font-bold transition-colors ${transferMode === mode ? 'bg-white text-teal-800 shadow-sm' : 'text-black hover:text-black'}`}>{label}</button>)}</div>
        {transferMode === 'room' && <label className="block text-xs font-bold text-black">Destination room<select value={destinationId} onChange={event => setDestinationId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"><option value="">Select an enabled room</option>{roomDestinations.map(room => <option key={room.id} value={room.id}>Room {room.roomNumber} · {room.name} ({normalizeRoomCategory(room.category)})</option>)}</select></label>}
        {transferMode === 'doctor' && <label className="block text-xs font-bold text-black">Assigned doctor<select value={doctorName} onChange={event => setDoctorName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"><option value="">Select a doctor</option>{doctors.map(doctor => <option key={doctor.id} value={doctor.name}>{doctor.name} · {doctor.role}</option>)}</select></label>}
        {transferMode === 'clinic' && <label className="block text-xs font-bold text-black">Specialized clinic<select value={destinationId} onChange={event => setDestinationId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"><option value="">Select a clinic</option>{clinicMappings.map(clinic => <option key={clinic.specialty} value={clinic.clinic}>{clinic.clinic} · Room {clinic.roomNumber}</option>)}</select></label>}
        {transferError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">{transferError}</div>}
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3"><button type="button" onClick={() => setSelectedPatient(null)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-black">Cancel</button><button type="button" disabled={!canEdit || (transferMode === 'doctor' ? !doctorName : !destinationId)} onClick={confirmAction} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-black text-white disabled:opacity-40"><Check size={14} /> Confirm</button></div>
    </div></div>}
  </div>;
};

export default GeneralDoctors;
