import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Download, FileSpreadsheet, Plus, Printer, Save, Search, UserPlus, Users } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import type { Campaign, Patient } from '../types';

const MODULES = {
  opd: { label: 'OPD (Cataract and RE)', fields: ['Sl', 'Date', 'Outreach Camp/Hospital Details', "Patient's Name", 'Contact/Mobile Number', 'Date of Birth', 'Age', 'Gender (Female/Male/TG)', "Patients Address (Village/Upazilla, District)", 'WGQ Response 1', 'WGQ Response 2', 'WGQ Response 3', 'WGQ Response 4', 'WGQ Response 5', 'WGQ Response 6', 'Disability (Yes/No)', 'Ethnic Community (Yes/No)', 'Tea Plantation Worker (Yes/No)', 'Other Marginalized Community (Mention)', 'Findings', 'sss', 'Defracted Persons(Refraction)'] },
  surgery: { label: 'Surgery', fields: ['S/N', 'Pt Cpde', 'Date', "Patient's Name", 'Age', 'Gender (M/F/O)', 'NID', 'Mobile Number', 'Address', 'Biometry', 'Surgery location Hospital/Outreach', 'Pre-Op Visual Acuity (UCVA): RE', 'Pre-Op Visual Acuity (UCVA): LE', 'Pre-Op Visual Acuity (BCVA): RE', 'Pre-Op Visual Acuity (BCVA): LE', 'Pre-Operative Complications', 'Eye operated (LE/RE)', 'Prescribed IOL Power', 'IOL Power used for', 'Surgical Technique Used', 'Surgeon Experience', 'Surgical complication Intraoperative', 'Post operative (Day 1) VA (Presenting)', 'Post operative (Day 1) VA (Pin hole)', 'Surgical complication Postoperative', 'Post operative (Week 1-2) VA (Presenting)', 'Post operative (Week 1-2) VA (Pin hole)', 'Post operative (Week 4-6) (Surgical Related) VA Presenting', 'Post operative (Week 4-6) (Surgical Related) VA BCVA', 'Reason for poor outcome (surgical related)', 'Disability', 'Marginalized community', 'Tea plantation worker', 'Remarks'] },
  re: { label: 'RE', fields: ['S/N', 'Date', "Patient's Name", 'Age', 'Gender', 'NID', 'Mobile Number', 'Village/Locality', 'Upazilla', 'District', 'EYE (L/R/BE)', 'Pre VA', 'Best corrected vision', 'Disability (Yes/No)', 'Marginalized community', 'Tea plantation worker', 'Ethnic Community (Yes/No)'] },
  dcr: { label: 'DCR & DC SURGERY', fields: ['S/N', 'Pt Cpde', 'Date', "Patient's Name", 'Age', 'Gender', 'NID', 'Mobile Number', 'Village/Locality', 'Upazilla', 'District', 'Diabetic level (mol/l)', 'BP', 'Biometry', 'EYE (L/R/BE)', 'Pre VA', 'Discharge/PO VA', '2nd PO VA', 'Disability', 'Marginalized community', 'Tea plantation worker', 'Name of Surgeon', 'Remarks'] },
  medicine: { label: 'Disable Patient Medicine', fields: ['S/N', 'Pt Cpde', 'Date', 'Name', 'Age', 'Gender', 'NID', 'Mobile Number', 'Village/Locality', 'Upazilla', 'District', 'Diabetic level', 'BP'] },
  retina: { label: 'Retina Injection & Ledger', fields: ['S/N', 'Pt Cpde', 'Date', "Patient's Name", 'Age', 'Gender', 'NID', 'Mobile Number', 'Village/Locality', 'Upazilla', 'District', 'Diabetic level (mol/l)', 'BP', 'Biometry', 'EYE (L/R/BE)', 'Pre VA', 'Discharge/PO VA', '2nd PO VA', 'Disability', 'Marginalized community', 'Tea plantation worker', 'Name of Surgeon', 'Remarks'] }
} as const;

