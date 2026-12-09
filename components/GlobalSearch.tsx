import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  Users,
  Calendar,
  FileText,
  Stethoscope,
  Briefcase,
  DoorOpen,
  Receipt,
  DollarSign,
  FlaskConical,
  Pill,
  Glasses,
  Scissors,
  Bed,
  Tent,
  Compass,
  BarChart3,
  Settings,
  ArrowRight,
  CheckCircle,
  Clock,
  ExternalLink,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { UserRole } from '../types';

export interface SearchResultItem {
  id: string;
  category: string;
  categoryKey: string;
  title: string;
  subtitle: string;
  metadata?: string;
  badge?: string;
  badgeColor?: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  iconBg: string;
  iconColor: string;
  path: string;
  state?: Record<string, any>;
  score?: number;
}

const CATEGORY_DEFINITIONS = [
  { key: 'all', label: 'All' },
  { key: 'patients', label: 'Patients' },
  { key: 'appointments', label: 'Appointments' },
  { key: 'clinical', label: 'Clinical Records' },
  { key: 'staff', label: 'Doctors & Staff' },
  { key: 'rooms', label: 'Rooms & Queues' },
  { key: 'billing', label: 'Billing & POS' },
  { key: 'finance', label: 'Financial Ledger' },
  { key: 'investigations', label: 'Investigations' },
  { key: 'pharmacy', label: 'Pharmacy & Optical' },
  { key: 'surgery', label: 'Surgery & OT' },
  { key: 'ipd', label: 'IPD & Beds' },
  { key: 'camps', label: 'Eye Camps' },
  { key: 'modules', label: 'Modules & Menus' },
  { key: 'reports', label: 'Reports' },
  { key: 'config', label: 'Configuration' }
];

