import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, CheckCircle2, Clock3, Eye, Glasses, Phone, Printer, Search, Stethoscope, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { normalizeRoomCategory, useData } from '../contexts/DataContext';
import { ORG_DETAILS } from '../constants';
import { PrintSettingsModal } from '../components/PrintSettingsModal';
import { GlassPrescription, Patient, PatientFlowStage, PreviousVisionHistory, VisitLog, Vitals } from '../types';

const lensGroups = {
  material: ['GLASS', 'CR-39', 'POLYCARBONATE', 'SP2'],
  design: ['PROGRESSIVE', 'KRYPTOK BIFOCAL', 'O-BIFOCAL', 'SINGLE VISION DIST', 'SINGLE VISION NEAR'],
  features: ['PHOTOCHROMATIC', 'ARC', 'HARD MULTI COAT(HMC)', 'HI-INDEX']
} as const;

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

type RefractionEditorProps = {
  patient: Patient;
  values: GlassPrescription;
  currentUser: string;
  onCancel: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onChange: (next: GlassPrescription) => void;
};

const RefractionEditor: React.FC<RefractionEditorProps> = ({ patient, values, currentUser, onCancel, onSubmit, onChange }) => {
  const fieldClass = 'h-9 w-full min-w-0 rounded-md border border-slate-400 bg-white px-3 text-sm text-slate-950 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100';
  const panelClass = 'rounded-xl border border-slate-300 bg-white p-3 sm:p-4';
  const titleClass = 'mb-2 border-b border-slate-300 pb-2 text-xl font-bold tracking-tight text-slate-950';
  const setEyeValue = (section: 'ar' | 'distance' | 'near', eye: 're' | 'le', key: string, value: string) => {
    if (section === 'ar') onChange({ ...values, ar: { ...values.ar!, [eye]: { ...values.ar![eye], [key]: value } } });
    else if (section === 'distance') onChange({ ...values, acc: { ...values.acc, [eye]: { ...values.acc[eye], dv: { ...values.acc[eye].dv, [key]: value } } } });
    else onChange({ ...values, acc: { ...values.acc, [eye]: { ...values.acc[eye], add: { ...values.acc[eye].add, [key]: value } } } });
  };
  const table = (title: string, section: 'ar' | 'distance' | 'near', columns: { key: string; label: string }[]) => <section className="overflow-hidden rounded-xl border border-slate-300 bg-white" aria-label={title}>
    <h3 className="px-4 pt-2 pb-2 text-xl font-bold tracking-tight text-slate-950">{title}</h3>
    <div className="overflow-x-auto lg:overflow-visible"><table className="w-full min-w-[650px] table-fixed border-t border-slate-300 text-sm">
      <thead className="sticky top-0 z-10 bg-slate-200 text-left text-sm font-bold text-slate-950"><tr><th scope="col" className="w-[210px] px-4 py-2">Eye</th>{columns.map(column => <th key={column.key} scope="col" className="px-2 py-2">{column.label}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-300">{(['re', 'le'] as const).map(eye => <tr key={eye}>
        <th scope="row" className="whitespace-nowrap px-4 py-2.5 text-left text-base font-bold text-slate-950">{eye === 're' ? 'Right Eye (OD)' : 'Left Eye (OS)'}</th>
        {columns.map(column => {
          const value = section === 'ar' ? values.ar?.[eye]?.[column.key as 'sph' | 'cyl' | 'axis'] ?? '' : section === 'distance' ? values.acc[eye].dv[column.key as 'sph' | 'cyl' | 'axis' | 'va'] ?? '' : values.acc[eye].add[column.key as 'sph' | 'va'] ?? '';
          const label = `${title}, ${eye === 're' ? 'Right Eye' : 'Left Eye'}, ${column.key === 'sph' ? (section === 'near' ? 'ADD' : 'Sphere') : column.key === 'cyl' ? 'Cylinder' : column.key === 'axis' ? 'Axis' : section === 'near' ? 'Near visual acuity' : 'Visual acuity'}`;
          return <td key={column.key} className="px-2 py-2"><input aria-label={label} value={value} onChange={event => setEyeValue(section, eye, column.key, event.target.value)} className={fieldClass} /></td>;
        })}
      </tr>)}</tbody>
    </table></div>
  </section>;
  const updateLens = (lens: string, group: 'material' | 'design' | 'features') => {
    const allOptions = [...lensGroups.material, ...lensGroups.design, ...lensGroups.features];
    const kept = (values.lensTypes || []).filter(item => !allOptions.includes(item));
    const currentGroup = group === 'material' ? lensGroups.material : group === 'design' ? lensGroups.design : lensGroups.features;
    const selection = group === 'features'
      ? ((values.lensTypes || []).includes(lens) ? (values.lensTypes || []).filter(item => item !== lens) : [...(values.lensTypes || []), lens])
      : [...(values.lensTypes || []).filter(item => !currentGroup.includes(item)), ...(lens ? [lens] : [])];
    onChange({ ...values, lensTypes: [...kept, ...selection.filter(item => !kept.includes(item))] });
  };
  const selected = (group: 'material' | 'design') => (values.lensTypes || []).find(item => (lensGroups[group] as readonly string[]).includes(item)) || '';
  const labelClass = 'mb-1 block text-sm font-semibold text-slate-950';

  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-2 sm:p-3">
    <form onSubmit={onSubmit} className="flex h-[94dvh] max-h-[94dvh] w-full max-w-[1400px] flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="refraction-editor-title">
      <header className="flex flex-none items-center gap-3 rounded-t-xl bg-[#0B1F3A] px-4 py-3 text-white sm:px-6">
        <Glasses aria-hidden="true" size={28} className="flex-none" />
        <h2 id="refraction-editor-title" className="min-w-0 flex-1 text-xl font-bold leading-tight sm:text-2xl">Glasses Prescription (Advanced Refraction)</h2>
        <button type="button" onClick={onCancel} aria-label="Close prescription" className="flex h-9 w-9 items-center justify-center rounded-lg text-xl hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300">×</button>
      </header>
      <div className="flex flex-none flex-wrap gap-x-5 gap-y-1 border-b border-slate-300 bg-white px-4 py-2 text-sm text-slate-950 sm:px-6">
        <span><strong>Patient:</strong> {patient.name}</span><span><strong>Patient ID:</strong> {patient.id}</span><span><strong>OPD Visit ID:</strong> {(patient.opdVisitId || patient.tokenNumber || tokenFor(patient)).replace(/^(?:OPD-)+/i, 'OPD-')}</span><span><strong>Room:</strong> {patient.refractionRoom || patient.currentRoom || patient.assignedRoom || '—'}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#F3F4F6] p-3 sm:p-4">
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="space-y-3 lg:col-start-1 lg:row-span-4">
            {table('Auto Refraction', 'ar', [{ key: 'sph', label: 'SPH (D)' }, { key: 'cyl', label: 'CYL (D)' }, { key: 'axis', label: 'Axis (°)' }])}
            {table('Distance Vision', 'distance', [{ key: 'sph', label: 'SPH (D)' }, { key: 'cyl', label: 'CYL (D)' }, { key: 'axis', label: 'Axis (°)' }, { key: 'va', label: 'VA' }])}
            {table('Near Vision', 'near', [{ key: 'sph', label: 'ADD (D)' }, { key: 'va', label: 'Near VA' }])}
          </div>
          <section className={panelClass} aria-label="Pupillary Distance">
            <h3 className={titleClass}>Pupillary Distance</h3><div className="grid grid-cols-2 gap-3">
              {(['dist', 'near'] as const).map(field => <label key={field}><span className={labelClass}>{field === 'dist' ? 'Distance PD (mm)' : 'Near PD (mm)'}</span><input aria-label={`${field === 'dist' ? 'Distance' : 'Near'} Pupillary Distance (mm)`} value={values.pd?.[field] || ''} onChange={event => onChange({ ...values, pd: { ...values.pd, [field]: event.target.value } })} className={fieldClass} /></label>)}
            </div>
          </section>
          <section className={panelClass} aria-label="Lens Characteristics and Features">
            <h3 className={titleClass}>Lens Characteristics &amp; Features</h3>
            {(['material', 'design'] as const).map(group => <label key={group} className="mb-2 grid grid-cols-[72px_1fr] items-center gap-2"><span className="text-sm font-semibold text-slate-950">{group === 'material' ? 'Material' : 'Design'}</span><select aria-label={`Lens ${group}`} value={selected(group)} onChange={event => updateLens(event.target.value, group)} className={fieldClass}><option value="">Select {group}</option>{lensGroups[group].map(lens => <option key={lens} value={lens}>{lens}</option>)}</select></label>)}
            <details className="group"><summary className="grid cursor-pointer list-none grid-cols-[72px_1fr] items-center gap-2 [&::-webkit-details-marker]:hidden"><span className="text-sm font-semibold text-slate-950">Coating</span><span className={`${fieldClass} flex items-center justify-between`}><span>{values.lensTypes?.filter(item => (lensGroups.features as readonly string[]).includes(item)).length ? `${values.lensTypes.filter(item => (lensGroups.features as readonly string[]).includes(item)).length} selected` : 'Select coating'}</span><span aria-hidden="true">⌄</span></span></summary>
              <fieldset className="mt-2 grid gap-1 rounded-lg border border-slate-300 bg-white p-2 sm:grid-cols-2"><legend className="sr-only">Coating and features, select all that apply</legend>{lensGroups.features.map(lens => <label key={lens} className="flex items-center gap-2 rounded px-2 py-1 text-sm text-slate-950 hover:bg-teal-50"><input type="checkbox" checked={Boolean(values.lensTypes?.includes(lens))} onChange={() => updateLens(lens, 'features')} className="h-4 w-4 accent-teal-700" />{lens}</label>)}</fieldset>
            </details>
          </section>
          <section className={panelClass} aria-label="Special Instructions"><h3 className={titleClass}>Special Instructions</h3><textarea aria-label="Special Instructions" rows={3} value={values.instructions || ''} onChange={event => onChange({ ...values, instructions: event.target.value })} className="min-h-[84px] w-full resize-y rounded-md border border-slate-400 bg-white p-2.5 text-sm text-slate-950 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /></section>
          <section className={panelClass} aria-label="Refractionist Name"><h3 className={titleClass}>Refractionist Name</h3><input aria-label="Refractionist Name" value={values.refractionist || ''} onChange={event => onChange({ ...values, refractionist: event.target.value })} placeholder={currentUser || 'Technician Name'} className={fieldClass} /></section>
        </div>
      </div>
      <footer className="flex flex-none flex-col-reverse gap-2 border-t border-slate-300 bg-white p-3 sm:flex-row sm:justify-end sm:px-5">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-400 bg-white px-6 text-sm font-semibold text-slate-950 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">Cancel</button>
        <button type="submit" disabled={!values.acc.re.dv.va.trim() || !values.acc.le.dv.va.trim()} className="min-h-11 rounded-lg bg-teal-700 px-6 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50">Complete Refraction &amp; Transfer</button>
      </footer>
    </form>
  </div>;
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

  const slipContent = lastSlip && <article className="mx-auto w-full max-w-[340px] bg-white p-4 font-sans text-black print:max-w-none print:p-2">
    <header className="mb-3 border-b border-dashed border-slate-400 pb-3 text-center"><img src={ORG_DETAILS.logo} alt="Hospital logo" className="mx-auto mb-2 h-12 w-12 rounded-full object-cover" /><h2 className="text-base font-black">{ORG_DETAILS.name}</h2><p className="text-[10px]">{ORG_DETAILS.address}</p><p className="text-[10px]">{ORG_DETAILS.contact}</p></header>
    <h3 className="mb-2 text-center text-sm font-black uppercase tracking-wide">Refraction Transfer Slip</h3>
    <div className="space-y-1 text-xs"><p><b>Patient:</b> {lastSlip.patient.name}</p><p><b>Patient ID (UHID):</b> {lastSlip.patient.id}</p><p><b>Age / Gender:</b> {lastSlip.patient.age} / {lastSlip.patient.gender}</p><p><b>Visit ID:</b> {lastSlip.visitId}</p><p><b>Token:</b> {tokenFor(lastSlip.patient)}</p><p><b>Date &amp; Time:</b> {new Date(lastSlip.at).toLocaleString()}</p><p><b>AR OD:</b> {lastSlip.values.ar?.re.sph} / {lastSlip.values.ar?.re.cyl} / {lastSlip.values.ar?.re.axis}</p><p><b>AR OS:</b> {lastSlip.values.ar?.le.sph} / {lastSlip.values.ar?.le.cyl} / {lastSlip.values.ar?.le.axis}</p><p><b>Distance OD:</b> {lastSlip.values.acc.re.dv.sph} / {lastSlip.values.acc.re.dv.cyl} / {lastSlip.values.acc.re.dv.axis} · VA {lastSlip.values.acc.re.dv.va}</p><p><b>Distance OS:</b> {lastSlip.values.acc.le.dv.sph} / {lastSlip.values.acc.le.dv.cyl} / {lastSlip.values.acc.le.dv.axis} · VA {lastSlip.values.acc.le.dv.va}</p><p><b>Near ADD OD / OS:</b> {lastSlip.values.acc.re.add.sph} ({lastSlip.values.acc.re.add.va}) / {lastSlip.values.acc.le.add.sph} ({lastSlip.values.acc.le.add.va})</p><p><b>From Room:</b> {lastSlip.sourceRoom}</p></div>
    <section className="my-3 border-y-2 border-slate-900 py-3 text-center"><p className="text-[10px] font-bold uppercase tracking-widest">Proceed to Room</p><p className="text-4xl font-black leading-tight">{lastSlip.destinationRoom}</p><p className="text-sm font-bold">{lastSlip.destinationName}</p></section>
    <p className="text-xs"><b>Assigned Doctor:</b> {lastSlip.patient.assignedDoctor || 'To be assigned'}</p><p className="mt-1 text-xs"><b>Processed By:</b> {lastSlip.processedBy}</p>
    <footer className="mt-3 border-t border-dashed border-slate-400 pt-2 text-center text-[10px]">Please proceed to your assigned room.</footer>
  </article>;

  return <main className="space-y-5 p-5">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" style={{ backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.78), rgba(255,255,255,0.68)), url('/ipd-ward-background.png')", backgroundPosition: 'center 42%', backgroundSize: 'cover' }}>
      <div><div className="flex items-center gap-2 text-teal-700"><Glasses size={20} /><span className="text-xs font-bold uppercase tracking-widest">Patient Flow / Refraction</span></div><h1 className="mt-1 text-2xl font-black text-black">Refraction Room Management</h1><p className="mt-1 text-sm text-black">Refraction queues assigned after billing using round-robin allocation</p></div>
      <div className="rounded-xl bg-teal-50 px-4 py-3 text-right"><div className="text-xs font-bold uppercase text-teal-700">{enabledRooms.length} active room{enabledRooms.length === 1 ? '' : 's'}</div><div className="mt-1 text-sm text-black">{queue.length} patients in refraction queues</div></div>
    </header>
    {notice && <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-teal-100 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800"><span>{notice}</span>{lastSlip && <button onClick={() => setShowPrint(true)} className="inline-flex items-center gap-1 font-bold underline"><Printer size={14} /> Reprint Slip</button>}<button onClick={() => setNotice('')} className="ml-auto underline">Dismiss</button></div>}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">{refractionRooms.map(room => {
        const active = room.roomNumber === (selectedRoom?.roomNumber || activeRoom);
        const count = roomQueue(room.roomNumber).length;
        return <button key={room.id} onClick={() => setActiveRoom(room.roomNumber)} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${active ? 'bg-teal-700 text-white' : 'border border-slate-200 text-black'} ${room.isActive === false ? 'opacity-50' : ''}`}><Glasses size={15} /> Room {room.roomNumber}<span className="rounded-full bg-white/20 px-2">{count}</span>{room.isActive === false && <span className="text-[10px]">Disabled</span>}</button>;
      })}{refractionRooms.length === 0 && <p className="p-3 text-sm text-amber-700">No refraction rooms are configured in Room Master.</p>}
        <label className="relative ml-auto"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-black" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, ID or token" className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500" /></label>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1080px] text-left"><thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-black"><tr>{['Token', 'Patient ID', 'Patient Name', 'Age / Gender', 'Waiting Time', 'Assigned Room', 'Queue Status', 'Actions'].map(title => <th key={title} className="px-4 py-3 font-bold">{title}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{visibleQueue.map(patient => <tr key={patient.id} className="text-sm"><td className="px-4 py-3 font-bold text-teal-700">{tokenFor(patient)}</td><td className="px-4 py-3 text-black">{patient.id}</td><td className="px-4 py-3 font-bold text-black">{patient.name}</td><td className="px-4 py-3 text-black">{patient.age} · {patient.gender}</td><td className="px-4 py-3 text-black"><span className="inline-flex items-center gap-1"><Clock3 size={13} />{waitingTime(queueStart(patient), now)}</span></td><td className="px-4 py-3 font-semibold text-black">Room {patient.refractionRoom || patient.currentRoom || patient.assignedRoom || '—'}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${noteStatus(patient) === 'In Progress' ? 'bg-blue-100 text-blue-800' : noteStatus(patient) === 'Called' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>{noteStatus(patient)}</span></td><td className="px-4 py-3"><div className="flex gap-2">{noteStatus(patient) === 'Waiting' && <button disabled={!canEdit} onClick={() => callPatient(patient)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-black disabled:opacity-40"><Phone size={13} /> Call</button>}<button disabled={!canEdit || selectedRoom?.isActive === false} onClick={() => startRefraction(patient)} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"><Eye size={13} /> {noteStatus(patient) === 'In Progress' ? 'Continue' : 'Start Refraction'}</button></div></td></tr>)}{visibleQueue.length === 0 && <tr><td colSpan={8} className="p-12 text-center"><Users size={26} className="mx-auto text-black" /><p className="mt-2 text-sm font-bold text-black">No patients in Room {selectedRoom?.roomNumber || '—'} queue</p><p className="mt-1 text-xs text-black">Patients are allocated after refraction billing is completed.</p></td></tr>}</tbody></table></div>
    </section>
    <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900"><Stethoscope size={18} /><p><strong>Patient flow:</strong> Billing allocates the next enabled refraction room through the existing round-robin rule. Saved refraction values appear in the Medical Records &amp; Clinical Hub.</p><ArrowRight size={17} className="ml-auto" /></div>
    {selected && <RefractionEditor patient={selected} values={values} currentUser={currentUser || ""} onCancel={() => setSelected(null)} onSubmit={openDestinationPicker} onChange={setValues} />}
    {showDestination && selected && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="destination-title" className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><header className="border-b border-slate-100 p-5"><h2 id="destination-title" className="text-xl font-black text-black">Select destination room</h2><p className="mt-1 text-sm text-black">Choose an enabled room for {selected.name}.</p><label className="relative mt-4 block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-black" /><input autoFocus value={destinationSearch} onChange={event => setDestinationSearch(event.target.value)} placeholder="Search by room or category" className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500" /></label></header><div className="flex-1 space-y-4 overflow-y-auto p-5">{(Object.entries(groupedDestinations) as [string, typeof destinations][]).map(([category, categoryRooms]) => <section key={category}><h3 className="mb-2 text-xs font-black uppercase tracking-wider text-black">{category}</h3><div className="grid gap-2 sm:grid-cols-2">{categoryRooms.map(room => <button key={room.id} type="button" onClick={() => setDestination(room)} className={`flex items-center justify-between rounded-xl border p-3 text-left ${destination?.id === room.id ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600' : 'border-slate-200 hover:border-teal-300'}`}><span><span className="block text-sm font-bold text-black">Room {room.roomNumber}</span><span className="block text-xs text-black">{room.name}</span></span><span className="text-xs text-black">{room.currentLoad} queued</span></button>)}</div></section>)}{Object.keys(groupedDestinations).length === 0 && <p className="py-10 text-center text-sm text-black">No enabled rooms match this search.</p>}</div><footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"><button onClick={() => setShowDestination(false)} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-black">Back</button><div className="flex flex-col gap-2 sm:flex-row"><button disabled={!destination} onClick={() => completeTransfer(false)} className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Complete &amp; Transfer</button><button disabled={!destination} onClick={() => completeTransfer(true)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Printer size={15} /> Complete, Transfer &amp; Print</button></div></footer></section></div>}
    {lastSlip && <><div id="printable-slip" className="hidden print:block">{slipContent}</div><PrintSettingsModal isOpen={showPrint} onClose={() => setShowPrint(false)} previewContent={slipContent} defaultPaperSize="80mm" defaultOrientation="Portrait" documentTitle={`Refraction Transfer Slip - ${lastSlip.patient.name} - ${lastSlip.patient.id}`} /></>}
  </main>;
};

export default RefractionRoomManagement;