type ModuleKey = keyof typeof MODULES;
type FHFRecord = { id: string; campaignId: string; patientId: string; visitId: string; module: ModuleKey; values: Record<string, string>; updatedAt: string };
const STORAGE_KEY = 'vce_camp_fhf_records_v1';
const nextCampPatientId = (patients: Patient[]) => {
  let max = Number.parseInt(localStorage.getItem('vce_pid_seq6') || '0', 10) || 0;
  patients.forEach(patient => {
    const match = patient.id.match(/^PID-0*(\d+)$/i);
    if (match) max = Math.max(max, Number.parseInt(match[1], 10) || 0);
  });
  const id = `PID-${String(max + 1).padStart(6, '0')}`;
  localStorage.setItem('vce_pid_seq6', String(max + 1));
  return id;
};
const readRecords = (): FHFRecord[] => {
  try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(value) ? value : []; }
  catch { return []; }
};

const CampMISPanel: React.FC<{ campaigns: Campaign[]; patients: Patient[]; view: 'entry' | 'report' }> = ({ campaigns, patients, view }) => {
  const { addPatient } = useData();
  const { activeBranchId } = useAuth();
  const location = useLocation();
  const saveLock = useRef(false);
  const [records, setRecords] = useState<FHFRecord[]>(readRecords);
  const [campaignId, setCampaignId] = useState(() => {
    const requestedId = new URLSearchParams(location.search).get('campaignId');
    const rememberedId = localStorage.getItem('vce_camp_mis_selected_camp');
    return campaigns.find(camp => camp.id === requestedId)?.id || campaigns.find(camp => camp.id === rememberedId)?.id || campaigns[0]?.id || '';
  });
  const [module, setModule] = useState<ModuleKey>('opd');
  const [patientSearch, setPatientSearch] = useState('');
  const [patientId, setPatientId] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [entryMode, setEntryMode] = useState<'new' | 'existing'>('new');
  const [newPatient, setNewPatient] = useState({ name: '', age: '', gender: '', contact: '', address: '' });

  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); } catch (error) { console.error('Could not save camp FHF records:', error); } }, [records]);
  useEffect(() => { if (campaignId) localStorage.setItem('vce_camp_mis_selected_camp', campaignId); }, [campaignId]);
  const patientsInCamp = useMemo(() => patients.filter(p => p.campaignId === campaignId).filter(p => `${p.name} ${p.id} ${p.opdVisitId || ''}`.toLowerCase().includes(patientSearch.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)), [patients, campaignId, patientSearch]);
  const selectedPatient = patients.find(p => p.id === patientId);
  const reportRecords = useMemo(() => records.filter(r => r.campaignId === campaignId), [records, campaignId]);
  const campName = campaigns.find(c => c.id === campaignId)?.name || campaignId;
  const moduleCounts = useMemo(() => Object.keys(MODULES).map(key => ({ key: key as ModuleKey, label: MODULES[key as ModuleKey].label, count: reportRecords.filter(r => r.module === key).length })), [reportRecords]);
  const opdRecords = reportRecords.filter(r => r.module === 'opd');
  const screeningCounts = {
    screened: opdRecords.length,
    cataract: opdRecords.filter(r => /cataract/i.test(`${r.values.Findings || ''} ${r.values.sss || ''}`)).length,
    refracted: opdRecords.filter(r => /yes|done|complete|refraction/i.test(r.values['Defracted Persons(Refraction)'] || '')).length,
    disability: opdRecords.filter(r => /yes|true/i.test(r.values['Disability (Yes/No)'] || '')).length,
    ethnic: opdRecords.filter(r => /yes|true/i.test(r.values['Ethnic Community (Yes/No)'] || '')).length,
    tea: opdRecords.filter(r => /yes|true/i.test(r.values['Tea Plantation Worker (Yes/No)'] || '')).length
  };
  const demographicRecords = opdRecords.map(record => {
    const patient = patients.find(item => item.id === record.patientId);
    const parsedAge = Number(record.values.Age || patient?.age || 0);
    return { gender: record.values['Gender (Female/Male/TG)'] || patient?.gender || '', age: Number.isFinite(parsedAge) ? parsedAge : 0 };
  });
  const ageGroups = {
    '0–14': demographicRecords.filter(item => item.age >= 0 && item.age <= 14).length,
    '15–49': demographicRecords.filter(item => item.age >= 15 && item.age <= 49).length,
    '50+': demographicRecords.filter(item => item.age >= 50).length
  };
  const genderCounts = {
    Female: demographicRecords.filter(item => /female|^f$/i.test(item.gender)).length,
    Male: demographicRecords.filter(item => /male|^m$/i.test(item.gender)).length,
    Other: demographicRecords.filter(item => /tg|transgender|other/i.test(item.gender)).length
  };
  const vaRecords = reportRecords.filter(record => record.module === 're');
  const vaGroups = { 'Poor (<6/60)': 0, 'Borderline (6/12–6/60)': 0, 'Good (6/6–6/12)': 0 };
  vaRecords.forEach(record => {
    const va = record.values['Best corrected vision'] || record.values['Pre VA'] || '';
    const denominator = Number(va.match(/6\s*\/\s*(\d+)/)?.[1]);
    if (!denominator) return;
    if (denominator > 60) vaGroups['Poor (<6/60)'] += 1;
    else if (denominator >= 12) vaGroups['Borderline (6/12–6/60)'] += 1;
    else if (denominator >= 6) vaGroups['Good (6/6–6/12)'] += 1;
  });
  const freshValues = (patient?: Patient) => ({
    "Patient's Name": patient?.name || '', 'Name': patient?.name || '', 'Pt Cpde': patient?.id || '', 'Patient ID': patient?.id || '',
    'Contact/Mobile Number': patient?.contact || '', 'Mobile Number': patient?.contact || '', 'Age': patient?.age ? String(patient.age) : '',
    'Gender (Female/Male/TG)': patient?.gender || '', 'Gender (M/F/O)': patient?.gender === 'Male' ? 'M' : patient?.gender === 'Female' ? 'F' : patient?.gender ? 'O' : '',
    'Gender': patient?.gender || '', Date: new Date().toISOString().slice(0, 10), 'S/N': String(reportRecords.length + 1), Sl: String(reportRecords.length + 1)
  });
  useEffect(() => {
    const requestedCampaignId = new URLSearchParams(location.search).get('campaignId');
    if (requestedCampaignId && campaigns.some(camp => camp.id === requestedCampaignId)) setCampaignId(requestedCampaignId);
  }, [location.search, campaigns]);
  useEffect(() => {
    const returnedPatientId = location.state?.campaignPatientId as string | undefined;
    if (!returnedPatientId) return;
    const patient = patients.find(item => item.id === returnedPatientId);
    if (!patient) return;
    setCampaignId(patient.campaignId || campaigns[0]?.id || '');
    setPatientId(patient.id);
    setModule('opd');
    setValues(freshValues(patient));
    setEditingId(null);
  }, [location.state?.campaignPatientId, patients]);
  useEffect(() => {
    if (view !== 'entry') return;
    const requestedRecordId = new URLSearchParams(location.search).get('recordId');
    const record = requestedRecordId ? records.find(item => item.id === requestedRecordId) : undefined;
    if (!record) return;
    setCampaignId(record.campaignId);
    setModule(record.module);
    setPatientId(record.patientId);
    setEntryMode('existing');
    setValues(record.values);
    setEditingId(record.id);
    setMessage('Editing the saved FHF record.');
  }, [location.search, records, view]);
  const choosePatient = (id: string) => { const patient = patients.find(p => p.id === id); setEntryMode('existing'); setPatientId(id); setEditingId(null); setValues(freshValues(patient)); setMessage(''); };
  const startNew = () => { setEntryMode('new'); setPatientId(''); setEditingId(null); setValues({}); setNewPatient({ name: '', age: '', gender: '', contact: '', address: '' }); setMessage(''); };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (saveLock.current) return;
    if (!campaignId) { setMessage('Select a camp before saving.'); return; }
    let patientForRecord = selectedPatient;
    if (entryMode === 'new') {
      const name = newPatient.name.trim();
      const age = Number.parseInt(newPatient.age, 10);
      if (!name || !Number.isFinite(age) || age < 0 || !newPatient.gender) {
        setMessage('Enter the patient name, a valid age, and gender to register this camp patient.');
        return;
      }
      const id = nextCampPatientId(patients);
      const today = new Date().toISOString().slice(0, 10);
      patientForRecord = {
        id, branchId: activeBranchId && activeBranchId !== 'consolidated' ? activeBranchId : 'BR001',
        name, age, gender: newPatient.gender as Patient['gender'], contact: newPatient.contact.trim(),
        lastVisit: today, diagnosis: 'Camp screening', status: 'Camp', paymentCategory: 'Free',
        speciality: 'Ophthalmology', patientType: 'Camp Patient', allocation: 'Outreach Camp', mrLocation: 'Camp FHF',
        nextOfKin: '', village: newPatient.address.trim(), postOffice: '', postCode: '', upazilla: '', district: '', state: '', country: 'Bangladesh',
        remarks: '', registrationFee: 0, campaignId
      };
      addPatient(patientForRecord);
      setPatientId(id);
      setEntryMode('existing');
      setValues(previous => ({ ...previous, "Patient's Name": name, Name: name, 'Pt Cpde': id, 'Patient ID': id, Age: String(age), 'Gender (Female/Male/TG)': patientForRecord?.gender || '', Gender: patientForRecord?.gender || '', 'Contact/Mobile Number': patientForRecord?.contact || '', 'Mobile Number': patientForRecord?.contact || '' }));
    }
    if (!patientForRecord) { setMessage('Select a camp patient or enter the new patient details.'); return; }
    saveLock.current = true;
    const visitId = patientForRecord.opdVisitId || patientForRecord.tokenNumber || `CAMP-${campaignId}-${patientForRecord.id}`;
    const id = editingId || `${campaignId}:${visitId}:${module}`;
    const recordValues = entryMode === 'new' ? {
      ...values,
      "Patient's Name": patientForRecord.name,
      Name: patientForRecord.name,
      'Pt Cpde': patientForRecord.id,
      'Patient ID': patientForRecord.id,
      Age: String(patientForRecord.age),
      'Gender (Female/Male/TG)': patientForRecord.gender,
      Gender: patientForRecord.gender,
      'Contact/Mobile Number': patientForRecord.contact,
      'Mobile Number': patientForRecord.contact,
      'Patients Address (Village/Upazilla, District)': patientForRecord.village
    } : values;
    const next: FHFRecord = { id, campaignId, patientId: patientForRecord.id, visitId, module, values: recordValues, updatedAt: new Date().toISOString() };
    setRecords(previous => {
      const index = previous.findIndex(record => record.id === id || (record.campaignId === campaignId && record.visitId === visitId && record.module === module));
      return index < 0 ? [next, ...previous] : previous.map((record, i) => i === index ? { ...record, ...next, id: record.id } : record);
    });
    setEditingId(id); setMessage(`Camp patient ${patientForRecord.name} and FHF record saved. No hospital OPD visit or queue was created.`);
    window.setTimeout(() => { saveLock.current = false; }, 0);
  };
  const edit = (record: FHFRecord) => { setModule(record.module); setPatientId(record.patientId); setEntryMode('existing'); setValues(record.values); setEditingId(record.id); setMessage('Editing the saved FHF record.'); };
  const exportCSV = () => {
    const fieldHeaders = Object.entries(MODULES).flatMap(([key, item]) => item.fields.map(field => `${key} - ${field}`));
    const rows = reportRecords.map(record => {
      const patient = patients.find(p => p.id === record.patientId);
      return [campName, MODULES[record.module].label, record.patientId, patient?.name || '', record.visitId, ...fieldHeaders.map(header => {
        const prefix = `${record.module} - `;
        return header.startsWith(prefix) ? record.values[header.slice(prefix.length)] || '' : '';
      })];
    });
    const header = ['Camp', 'FHF Sheet', 'Patient ID', 'Patient Name', 'OPD Visit ID', ...fieldHeaders];
    const csv = [header, ...rows].map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `Camp-MIS-${campaignId || 'report'}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  const inputType = (field: string) => /date/i.test(field) ? 'date' : 'text';

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-100 bg-gradient-to-r from-teal-800 to-teal-700 p-5 text-white">
      <div><h2 className="flex items-center gap-2 text-xl font-black"><FileSpreadsheet size={22} /> {view === 'entry' ? 'Camp FHF Entry' : 'Camp MIS Report'}</h2><p className="mt-1 text-sm text-teal-50">{view === 'entry' ? 'Register camp patients and complete their FHF service entry. Hospital OPD registration is only needed if they later need hospital care.' : 'Review and print or export the saved FHF and camp MIS records.'}</p></div>
      <div className="flex flex-wrap gap-2">
        <Link to={`/campaigns/fhf-entry?campaignId=${encodeURIComponent(campaignId)}`} className={`inline-flex h-10 items-center rounded-lg px-4 text-sm font-bold ${view === 'entry' ? 'bg-white text-teal-800' : 'border border-white/70 bg-white/10 text-white hover:bg-white/20'}`}>FHF Entry</Link>
        <Link to={`/campaigns/mis-report?campaignId=${encodeURIComponent(campaignId)}`} className={`inline-flex h-10 items-center rounded-lg px-4 text-sm font-bold ${view === 'report' ? 'bg-white text-teal-800' : 'border border-white/70 bg-white/10 text-white hover:bg-white/20'}`}>MIS Report</Link>
        {view === 'report' && <>
          <label className="sr-only" htmlFor="camp-mis-report-camp">Select camp for report</label>
          <select id="camp-mis-report-camp" value={campaignId} onChange={e => setCampaignId(e.target.value)} className="h-10 max-w-64 rounded-lg border border-white/60 bg-white px-3 text-sm font-semibold text-teal-900"><option value="">Select camp</option>{campaigns.map(camp => <option key={camp.id} value={camp.id}>{camp.name}</option>)}</select>
          <button type="button" onClick={() => window.print()} disabled={!reportRecords.length} className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/70 bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-50"><Printer size={16} /> Print Report</button>
          <button type="button" onClick={exportCSV} disabled={!reportRecords.length} className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-teal-800 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} /> Export MIS CSV</button>
        </>}
      </div>
    </div>

    {view === 'report' && <>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
      {moduleCounts.map(item => <div key={item.key} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wide text-slate-600">{item.label}</p><p className="mt-1 text-2xl font-black text-teal-800">{item.count}</p><p className="text-xs text-slate-500">saved patient records</p></div>)}
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
      {[["OPD Screened", screeningCounts.screened], ['Cataract identified', screeningCounts.cataract], ['Refraction recorded', screeningCounts.refracted], ['Disability', screeningCounts.disability], ['Ethnic community', screeningCounts.ethnic], ['Tea plantation worker', screeningCounts.tea]].map(([label, count]) => <div key={String(label)} className="rounded-xl border border-teal-100 bg-teal-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-teal-900">{label}</p><p className="mt-1 text-2xl font-black text-teal-800">{count}</p></div>)}
    </div>
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-3">
      {[
        { title: 'OPD age breakdown', data: ageGroups },
        { title: 'OPD gender breakdown', data: genderCounts },
        { title: 'Best available VA group · RE records', data: vaGroups }
      ].map(group => <div key={group.title} className="rounded-xl bg-slate-50 p-4"><h3 className="mb-3 text-sm font-black text-slate-900">{group.title}</h3><div className="space-y-2">{Object.entries(group.data).map(([label, count]) => <div key={label} className="flex items-center justify-between gap-3 text-sm"><span className="text-slate-700">{label}</span><strong className="rounded-full bg-white px-3 py-1 text-teal-800 shadow-sm">{count}</strong></div>)}</div></div>)}
    </div>
    </>}

    {view === 'entry' && <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="min-w-56 flex-1 space-y-1 text-sm font-semibold text-slate-800">Camp<select required value={campaignId} onChange={e => { setCampaignId(e.target.value); startNew(); }} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal"><option value="">Select camp</option>{campaigns.map(c => <option key={c.id} value={c.id}>{c.name} · {c.location}</option>)}</select></label>
        <label className="min-w-56 flex-1 space-y-1 text-sm font-semibold text-slate-800">FHF sheet / service type<select value={module} onChange={e => { const next = e.target.value as ModuleKey; setModule(next); setValues(freshValues(selectedPatient)); setEditingId(null); setMessage(''); }} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal">{Object.entries(MODULES).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></label>
        <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 p-1 text-sm font-bold">
          <button type="button" onClick={startNew} className={`h-full rounded-md px-3 ${entryMode === 'new' ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-white'}`}><UserPlus size={15} className="mr-1 inline" />New camp patient</button>
          <button type="button" onClick={() => { setEntryMode('existing'); setMessage(''); }} className={`h-full rounded-md px-3 ${entryMode === 'existing' ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-white'}`}>Existing patient</button>
        </div>
        {entryMode === 'existing' && <>
          <label className="min-w-48 flex-1 space-y-1 text-sm font-semibold text-slate-800">Search camp patient<div className="relative"><Search size={16} className="absolute left-3 top-3 text-slate-500" /><input value={patientSearch} onChange={e => setPatientSearch(e.target.value)} placeholder="Name or patient ID" className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 font-normal" /></div></label>
          <label className="min-w-56 flex-[1.2] space-y-1 text-sm font-semibold text-slate-800">Registered camp patient<select required value={patientId} onChange={e => choosePatient(e.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal"><option value="">Select a patient from this camp</option>{patientsInCamp.map(p => <option key={p.id} value={p.id}>{p.name} · {p.id}</option>)}</select></label>
        </>}
      </div>
      {entryMode === 'new' && <div className="mb-4 grid gap-3 rounded-xl border border-teal-100 bg-teal-50/60 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="space-y-1 text-sm font-semibold text-slate-800 lg:col-span-2">Patient name <span className="text-rose-600">*</span><input autoComplete="name" required value={newPatient.name} onChange={e => { const name = e.target.value; setNewPatient(previous => ({ ...previous, name })); setValues(previous => ({ ...previous, "Patient's Name": name, Name: name })); }} placeholder="Enter full name" className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal" /></label>
        <label className="space-y-1 text-sm font-semibold text-slate-800">Age <span className="text-rose-600">*</span><input type="number" min="0" max="125" required value={newPatient.age} onChange={e => { const age = e.target.value; setNewPatient(previous => ({ ...previous, age })); setValues(previous => ({ ...previous, Age: age })); }} placeholder="Years" className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal" /></label>
        <label className="space-y-1 text-sm font-semibold text-slate-800">Gender <span className="text-rose-600">*</span><select required value={newPatient.gender} onChange={e => { const gender = e.target.value; setNewPatient(previous => ({ ...previous, gender })); setValues(previous => ({ ...previous, 'Gender (Female/Male/TG)': gender, 'Gender (M/F/O)': gender === 'Male' ? 'M' : gender === 'Female' ? 'F' : gender ? 'O' : '', Gender: gender })); }} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal"><option value="">Select gender</option><option>Female</option><option>Male</option><option>Other</option></select></label>
        <label className="space-y-1 text-sm font-semibold text-slate-800">Mobile number <span className="font-normal text-slate-500">(optional)</span><input type="tel" autoComplete="tel" value={newPatient.contact} onChange={e => { const contact = e.target.value; setNewPatient(previous => ({ ...previous, contact })); setValues(previous => ({ ...previous, 'Contact/Mobile Number': contact, 'Mobile Number': contact })); }} placeholder="Contact number" className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal" /></label>
        <label className="space-y-1 text-sm font-semibold text-slate-800 sm:col-span-2 lg:col-span-5">Village / address <span className="font-normal text-slate-500">(optional)</span><input autoComplete="street-address" value={newPatient.address} onChange={e => { const address = e.target.value; setNewPatient(previous => ({ ...previous, address })); setValues(previous => ({ ...previous, 'Patients Address (Village/Upazilla, District)': address, 'Address': address, 'Village/Locality': address })); }} placeholder="Camp location or patient address" className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal" /></label>
        <p className="text-xs text-slate-600 sm:col-span-2 lg:col-span-5">This creates a Camp patient record and FHF entry only. It does not assign an OPD token, VAT room, consultation room, or hospital queue.</p>
      </div>}
      {selectedPatient && <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 rounded-lg bg-teal-50 p-3 text-sm text-teal-950"><strong>{selectedPatient.name}</strong><span>Patient ID: {selectedPatient.id}</span><span>OPD Visit: {selectedPatient.opdVisitId || selectedPatient.tokenNumber || 'Not assigned'}</span><span>{selectedPatient.age} years · {selectedPatient.gender}</span></div>}
      <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-3"><Activity size={18} className="text-teal-700" /><h3 className="text-lg font-black text-slate-900">{MODULES[module].label} — FHF fields</h3><span className="text-xs text-slate-500">Use the same headings as the source workbook.</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {MODULES[module].fields.map((field, index) => <label key={`${module}-${field}-${index}`} className={`space-y-1 text-sm font-semibold text-slate-800 ${/address|remarks|complication|findings|community \(mention\)/i.test(field) ? 'sm:col-span-2' : ''}`}>
          <span>{field}</span>
          <input type={inputType(field)} value={values[field] || ''} onChange={e => setValues(previous => ({ ...previous, [field]: e.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
        </label>)}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3"><button type="submit" disabled={!campaignId || (entryMode === 'existing' && !selectedPatient)} className="inline-flex h-11 items-center gap-2 rounded-lg bg-teal-700 px-5 font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"><Save size={17} /> {editingId ? 'Save Changes' : entryMode === 'new' ? 'Register Camp Patient & Save FHF' : 'Save FHF Record'}</button><button type="button" onClick={startNew} className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-800"><Plus size={16} /> New Entry</button>{message && <span role="status" className="text-sm font-semibold text-teal-800">{message}</span>}</div>
    </form>}

    {view === 'report' && <style>{`@media print { @page { margin: 12mm; } body * { visibility: hidden !important; } #camp-mis-print, #camp-mis-print * { visibility: visible !important; } #camp-mis-print { position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; max-width: none !important; overflow: visible !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; color: #172b36 !important; background: #fff !important; } #camp-mis-print table { min-width: 0 !important; width: 100% !important; border-collapse: collapse !important; } #camp-mis-print th, #camp-mis-print td { border: 1px solid #cbd5e1 !important; padding: 7px !important; color: #172b36 !important; white-space: normal !important; overflow: visible !important; } #camp-mis-print thead { display: table-header-group; } #camp-mis-print tr { break-inside: avoid; } }`}</style>}
    {view === 'report' && <>
    <div id="camp-mis-print" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4"><div><p className="mb-1 hidden text-xs font-bold uppercase tracking-wider text-teal-800 print:block">Visionary Care HMS · Camp Report</p><h3 className="font-black text-slate-900">Saved Camp FHF / MIS records</h3><p className="text-sm text-slate-600">Camp: {campName || 'No camp selected'} · {reportRecords.length} patient-linked record(s) · Printed {new Date().toLocaleDateString()}</p></div><span className="rounded-full bg-teal-100 px-3 py-1 text-sm font-bold text-teal-900 print:hidden">Live totals above</span></div>
      {reportRecords.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-700"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Patient / ID</th><th className="px-4 py-3">Visit</th><th className="px-4 py-3">FHF Sheet</th><th className="px-4 py-3">Key details</th><th className="px-4 py-3">Action</th></tr></thead><tbody className="divide-y divide-slate-100">{reportRecords.map(record => { const patient = patients.find(p => p.id === record.patientId); return <tr key={record.id} className="hover:bg-teal-50/40"><td className="whitespace-nowrap px-4 py-3">{record.values.Date || '—'}</td><td className="px-4 py-3"><strong>{patient?.name || 'Patient not found'}</strong><div className="text-xs text-slate-600">{record.patientId}</div></td><td className="px-4 py-3">{record.visitId}</td><td className="px-4 py-3">{MODULES[record.module].label}</td><td className="max-w-lg truncate px-4 py-3">{Object.entries(record.values).filter(([key, value]) => value && !['Date', 'S/N', 'Sl', "Patient's Name", 'Name', 'Pt Cpde'].includes(key)).slice(0, 4).map(([key, value]) => `${key}: ${value}`).join(' · ') || '—'}</td><td className="px-4 py-3"><Link to={`/campaigns/fhf-entry?campaignId=${encodeURIComponent(campaignId)}&recordId=${encodeURIComponent(record.id)}`} className="font-bold text-teal-800 underline underline-offset-2">Edit</Link></td></tr>; })}</tbody></table></div> : <div className="px-5 py-12 text-center text-slate-600"><Users size={28} className="mx-auto mb-2 text-slate-400" /><p className="font-semibold">No Camp FHF records yet</p><p className="text-sm">Register a patient directly here while entering their FHF data. Hospital OPD registration is only needed if they later require hospital care.</p></div>}
    </div>
    </>}
  </section>;
};

export default CampMISPanel;