export const GlobalSearch: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const { role, activeBranchId } = useAuth();
  const {
    patients,
    appointments,
    prescriptions,
    employees,
    rooms,
    invoices,
    finance,
    labTests,
    labTestDefinitions,
    inventory,
    surgeries,
    admissions,
    beds,
    campaigns,
    hasPermission
  } = useData();

  // Role authorization helper
  const isModuleAuthorized = useCallback(
    (moduleName: string): boolean => {
      if (role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN) return true;
      return hasPermission(moduleName, 'view') || hasPermission(moduleName, 'list');
    },
    [role, hasPermission]
  );

  // Keyboard navigation & global Ctrl + K shortcut
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Ctrl + K or Cmd + K to focus search
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K') && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(true);
        setTimeout(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        }, 10);
        return;
      }

      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        inputRef.current?.blur();
        return;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown, true);
    };
  }, [isOpen]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Build searchable index from authorized modules
  const rawIndex = useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = [];

    // 1. Patients
    if (isModuleAuthorized('Patient List') || isModuleAuthorized('Patient Registration')) {
      patients.forEach(p => {
        items.push({
          id: `patient-${p.id}`,
          category: 'Patients',
          categoryKey: 'patients',
          title: p.name,
          subtitle: `${p.id} • ${p.age}Y/${p.gender} • Ph: ${p.contact || 'N/A'}`,
          metadata: `Doctor: ${p.assignedDoctor || 'General'} • Room: ${p.currentRoom || p.assignedRoom || 'Queue'} • Diag: ${p.diagnosis || 'General Examination'}`,
          badge: p.status,
          badgeColor: p.status === 'OPD' ? 'bg-teal-50 text-teal-700' : p.status === 'IPD' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-black',
          icon: Users,
          iconBg: 'bg-blue-50',
          iconColor: 'text-blue-600',
          path: '/patients',
          state: { selectedPatientId: p.id, search: p.id }
        });
      });
    }

    // 2. Appointments
    if (isModuleAuthorized('Appointments')) {
      appointments.forEach(a => {
        items.push({
          id: `appt-${a.id}`,
          category: 'Appointments',
          categoryKey: 'appointments',
          title: `${a.patientName} (${a.id})`,
          subtitle: `Dr. ${a.doctorName} • Date: ${a.date} at ${a.time}`,
          metadata: `Type: ${a.type} • Patient ID: ${a.patientId}`,
          badge: a.type,
          badgeColor: 'bg-emerald-50 text-emerald-700',
          icon: Calendar,
          iconBg: 'bg-emerald-50',
          iconColor: 'text-emerald-600',
          path: '/appointments',
          state: { search: a.id }
        });
      });
    }

    // 3. Clinical Records & Prescriptions
    if (isModuleAuthorized('EMR (Medical Records)') || isModuleAuthorized('E-Prescription')) {
      prescriptions.forEach(rx => {
        items.push({
          id: `rx-${rx.id}`,
          category: 'Clinical Records',
          categoryKey: 'clinical',
          title: `Rx: ${rx.patientName} (${rx.rxNumber || rx.id})`,
          subtitle: `Prescribed by Dr. ${rx.doctorName} • Date: ${rx.date}`,
          metadata: `Diagnosis: ${rx.diagnosis || 'Clinical Consult'} • Meds: ${(rx.medicines || []).map(m => m.name).join(', ')}`,
          badge: 'Prescription',
          badgeColor: 'bg-cyan-50 text-cyan-700',
          icon: FileText,
          iconBg: 'bg-cyan-50',
          iconColor: 'text-cyan-700',
          path: '/e-prescription',
          state: { rxId: rx.id }
        });
      });
    }

    // 4. Doctors & Staff
    if (isModuleAuthorized('HR & Staff')) {
      employees.forEach(emp => {
        items.push({
          id: `emp-${emp.id}`,
          category: 'Doctors & Staff',
          categoryKey: 'staff',
          title: emp.name,
          subtitle: `${emp.role} • Dept: ${emp.department || 'Ophthalmology'} • ID: ${emp.id}`,
          metadata: `Ph: ${emp.phone || 'N/A'} • Email: ${emp.email || 'N/A'}`,
          badge: emp.role,
          badgeColor: 'bg-teal-50 text-teal-800',
          icon: Briefcase,
          iconBg: 'bg-teal-50',
          iconColor: 'text-teal-700',
          path: '/hr',
          state: { search: emp.name }
        });
      });
    }

    // 5. Rooms & Queues
    if (isModuleAuthorized('OPD Queue')) {
      rooms.forEach(r => {
        items.push({
          id: `room-${r.id}`,
          category: 'Rooms & Queues',
          categoryKey: 'rooms',
          title: `Room ${r.roomNumber || r.number}: ${r.name}`,
          subtitle: `Type: ${r.type} • Category: ${r.category || 'General Consultation'}`,
          metadata: `Current Load: ${r.currentLoad || 0} waiting • Status: ${r.isActive !== false ? 'Active' : 'Maintenance'}`,
          badge: `Room ${r.roomNumber || r.number}`,
          badgeColor: 'bg-amber-50 text-amber-800',
          icon: DoorOpen,
          iconBg: 'bg-amber-50',
          iconColor: 'text-amber-700',
          path: '/opd',
          state: { stage: r.type }
        });
      });
    }

    // 6. Billing & POS
    if (isModuleAuthorized('Billing & POS')) {
      invoices.forEach(inv => {
        items.push({
          id: `inv-${inv.id}`,
          category: 'Billing & POS',
          categoryKey: 'billing',
          title: `Invoice #${inv.id} – ${inv.patientName}`,
          subtitle: `Amount: ৳ ${(inv.total || inv.grandTotal || 0).toLocaleString()} • Dept: ${inv.department}`,
          metadata: `Date: ${inv.date} • Ph: ${inv.patientContact || 'N/A'}`,
          badge: inv.status || 'Paid',
          badgeColor: inv.status === 'Paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
          icon: Receipt,
          iconBg: 'bg-emerald-50',
          iconColor: 'text-emerald-700',
          path: '/billing',
          state: { invoiceId: inv.id }
        });
      });
    }

    // 7. Financial Ledger
    if (isModuleAuthorized('Financial Ledger')) {
      finance.forEach(f => {
        items.push({
          id: `fin-${f.id}`,
          category: 'Financial Ledger',
          categoryKey: 'finance',
          title: `Voucher: ${f.description || f.category}`,
          subtitle: `৳ ${f.amount.toLocaleString()} • Category: ${f.category} • Method: ${f.method || 'Cash'}`,
          metadata: `Date: ${f.date} • ID: ${f.id}`,
          badge: f.category,
          badgeColor: f.category === 'Income' ? 'bg-green-50 text-green-700' : 'bg-rose-50 text-rose-700',
          icon: DollarSign,
          iconBg: 'bg-green-50',
          iconColor: 'text-green-700',
          path: '/finance',
          state: { search: f.id }
        });
      });
    }

    // 8. Investigations
    if (isModuleAuthorized('Lab & Diagnostics')) {
      labTests.forEach(test => {
        items.push({
          id: `test-${test.id}`,
          category: 'Investigations',
          categoryKey: 'investigations',
          title: `${test.testName} – ${test.patientName}`,
          subtitle: `ID: ${test.id} • Status: ${test.status} • Date: ${test.date}`,
          metadata: `Result: ${test.result || 'Pending evaluation'}`,
          badge: test.status,
          badgeColor: test.status === 'Completed' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700',
          icon: FlaskConical,
          iconBg: 'bg-indigo-50',
          iconColor: 'text-indigo-700',
          path: '/lab',
          state: { search: test.id }
        });
      });
      labTestDefinitions.forEach(def => {
        items.push({
          id: `def-${def.id}`,
          category: 'Investigations',
          categoryKey: 'investigations',
          title: `Test Def: ${def.name} (${def.code})`,
          subtitle: `Dept: ${def.dept} • Rate: ৳ ${def.price}`,
          metadata: `Normal Range: ${def.normalRange || 'Standard'}`,
          badge: def.code,
          badgeColor: 'bg-slate-100 text-black',
          icon: FlaskConical,
          iconBg: 'bg-indigo-50',
          iconColor: 'text-indigo-700',
          path: '/lab',
          state: { tab: 'master', search: def.code }
        });
      });
    }

    // 9. Pharmacy & Optical
    if (isModuleAuthorized('Pharmacy & Optical')) {
      inventory.forEach(item => {
        items.push({
          id: `item-${item.id}`,
          category: 'Pharmacy & Optical',
          categoryKey: 'pharmacy',
          title: item.name,
          subtitle: `SKU/Code: ${item.sku || item.id} • Cat: ${item.category || item.categoryId}`,
          metadata: `Stock: ${item.totalStock || item.currentStock || 0} in units • Rate: ৳ ${item.salesRate || item.unitPrice || 0}`,
          badge: (item.totalStock || 0) <= (item.reorderLevel || 10) ? 'Low Stock' : 'In Stock',
          badgeColor: (item.totalStock || 0) <= (item.reorderLevel || 10) ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700',
          icon: item.category?.toLowerCase().includes('optical') || item.name.toLowerCase().includes('lens') ? Glasses : Pill,
          iconBg: 'bg-purple-50',
          iconColor: 'text-purple-700',
          path: '/pharmacy',
          state: { search: item.name }
        });
      });
    }

    // 10. Surgery & OT
    if (isModuleAuthorized('OT & Surgeries')) {
      surgeries.forEach(s => {
        items.push({
          id: `surg-${s.id}`,
          category: 'Surgery & OT',
          categoryKey: 'surgery',
          title: `${s.procedure} – ${s.patientName}`,
          subtitle: `Surgeon: Dr. ${s.surgeon} • Suite: ${s.theater} • Date: ${s.date}`,
          metadata: `Surgery ID: ${s.id} • Status: ${s.status}`,
          badge: s.status,
          badgeColor: 'bg-rose-50 text-rose-700',
          icon: Scissors,
          iconBg: 'bg-rose-50',
          iconColor: 'text-rose-700',
          path: '/ot',
          state: { search: s.id }
        });
      });
    }

    // 11. IPD & Beds
    if (isModuleAuthorized('IPD & Bed Mgmt')) {
      admissions.forEach(adm => {
        items.push({
          id: `adm-${adm.id}`,
          category: 'IPD & Beds',
          categoryKey: 'ipd',
          title: `Admission: ${adm.patientName} (${adm.id})`,
          subtitle: `Bed #${adm.bedNumber} • Ward: ${adm.wardName || 'General Ward'}`,
          metadata: `Doctor: ${adm.doctorName || 'Attending Physician'} • Status: ${adm.status || 'Admitted'}`,
          badge: adm.status || 'Admitted',
          badgeColor: 'bg-blue-50 text-blue-700',
          icon: Bed,
          iconBg: 'bg-blue-50',
          iconColor: 'text-blue-700',
          path: '/ipd',
          state: { search: adm.patientName }
        });
      });
      beds.forEach(b => {
        items.push({
          id: `bed-${b.id}`,
          category: 'IPD & Beds',
          categoryKey: 'ipd',
          title: `Bed #${b.number}`,
          subtitle: `Category: ${b.category || 'General'} • Ward ID: ${b.wardId}`,
          metadata: `Status: ${b.status} • Rate: ৳ ${b.dailyRate || 1000}/day`,
          badge: b.status,
          badgeColor: b.status === 'Available' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
          icon: Bed,
          iconBg: 'bg-blue-50',
          iconColor: 'text-blue-700',
          path: '/ipd',
          state: { search: b.number }
        });
      });
    }

    // 12. Eye Camps
    if (isModuleAuthorized('Outreach Camps')) {
      campaigns.forEach(c => {
        items.push({
          id: `camp-${c.id}`,
          category: 'Eye Camps',
          categoryKey: 'camps',
          title: c.name,
          subtitle: `Location: ${c.location} • Date: ${c.date}`,
          metadata: `Target: ${c.targetPatients} patients • Screened: ${c.screenedPatients || 0} • ID: ${c.id}`,
          badge: c.status,
          badgeColor: c.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-black',
          icon: Tent,
          iconBg: 'bg-violet-50',
          iconColor: 'text-violet-700',
          path: '/campaigns',
          state: { campId: c.id }
        });
      });
    }

    // 13. Modules & Menus
    const systemModules = [
      { name: 'Dashboard Overview', desc: 'Hospital operational metrics & live flow', path: '/dashboard', perm: 'Dashboard' },
      { name: 'Patient Registration', desc: 'New patient intake, token generation, VAT allocation', path: '/patients/register', perm: 'Patient Registration' },
      { name: 'Patient Directory', desc: 'All registered patients master list and records', path: '/patients', perm: 'Patient List' },
      { name: 'OPD Queue & Triage', desc: 'Daily outpatient flow, consultation & refraction rooms', path: '/opd', perm: 'OPD Queue' },
      { name: 'IPD & Bed Management', desc: 'Admissions, discharges, ward occupancy, bed transfers', path: '/ipd', perm: 'IPD & Bed Mgmt' },
      { name: 'EMR (Medical Records)', desc: 'Electronic medical records, history & clinical examination', path: '/emr', perm: 'EMR (Medical Records)' },
      { name: 'E-Prescription', desc: 'Digital ophthalmic prescriptions & dosage regimens', path: '/e-prescription', perm: 'E-Prescription' },
      { name: 'OT & Surgeries', desc: 'Operating theater schedules, pre-op, surgical logs', path: '/ot', perm: 'OT & Surgeries' },
      { name: 'Lab & Diagnostics', desc: 'Pathology & ocular imaging investigation orders', path: '/lab', perm: 'Lab & Diagnostics' },
      { name: 'Billing & POS', desc: 'Invoicing, receipts, corporate schemes & settlement', path: '/billing', perm: 'Billing & POS' },
      { name: 'Pharmacy & Optical POS', desc: 'Medicine dispensary & ophthalmic vision care frames', path: '/pharmacy', perm: 'Pharmacy & Optical' },
      { name: 'Financial Ledger', desc: 'Hospital income, operational expenses, ledger reports', path: '/finance', perm: 'Financial Ledger' },
      { name: 'HR & Staff Directory', desc: 'Employee profiles, biometric attendance, duty roster', path: '/hr', perm: 'HR & Staff' },
      { name: 'Outreach Eye Camps', desc: 'Community screening camps & surgical referral pipelines', path: '/campaigns', perm: 'Outreach Camps' },
      { name: 'Ambulance Fleet', desc: 'Emergency dispatch & transport logistics', path: '/ambulance', perm: 'Ambulance Fleet' },
      { name: 'Reports Center', desc: 'Executive, clinical, and financial intelligence summaries', path: '/reports', perm: 'Reports Center' },
      { name: 'Database Management', desc: 'System backups, database integrity & master data sync', path: '/database', perm: 'Database Management' },
      { name: 'Branch Management', desc: 'Multi-branch hospitals network configuration', path: '/branches', perm: 'Database Management' }
    ];

    systemModules.forEach(m => {
      if (isModuleAuthorized(m.perm)) {
        items.push({
          id: `mod-${m.path}`,
          category: 'Modules & Menus',
          categoryKey: 'modules',
          title: m.name,
          subtitle: m.desc,
          metadata: `Route: ${m.path} • Authorized`,
          badge: 'Module',
          badgeColor: 'bg-slate-100 text-black font-semibold',
          icon: Compass,
          iconBg: 'bg-slate-100',
          iconColor: 'text-black',
          path: m.path
        });
      }
    });

    // 14. Reports
    if (isModuleAuthorized('Reports Center') || isModuleAuthorized('Financial Ledger')) {
      const reports = [
        { name: 'OPD Footfall & Stage Summary Report', cat: 'Clinical', desc: 'Daily patient flow volume and queue times across rooms' },
        { name: 'Financial Revenue & Daily Collection Report', cat: 'Financial', desc: 'Gross receipts, discounts, corporate dues & settlements' },
        { name: 'Surgical Procedures & OT Log Report', cat: 'Surgical', desc: 'Phaco, cataract, retina and corneal surgery audit logs' },
        { name: 'Pharmacy Sales & Stock Expiry Report', cat: 'Inventory', desc: 'Dispensary batch movements, near-expiry drug warnings' },
        { name: 'Diagnostics & Pathology Workload Report', cat: 'Diagnostic', desc: 'Investigation turnaround times and pending results' },
        { name: 'Outreach Eye Camps Referral Conversion', cat: 'Outreach', desc: 'Camp screened patients vs hospital surgery conversions' },
        { name: 'Inpatient Bed Occupancy & Length of Stay', cat: 'Inpatient', desc: 'Bed turn rates, ward utilization and discharge summaries' }
      ];

      reports.forEach((r, idx) => {
        items.push({
          id: `rep-${idx}`,
          category: 'Reports',
          categoryKey: 'reports',
          title: r.name,
          subtitle: `Category: ${r.cat} • ${r.desc}`,
          metadata: `Module: Reports Center • Filter: ${r.cat}`,
          badge: r.cat,
          badgeColor: 'bg-orange-50 text-orange-700',
          icon: BarChart3,
          iconBg: 'bg-orange-50',
          iconColor: 'text-orange-700',
          path: '/reports',
          state: { reportCategory: r.cat }
        });
      });
    }

    // 15. System Configuration
    if (role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN) {
      const configItems = [
        { name: 'Patient Flow Rules & Room Allocation Master', desc: 'Configure automatic flow sequence: Registration -> VAT -> Consultation', path: '/opd', state: { openFlowConfig: true } },
        { name: 'Room & Counter Masters Config', desc: 'Active rooms, categories, doctor assignments and queue load caps', path: '/opd', state: { openRoomMaster: true } },
        { name: 'Ward, Bed & Infrastructure Master', desc: 'Setup hospital floors, wards, and admission rates', path: '/ipd', state: { view: 'infrastructure' } },
        { name: 'Pharmacy Item Groups & Category Masters', desc: 'Configure therapeutic classes, units of measurement, and reorder caps', path: '/pharmacy', state: { tab: 'master' } },
        { name: 'Laboratory Test Definitions Master', desc: 'Manage test profiles, normal reference ranges, and pricing', path: '/lab', state: { tab: 'master' } },
        { name: 'Role & Permission Security Matrix', desc: 'Assign granular view, add, edit, delete rights per staff role', path: '/hr', state: { tab: 'roles' } }
      ];

      configItems.forEach((c, idx) => {
        items.push({
          id: `cfg-${idx}`,
          category: 'Configuration',
          categoryKey: 'config',
          title: c.name,
          subtitle: c.desc,
          metadata: `Admin Control Panel • System Master`,
          badge: 'Master Config',
          badgeColor: 'bg-slate-800 text-white',
          icon: Settings,
          iconBg: 'bg-slate-100',
          iconColor: 'text-black',
          path: c.path,
          state: c.state
        });
      });
    }

    return items;
  }, [
    patients,
    appointments,
    prescriptions,
    employees,
    rooms,
    invoices,
    finance,
    labTests,
    labTestDefinitions,
    inventory,
    surgeries,
    admissions,
    beds,
    campaigns,
    isModuleAuthorized,
    role
  ]);

  // Intelligent, multi-keyword search algorithm with scoring
  const filteredResults = useMemo(() => {
    if (!searchQuery.trim()) {
      return rawIndex.filter(item => selectedCategory === 'all' || item.categoryKey === selectedCategory);
    }

    const query = searchQuery.toLowerCase().trim();
    const queryTerms = query.split(/\s+/).filter(Boolean);

    const scored = rawIndex
      .filter(item => {
        if (selectedCategory !== 'all' && item.categoryKey !== selectedCategory) {
          return false;
        }

        const searchableText = `${item.title} ${item.subtitle} ${item.metadata || ''} ${item.category} ${item.id}`.toLowerCase();
        // Multi-keyword check: all terms must match somewhere in searchableText
        return queryTerms.every(term => searchableText.includes(term));
      })
      .map(item => {
        const titleLower = item.title.toLowerCase();
        let score = 0;

        // Exact match
        if (titleLower === query) score += 100;
        // Starts with
        else if (titleLower.startsWith(query)) score += 60;
        // Contains as whole word
        else if (titleLower.includes(` ${query}`) || titleLower.includes(`${query} `)) score += 40;
        // Substring match
        else score += 20;

        // Give priority to patients, appointments, modules
        if (item.categoryKey === 'patients') score += 15;
        if (item.categoryKey === 'modules') score += 10;
        if (item.categoryKey === 'billing') score += 8;

        return { ...item, score };
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0));

    return scored.slice(0, 40); // Cap at 40 results for high performance
  }, [rawIndex, searchQuery, selectedCategory]);

  // Grouped results by category
  const groupedResults = useMemo<Record<string, SearchResultItem[]>>(() => {
    const groups: Record<string, SearchResultItem[]> = {};
    filteredResults.forEach(item => {
      if (!groups[item.category]) {
        groups[item.category] = [];
      }
      groups[item.category].push(item);
    });
    return groups;
  }, [filteredResults]);

  // Flat list for keyboard arrow navigation
  const flatResultList = useMemo(() => {
    return filteredResults;
  }, [filteredResults]);

  // Ensure selectedIndex is in bounds
  useEffect(() => {
    setSelectedIndex(0);
  }, [searchQuery, selectedCategory]);

  // Keyboard navigation inside list
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (flatResultList.length > 0 ? (prev + 1) % flatResultList.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (flatResultList.length > 0 ? (prev - 1 + flatResultList.length) % flatResultList.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const selectedResult = flatResultList[selectedIndex] || (flatResultList.length === 1 ? flatResultList[0] : undefined);
      if (selectedResult) {
        handleSelect(selectedResult);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const handleSelect = (item: SearchResultItem) => {
    setIsOpen(false);
    navigate(item.path, { state: item.state });
  };

  const handleClear = () => {
    setSearchQuery('');
    setSelectedIndex(0);
    inputRef.current?.focus();
  };

  // Safe keyword highlight helper
  const renderHighlighted = (text: string) => {
    if (!searchQuery.trim() || !text) return text;
    const terms = searchQuery.trim().split(/\s+/).filter(Boolean).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (terms.length === 0) return text;
    const regex = new RegExp(`(${terms.join('|')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-teal-100 text-teal-900 font-bold rounded-xs px-0.5">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  // Total authorized matches for each category, independent of selected tab
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    const queryTerms = searchQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
    rawIndex.forEach(item => {
      const searchableText = `${item.title} ${item.subtitle} ${item.metadata || ''} ${item.category} ${item.id}`.toLowerCase();
      if (queryTerms.length > 0 && !queryTerms.every(term => searchableText.includes(term))) return;
      counts.all += 1;
      counts[item.categoryKey] = (counts[item.categoryKey] || 0) + 1;
    });
    return counts;
  }, [rawIndex, searchQuery]);

  const availableCategories = useMemo(
    () => new Set(rawIndex.map(item => item.categoryKey)),
    [rawIndex]
  );

  return (
    <div className="relative" ref={containerRef}>
      {/* Global Search Bar */}
      <div
        className={`flex items-center bg-slate-100/90 hover:bg-white focus-within:bg-white border rounded-xl transition-all shadow-2xs group px-2.5 sm:px-3 py-1.5 w-36 sm:w-56 md:w-72 lg:w-84 xl:w-96 ${
          isOpen
            ? 'border-teal-500 ring-2 ring-teal-500/15 bg-white shadow-sm'
            : 'border-slate-200/90 hover:border-teal-400'
        }`}
      >
        <Search
          size={15}
          className={`flex-shrink-0 mr-2 transition-colors ${
            isOpen ? 'text-teal-600' : 'text-black group-hover:text-teal-600'
          }`}
        />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={e => {
            setSearchQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search anything..."
          className="bg-transparent border-none outline-none text-xs sm:text-sm font-medium text-black placeholder-slate-400 w-full min-w-0"
        />

        {searchQuery ? (
          <button
            type="button"
            onClick={handleClear}
            className="p-1 text-black hover:text-black hover:bg-slate-200/70 rounded-md transition-all ml-1 cursor-pointer flex-shrink-0"
            title="Clear search"
          >
            <X size={13} />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center text-[10px] font-bold text-black bg-white border border-slate-200/90 px-1.5 py-0.5 rounded shadow-2xs ml-1 flex-shrink-0 select-none">
            Ctrl + K
          </kbd>
        )}
      </div>

      {/* Dropdown Panel */}
      {isOpen && (
        <div
          className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-[calc(100vw-24px)] sm:w-[560px] md:w-[640px] lg:w-[700px] max-w-[700px] bg-white rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.18)] border border-slate-200/90 z-50 overflow-hidden flex flex-col font-sans animate-in fade-in zoom-in-95 duration-150"
          style={{ maxHeight: 'calc(100vh - 90px)' }}
        >
          {/* Category Filter Pills Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto px-3 py-2 bg-slate-50 border-b border-slate-100 select-none no-scrollbar">
            {CATEGORY_DEFINITIONS.map(cat => {
              const count = categoryCounts[cat.key] || 0;
              if (cat.key !== 'all' && !availableCategories.has(cat.key)) return null;
              const isSelected = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.key);
                    setSelectedIndex(0);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-teal-700 text-white shadow-2xs'
                      : 'text-black hover:bg-white hover:text-black border border-transparent hover:border-slate-200'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isSelected ? 'bg-teal-800 text-teal-100' : 'bg-slate-200/70 text-black'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Results List */}
          <div ref={listRef} className="overflow-y-auto max-h-[460px] custom-scrollbar p-2 space-y-4">
            {Object.keys(groupedResults).length > 0 ? (
              Object.keys(groupedResults).map(categoryName => {
                const items = groupedResults[categoryName] as SearchResultItem[];
                return (
                <div key={categoryName} className="space-y-1">
                  {/* Category Header */}
                  <div className="flex items-center justify-between px-2 pt-1 pb-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-black">
                      {categoryName} ({items.length})
                    </span>
                    {selectedCategory === 'all' && (
                      <button
                        type="button"
                        onClick={() => {
                          const catKey = items[0]?.categoryKey || 'all';
                          setSelectedCategory(catKey);
                        }}
                        className="text-[11px] font-bold text-teal-700 hover:text-teal-800 hover:underline cursor-pointer flex items-center gap-0.5"
                      >
                        View Category <ChevronRight size={12} />
                      </button>
                    )}
                  </div>

                  {/* Category Items */}
                  {items.map(item => {
                    const flatIdx = flatResultList.findIndex(f => f.id === item.id);
                    const isSelected = flatIdx === selectedIndex;
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item)}
                        onMouseEnter={() => setSelectedIndex(flatIdx)}
                        className={`w-full flex items-start justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer group ${
                          isSelected
                            ? 'bg-teal-50/90 border border-teal-200/90 text-teal-950 shadow-2xs'
                            : 'hover:bg-slate-50 border border-transparent text-black'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 pr-3">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-transform ${
                              isSelected ? 'scale-105 shadow-2xs' : ''
                            } ${item.iconBg}`}
                          >
                            <Icon size={16} className={item.iconColor} />
                          </div>
                          <div className="min-w-0">
                            <p
                              className={`text-xs sm:text-sm font-bold truncate leading-tight ${
                                isSelected ? 'text-teal-950' : 'text-black'
                              }`}
                            >
                              {renderHighlighted(item.title)}
                            </p>
                            <p className="text-[11px] sm:text-xs text-black font-medium truncate mt-0.5">
                              {renderHighlighted(item.subtitle)}
                            </p>
                            {item.metadata && (
                              <p className="text-[10px] sm:text-[11px] text-black truncate mt-0.5">
                                {renderHighlighted(item.metadata)}
                              </p>
                            )}
                          </div>
                        </div>

                        {item.badge && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0 mt-0.5 ${
                              item.badgeColor || 'bg-slate-100 text-black'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                );
              })
            ) : (
              /* No Results State */
              <div className="py-12 px-4 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-black mb-3">
                  <Search size={22} />
                </div>
                <h4 className="text-sm font-bold text-black">{searchQuery.trim() ? `No results found for "${searchQuery}"` : 'No results found'}</h4>
                <p className="text-xs text-black max-w-sm mx-auto mt-1">
                  Try searching for a patient name, UHID, appointment, doctor, medicine, invoice number, or application module.
                </p>
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="mt-3 text-xs font-bold text-teal-700 hover:text-teal-800 underline cursor-pointer"
                  >
                    Clear category filter and search across All
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Footer Bar */}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between text-[11px] text-black font-medium select-none">
            <span className="font-semibold text-black">
              {filteredResults.length} {filteredResults.length === 1 ? 'result' : 'results'} across authorized modules
            </span>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline-flex items-center gap-1">
                <kbd className="px-1 py-0.2 bg-white border border-slate-200 rounded font-bold text-black">↑ ↓</kbd> Navigate
              </span>
              <span className="hidden sm:inline-flex items-center gap-1">
                <kbd className="px-1 py-0.2 bg-white border border-slate-200 rounded font-bold text-black">Enter</kbd> Open
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="px-1 py-0.2 bg-white border border-slate-200 rounded font-bold text-black">Esc</kbd> Close
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GlobalSearch;
