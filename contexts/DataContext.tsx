
import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import {
  Patient, Appointment, InventoryItem, Bed, LabTest, Surgery, Employee,
  Ambulance, FinanceRecord, Supplier, Invoice, InvoiceItem, LabTestDefinition, PurchaseOrder,
  Prescription, UserRole, ModulePermissions, ActionPermission, BillingItem,
  WardMaster, FloorMaster, RoomMaster, DatabaseInstance, UserDatabaseMapping,
  SavedQuery, DynamicModuleConfig, Campaign, Admission, VisitLog, BedCategory,
  Shop, ItemGroup, ItemCategory, ItemUnit, AttendanceRecord, LeaveRequest, PayrollRecord, BiometricMachine,
  Company, Branch,
  PatientFlowConfig, PatientFlowStage, RoomCategory, SpecializedClinicMapping, PostOpFollowupMapping, InvestigationRoomMapping
} from '../types';
import {
  MOCK_PATIENTS, MOCK_APPOINTMENTS, MOCK_INVENTORY, MOCK_BEDS,
  MOCK_LAB_TESTS, MOCK_SURGERIES, MOCK_EMPLOYEES,
  MOCK_AMBULANCES, MOCK_FINANCE, MOCK_SUPPLIERS, MOCK_INVOICES, MOCK_PRESCRIPTIONS,
  INITIAL_ROLE_PERMISSIONS, MOCK_CAMPAIGNS,
  MOCK_SHOPS, MOCK_ITEM_GROUPS, MOCK_ITEM_CATEGORIES, MOCK_ITEM_UNITS,
  MOCK_ATTENDANCE, MOCK_LEAVES, MOCK_BIOMETRIC, MOCK_PAYROLL,
  MOCK_COMPANIES, MOCK_BRANCHES
} from '../constants';
import { getNextAvailableConsultationRoom } from '../utils/opdRoomAllocation';
import { useAuth } from './AuthContext';

interface DataContextType {
  patients: Patient[];
  appointments: Appointment[];
  inventory: InventoryItem[];
  beds: Bed[];
  wards: WardMaster[];
  floors: FloorMaster[];
  rooms: RoomMaster[];
  labTests: LabTest[];
  labTestDefinitions: LabTestDefinition[];
  employees: Employee[];
  finance: FinanceRecord[];
  suppliers: Supplier[];
  invoices: Invoice[];
  prescriptions: Prescription[];
  billingItems: BillingItem[];
  surgeries: Surgery[];
  ambulances: Ambulance[];
  campaigns: Campaign[];
  purchaseOrders: PurchaseOrder[];
  admissions: Admission[];
  databases: DatabaseInstance[];
  userDbMappings: UserDatabaseMapping[];
  savedQueries: SavedQuery[];
  dynamicModules: DynamicModuleConfig[];
  rolesPermissions: Record<string, ModulePermissions>;
  bedCategories: BedCategory[];
  availableRoles: string[];
  shops: Shop[];
  itemGroups: ItemGroup[];
  itemCategories: ItemCategory[];
  itemUnits: ItemUnit[];
  attendance: AttendanceRecord[];
  leaves: LeaveRequest[];
  payroll: PayrollRecord[];
  biometricMachines: BiometricMachine[];
  companies: Company[];
  branches: Branch[];
  currency: 'BDT';
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD';
  setDateFormat: (format: 'DD/MM/YYYY' | 'YYYY-MM-DD') => void;
  formatCurrency: (amount: number) => string;

  // Actions
  addPatient: (patient: Patient) => void;
  /** Persist an OPD visit and reserve its consultation room in the shared browser storage lock. */
  saveOPDRegistration: (patient: Patient) => Promise<Patient>;
  updatePatient: (id: string, updates: Partial<Patient>) => void;
  deletePatient: (id: string) => void;
  resetToDefaultPatients?: () => void;
  addBed: (bed: Bed) => void;
  updateBed: (id: string, updates: Partial<Bed>) => void;
  deleteBed: (id: string) => void;
  addWard: (ward: WardMaster) => void;
  updateWard: (id: string, updates: Partial<WardMaster>) => void;
  deleteWard: (id: string) => void;
  addFloor: (floor: FloorMaster) => void;
  updateFloor: (id: string, updates: Partial<FloorMaster>) => void;
  deleteFloor: (id: string) => void;
  addRoom: (room: RoomMaster) => void;
  updateRoom: (id: string, updates: Partial<RoomMaster>) => void;
  deleteRoom: (id: string) => void;
  addLabTest: (test: LabTest) => void;
  updateLabTest: (id: string, updates: Partial<LabTest>) => void;
  addLabTestDefinition: (def: LabTestDefinition) => void;
  updateLabTestDefinition: (id: string, updates: Partial<LabTestDefinition>) => void;
  addTransaction: (record: FinanceRecord) => void;
  addInvoice: (invoice: Invoice) => void;
  updateInvoice: (id: string, updates: Partial<Invoice>) => void;
  deleteInvoice: (id: string) => void;
  addPrescription: (rx: Prescription) => void;
  addBillingItem: (item: BillingItem) => void;
  updateBillingItem: (id: string, updates: Partial<BillingItem>) => void;
  deleteBillingItem: (id: string) => void;
  addEmployee: (emp: Employee) => void;
  updateEmployee: (id: string, updates: Partial<Employee>) => void;
  deleteEmployee: (id: string) => void;
  addRole: (roleName: string) => void;
  deleteRole: (roleName: string) => void;
  updateRolePermissions: (roleName: string, permissions: ModulePermissions) => void;
  updateEmployeeCustomPermissions: (empId: string, permissions: ModulePermissions | undefined) => void;
  addSurgery: (surgery: Surgery) => void;
  updateSurgery: (id: string, updates: Partial<Surgery>) => void;
  deleteSurgery: (id: string) => void;
  addAmbulance: (ambulance: Ambulance) => void;
  updateAmbulance: (id: string, updates: Partial<Ambulance>) => void;
  deleteAmbulance: (id: string) => void;
  addCampaign: (campaign: Campaign) => void;
  updateCampaign: (id: string, updates: Partial<Campaign>) => void;
  deleteCampaign: (id: string) => void;
  updateInventory: (id: string, updates: Partial<InventoryItem>) => void;
  addAttendance: (record: AttendanceRecord) => void;
  updateLeave: (id: string, updates: Partial<LeaveRequest>) => void;
  addLeave: (request: LeaveRequest) => void;
  addPayroll: (record: PayrollRecord) => void;
  updatePayroll: (id: string, updates: Partial<PayrollRecord>) => void;
  deletePayroll: (id: string) => void;
  testBiometricMachine: (id: string) => Promise<boolean>;
  addInventoryItem: (item: InventoryItem) => void;
  addSupplier: (supplier: Supplier) => void;
  addPurchaseOrder: (po: PurchaseOrder) => void;
  addAppointment: (appointment: Appointment) => void;
  updateAppointment: (id: string, updates: Partial<Appointment>) => void;
  addAdmission: (admission: Admission) => void;
  updateAdmission: (id: string, updates: Partial<Admission>) => void;
  deleteAdmission: (id: string) => void;
  addAdmissionItem: (admissionId: string, item: InvoiceItem) => void;
  addDatabase: (db: DatabaseInstance) => void;
  updateDatabase: (id: string, updates: Partial<DatabaseInstance>) => void;
  deleteDatabase: (id: string) => void;
  updateUserDbMapping: (mapping: UserDatabaseMapping) => void;
  saveSqlQuery: (query: SavedQuery) => void;
  deleteSqlQuery: (id: string) => void;
  updateDynamicModule: (config: DynamicModuleConfig) => void;
  addBedCategory: (category: BedCategory) => void;
  updateBedCategory: (id: string, updates: Partial<BedCategory>) => void;
  deleteBedCategory: (id: string) => void;

  addCompany: (company: Company) => void;
  updateCompany: (id: string, updates: Partial<Company>) => void;
  deleteCompany: (id: string) => void;
  addBranch: (branch: Branch) => void;
  updateBranch: (id: string, updates: Partial<Branch>) => void;
  deleteBranch: (id: string) => void;

  addShop: (shop: Shop) => void;
  updateShop: (id: string, updates: Partial<Shop>) => void;
  deleteShop: (id: string) => void;
  addItemGroup: (group: ItemGroup) => void;
  updateItemGroup: (id: string, updates: Partial<ItemGroup>) => void;
  deleteItemGroup: (id: string) => void;
  addItemCategory: (category: ItemCategory) => void;
  updateItemCategory: (id: string, updates: Partial<ItemCategory>) => void;
  deleteItemCategory: (id: string) => void;
  addItemUnit: (unit: ItemUnit) => void;
  updateItemUnit: (id: string, updates: Partial<ItemUnit>) => void;
  deleteItemUnit: (id: string) => void;

  // Patient Flow & Room Allocation Helpers
  flowConfig: PatientFlowConfig;
  updateFlowConfig: (updates: Partial<PatientFlowConfig>) => void;
  resetFlowConfig: () => void;
  getNextRefractionRoom: () => string;
  getVatRoomForGender: (gender: string) => string;
  getGeneralConsultationRoom: (preferred?: string) => string;
  getSpecializedClinicRoom: (specialty: 'Cataract' | 'Retina' | 'Glaucoma' | 'Cornea' | string) => string;
  getPostOpFollowupRoom: (surgeryType?: 'Cataract' | 'Retina' | 'Glaucoma' | 'Cornea' | string) => string;
  getBillingCounter: () => string;
  getInvestigationRoomsForTests: (testNames: string[]) => string[];
  progressPatientFlow: (patientId: string, nextStage: PatientFlowStage, assignedRoom?: string, extra?: Partial<Patient>) => void;
  transferPatientToSpecializedClinic: (patientId: string, clinic: string, roomNumber: string, fromRoom: string, notes?: string, workSnapshot?: Partial<Patient>) => { ok: boolean; alreadyTransferred?: boolean; error?: string };
  toggleRoomActive: (roomId: string) => void;
  setCategoryRoomsActive: (category: string, active: boolean) => void;

  // Helpers
  getRecommendedOPDRoom: (type: 'OPD' | 'Camp' | 'Lab' | 'Diagnosis') => RoomMaster | undefined;
  hasPermission: (module: string, action: keyof ActionPermission) => boolean;
}

const INITIAL_BILLING_ITEMS: BillingItem[] = [
  { id: 'S001', name: 'OPD Consultation (General)', department: 'OPD', price: 500 },
  { id: 'S002', name: 'Specialist Consultation', department: 'OPD', price: 1000 },
  { id: 'S003', name: 'Cataract Surgery Package', department: 'Surgery', price: 25000 },
  { id: 'S004', name: 'Lasik Correction (Both Eyes)', department: 'Surgery', price: 15000 },
  { id: 'S005', name: 'General Ward Bed Charge (per day)', department: 'IPD', price: 800 },
  { id: 'S006', name: 'Private Room Charge (per day)', department: 'IPD', price: 2000 },
  { id: 'S007', name: 'Visual Field Test', department: 'Lab', price: 600 },
  { id: 'S008', name: 'OCT Scan', department: 'Lab', price: 1200 },
  { id: 'S010', name: 'Registration Fee', department: 'OPD', price: 200 },
  { id: 'S011', name: 'Objective & Subjective Refraction', department: 'OPD', price: 300 },
  { id: 'S012', name: 'Biometry & A-Scan', department: 'Lab', price: 800 },
  { id: 'S013', name: 'B-Scan Ultrasonography', department: 'Lab', price: 1000 },
  { id: 'S014', name: 'Fundus Fluorescein Angiography (FFA)', department: 'Lab', price: 1500 },
  { id: 'S015', name: 'Corneal Topography & Pachymetry', department: 'Lab', price: 1200 },
  { id: 'IPD001', name: 'Nursing Charge (Daily)', department: 'IPD', price: 500 },
  { id: 'IPD002', name: 'Admission Charge', department: 'IPD', price: 1500 },
  { id: 'IPD003', name: 'Service Charge', department: 'IPD', price: 500 },
  { id: 'IPD004', name: 'Oxygen Charge (Per Hour)', department: 'IPD', price: 200 },
];

const INITIAL_BED_CATEGORIES: BedCategory[] = [
  { id: 'CAT001', name: 'General Ward', dailyRent: 800, description: 'Standard shared ward' },
  { id: 'CAT002', name: 'Semi-Private', dailyRent: 1500, description: 'Shared with one other' },
  { id: 'CAT003', name: 'Private Cabin', dailyRent: 3000, description: 'Individual clinical room' },
  { id: 'CAT004', name: 'ICU / CCU', dailyRent: 7500, description: 'Critical care unit' },
];

const INITIAL_FLOORS: FloorMaster[] = [
  { id: 'F0', name: 'Ground Floor', level: 0 },
  { id: 'F1', name: 'First Floor', level: 1 },
];

const INITIAL_WARDS: WardMaster[] = [
  { id: 'W1', name: 'General Male', floorId: 'F0', description: 'Ground floor male general ward' },
  { id: 'W2', name: 'General Female', floorId: 'F0', description: 'Ground floor female general ward' },
  { id: 'W3', name: 'Private Ward', floorId: 'F1', description: 'First floor private cabins' },
];

export const DEFAULT_FLOW_CONFIG: PatientFlowConfig = {
  vatRooms: {
    male: '40',
    female: '41'
  },
  generalConsultationRooms: ['9-A', '9-B', '10', '12', '13', '20', '28'],
  specializedClinics: [
    { clinic: 'Cataract Clinic', specialty: 'Cataract', roomNumber: '22' },
    { clinic: 'Retina Clinic', specialty: 'Retina', roomNumber: '27' },
    { clinic: 'Glaucoma Clinic', specialty: 'Glaucoma', roomNumber: '21' },
    { clinic: 'Cornea Clinic', specialty: 'Cornea', roomNumber: '15' }
  ],
  postOpFollowupRooms: [
    { surgeryType: 'Cataract', roomNumber: '14' },
    { surgeryType: 'Retina', roomNumber: '27' },
    { surgeryType: 'Glaucoma', roomNumber: '21' },
    { surgeryType: 'Cornea', roomNumber: '15' }
  ],
  billingCounters: ['08', '26'],
  refractionRooms: ['36', '37', '21-1', '21-2'],
  lastRefractionRoomIndex: -1,
  investigationRooms: [
    { roomNumber: '16', name: 'OCT & Fundus Imaging', tests: ['OCT', 'FFA', 'Fundus Photography'] },
    { roomNumber: '24', name: 'Visual Field & Perimetry', tests: ['Visual Field', 'HFA Perimetry', 'Tonometry'] },
    { roomNumber: '39', name: 'Biometry & A-Scan', tests: ['Biometry', 'A-Scan', 'Pachymetry', 'Corneal Topography'] },
    { roomNumber: '35', name: 'B-Scan & Laser Unit', tests: ['B-Scan', 'YAG Laser', 'Argon Laser'] }
  ]
};

export const ROOM_CATEGORIES = [
  'Visual Acuity Test (VAT)',
  'General Consultation Rooms',
  'Specialized Clinics',
  'Post-Operative Follow-up',
  'Billing Counters',
  'Refraction Rooms',
  'Investigation Rooms'
] as const;

export const normalizeRoomCategory = (cat?: string): string => {
  if (!cat) return 'General Consultation Rooms';
  const c = cat.toLowerCase();
  if (c.includes('vat') || c.includes('visual acuity')) return 'Visual Acuity Test (VAT)';
  if (c.includes('general consultation') || c.includes('general doctor')) return 'General Consultation Rooms';
  if (c.includes('specialized') || c.includes('specialist')) return 'Specialized Clinics';
  if (c.includes('post-op') || c.includes('follow-up') || c.includes('follow up')) return 'Post-Operative Follow-up';
  if (c.includes('billing') || c.includes('counter')) return 'Billing Counters';
  if (c.includes('refraction')) return 'Refraction Rooms';
  if (c.includes('investigation') || c.includes('diagnos')) return 'Investigation Rooms';
  return cat;
};

const INITIAL_ROOMS: RoomMaster[] = [
  // 1. Visual Acuity Test (VAT) Rooms
  { id: 'R40', roomNumber: '40', name: '40 – Male VAT Room', type: 'OPD', currentLoad: 0, category: 'Visual Acuity Test (VAT)', genderSpecific: 'Male', isActive: true, floor: 'Ground Floor', capacity: 30 },
  { id: 'R41', roomNumber: '41', name: '41 – Female VAT Room', type: 'OPD', currentLoad: 0, category: 'Visual Acuity Test (VAT)', genderSpecific: 'Female', isActive: true, floor: 'Ground Floor', capacity: 30 },

  // 2. General Doctor Consultation Rooms
  { id: 'R9A', roomNumber: '9-A', name: '9-A', type: 'OPD', currentLoad: 0, category: 'General Consultation Rooms', isActive: true, floor: '1st Floor', capacity: 20 },
  { id: 'R9B', roomNumber: '9-B', name: '9-B', type: 'OPD', currentLoad: 0, category: 'General Consultation Rooms', isActive: true, floor: '1st Floor', capacity: 20 },
  { id: 'R10', roomNumber: '10', name: '10', type: 'OPD', currentLoad: 0, category: 'General Consultation Rooms', isActive: true, floor: '1st Floor', capacity: 20 },
  { id: 'R12', roomNumber: '12', name: '12', type: 'OPD', currentLoad: 0, category: 'General Consultation Rooms', isActive: true, floor: '1st Floor', capacity: 20 },
  { id: 'R13', roomNumber: '13', name: '13', type: 'OPD', currentLoad: 0, category: 'General Consultation Rooms', isActive: true, floor: '1st Floor', capacity: 20 },
  { id: 'R20', roomNumber: '20', name: '20', type: 'OPD', currentLoad: 0, category: 'General Consultation Rooms', isActive: true, floor: '2nd Floor', capacity: 20 },
  { id: 'R28', roomNumber: '28', name: '28', type: 'OPD', currentLoad: 0, category: 'General Consultation Rooms', isActive: true, floor: '2nd Floor', capacity: 20 },

  // 3. Specialized Clinic Rooms
  { id: 'R22', roomNumber: '22', name: '22 – Cataract Clinic', type: 'OPD', currentLoad: 0, category: 'Specialized Clinics', specialty: 'Cataract', isActive: true, floor: '2nd Floor', capacity: 25 },
  { id: 'R27', roomNumber: '27', name: '27 – Retina Clinic', type: 'OPD', currentLoad: 0, category: 'Specialized Clinics', specialty: 'Retina', isActive: true, floor: '2nd Floor', capacity: 25 },
  { id: 'R21', roomNumber: '21', name: '21 – Glaucoma Clinic', type: 'OPD', currentLoad: 0, category: 'Specialized Clinics', specialty: 'Glaucoma', isActive: true, floor: '2nd Floor', capacity: 25 },
  { id: 'R15', roomNumber: '15', name: '15 – Cornea Clinic', type: 'OPD', currentLoad: 0, category: 'Specialized Clinics', specialty: 'Cornea', isActive: true, floor: '1st Floor', capacity: 25 },

  // 4. Second Visit / Post-Operative Follow-up Rooms
  { id: 'R14-FU', roomNumber: '14', name: '14 – Cataract Follow-up', type: 'OPD', currentLoad: 0, category: 'Post-Operative Follow-up', specialty: 'Cataract', isActive: true, floor: '1st Floor', capacity: 20 },
  { id: 'R27-FU', roomNumber: '27', name: '27 – Retina Follow-up', type: 'OPD', currentLoad: 0, category: 'Post-Operative Follow-up', specialty: 'Retina', isActive: true, floor: '2nd Floor', capacity: 20 },
  { id: 'R21-FU', roomNumber: '21', name: '21 – Glaucoma Follow-up', type: 'OPD', currentLoad: 0, category: 'Post-Operative Follow-up', specialty: 'Glaucoma', isActive: true, floor: '2nd Floor', capacity: 20 },
  { id: 'R15-FU', roomNumber: '15', name: '15 – Cornea Follow-up', type: 'OPD', currentLoad: 0, category: 'Post-Operative Follow-up', specialty: 'Cornea', isActive: true, floor: '1st Floor', capacity: 20 },

  // 5. Refraction and Investigation Billing Counters
  { id: 'R08', roomNumber: '08', name: '08 – Billing Counter', type: 'OPD', currentLoad: 0, category: 'Billing Counters', isActive: true, floor: 'Ground Floor', capacity: 50 },
  { id: 'R26', roomNumber: '26', name: '26 – Billing Counter', type: 'OPD', currentLoad: 0, category: 'Billing Counters', isActive: true, floor: '2nd Floor', capacity: 50 },

  // 6. Refraction Rooms (Round-Robin Rotational)
  { id: 'R36', roomNumber: '36', name: '36', type: 'OPD', currentLoad: 0, category: 'Refraction Rooms', isActive: true, floor: '3rd Floor', capacity: 15 },
  { id: 'R37', roomNumber: '37', name: '37', type: 'OPD', currentLoad: 0, category: 'Refraction Rooms', isActive: true, floor: '3rd Floor', capacity: 15 },
  { id: 'R21-1', roomNumber: '21-1', name: '21-1', type: 'OPD', currentLoad: 0, category: 'Refraction Rooms', isActive: true, floor: '2nd Floor', capacity: 15 },
  { id: 'R21-2', roomNumber: '21-2', name: '21-2', type: 'OPD', currentLoad: 0, category: 'Refraction Rooms', isActive: true, floor: '2nd Floor', capacity: 15 },

  // 7. Investigation Rooms (Test-Wise Mapped)
  { id: 'R16', roomNumber: '16', name: '16', type: 'Diagnosis', currentLoad: 0, category: 'Investigation Rooms', testCodes: ['OCT', 'FFA', 'Fundus Photography'], isActive: true, floor: '1st Floor', capacity: 15 },
  { id: 'R24', roomNumber: '24', name: '24', type: 'Diagnosis', currentLoad: 0, category: 'Investigation Rooms', testCodes: ['Visual Field', 'HFA Perimetry', 'Tonometry'], isActive: true, floor: '2nd Floor', capacity: 15 },
  { id: 'R39', roomNumber: '39', name: '39', type: 'Diagnosis', currentLoad: 0, category: 'Investigation Rooms', testCodes: ['Biometry', 'A-Scan', 'Pachymetry', 'Corneal Topography'], isActive: true, floor: '3rd Floor', capacity: 15 },
  { id: 'R35', roomNumber: '35', name: '35', type: 'Diagnosis', currentLoad: 0, category: 'Investigation Rooms', testCodes: ['B-Scan', 'YAG Laser', 'Argon Laser'], isActive: true, floor: '3rd Floor', capacity: 15 },
];

const DataContext = createContext<DataContextType | undefined>(undefined);

const PATIENTS_STORAGE_VERSION = 'v4_bangladesh_hospital_unique';

const loadStoredArray = <T,>(key: string, fallback: T[]): T[] => {
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch (error) {
    console.error(`Failed to load ${key} from localStorage:`, error);
  }
  return fallback;
};

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role, currentUser, activeBranchId } = useAuth();
  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const savedVersion = localStorage.getItem('vce_patients_version');
      const saved = localStorage.getItem('vce_patients');
      if (saved && savedVersion === PATIENTS_STORAGE_VERSION) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load patients from localStorage:', e);
    }
    // Auto-migrate to updated unique hospital patient master registry
    try {
      localStorage.setItem('vce_patients_version', PATIENTS_STORAGE_VERSION);
      localStorage.setItem('vce_patients', JSON.stringify(MOCK_PATIENTS));
    } catch { }
    return MOCK_PATIENTS;
  });
  const patientsRef = useRef(patients);

  const withOPDAllocationLock = async <T,>(work: () => T | Promise<T>): Promise<T> => {
    const lockManager = typeof navigator !== 'undefined'
      ? (navigator as Navigator & { locks?: { request: <R>(name: string, callback: () => R | Promise<R>) => Promise<R> } }).locks
      : undefined;
    if (lockManager) return lockManager.request('vce-opd-consultation-room-allocation', work);
    // Same-tab fallback. Cross-tab serialization is provided by Web Locks in supported browsers.
    return work();
  };

  const saveOPDRegistration = async (patient: Patient): Promise<Patient> => withOPDAllocationLock(() => {
    const storedPatients = (() => {
      try {
        const value = JSON.parse(localStorage.getItem('vce_patients') || 'null');
        return Array.isArray(value) ? value as Patient[] : patientsRef.current;
      } catch { return patientsRef.current; }
    })();
    const visitId = patient.opdVisitId || `OPD-${patient.tokenNumber || patient.id}`;
    const alreadySaved = patient.registrationRequestId
      ? storedPatients.find(item => item.registrationRequestId === patient.registrationRequestId)
      : storedPatients.find(item => item.id === patient.id && item.opdVisitId === visitId);
    if (alreadySaved) {
      patientsRef.current = storedPatients;
      setPatients(storedPatients);
      return alreadySaved;
    }

    const roomSequence = (() => {
      try {
        const config = JSON.parse(localStorage.getItem('vce_patient_flow_config_v2') || 'null') as PatientFlowConfig | null;
        return config?.generalConsultationRooms?.length ? config.generalConsultationRooms : flowConfig.generalConsultationRooms;
      } catch { return flowConfig.generalConsultationRooms; }
    })();
    const configuredRooms = (() => {
      try {
        const value = JSON.parse(localStorage.getItem('vce_hospital_rooms_v8') || 'null');
        return Array.isArray(value) ? value as RoomMaster[] : rooms;
      } catch { return rooms; }
    })();
    const cursorKey = 'vce_opd_consultation_room_last_index_v1';
    const storedCursor = Number.parseInt(localStorage.getItem(cursorKey) || '-1', 10);
    let cursor = Number.isInteger(storedCursor) ? storedCursor : -1;
    if (cursor < 0 && roomSequence.length) {
      const latestAssigned = [...storedPatients]
        .filter(item => item.consultationRoomStatus === 'Assigned' && item.assignedRoom)
        .sort((a, b) => new Date(b.consultationRoomAssignedAt || b.registrationTime || b.createdAt || 0).getTime() - new Date(a.consultationRoomAssignedAt || a.registrationTime || a.createdAt || 0).getTime())[0];
      const recoveredIndex = latestAssigned ? roomSequence.indexOf(latestAssigned.assignedRoom || '') : -1;
      if (recoveredIndex >= 0) cursor = recoveredIndex;
    }
    const localDay = patient.registrationTime?.slice(0, 10) || new Date().toISOString().slice(0, 10);
    const todayOpdTokens = storedPatients
      .filter(item => item.status === 'OPD' && (item.registrationTime || item.createdAt || '').slice(0, 10) === localDay)
      .map(item => Number.parseInt((item.tokenNumber || '').match(/^OPD-(\d+)/i)?.[1] || '0', 10));
    let nextTokenNumber = Math.max(0, ...todayOpdTokens) + 1;
    let assignedTokenNumber = `OPD-${String(nextTokenNumber).padStart(3, '0')}`;
    let uniqueVisitId = `OPD-${assignedTokenNumber}`;
    while (storedPatients.some(item => item.opdVisitId === uniqueVisitId)) {
      nextTokenNumber += 1;
      assignedTokenNumber = `OPD-${String(nextTokenNumber).padStart(3, '0')}`;
      uniqueVisitId = `OPD-${assignedTokenNumber}`;
    }

    const nextRoom = getNextAvailableConsultationRoom(roomSequence, configuredRooms, cursor);
    const assignedRoom = nextRoom?.roomNumber;
    if (nextRoom) cursor = nextRoom.index;

    const assignedPatient: Patient = {
      ...patient,
      tokenNumber: assignedTokenNumber,
      opdVisitId: uniqueVisitId,
      assignedRoom,
      consultationRoomStatus: assignedRoom ? 'Assigned' : 'Awaiting room assignment',
      consultationRoomAssignedAt: assignedRoom ? new Date().toISOString() : undefined,
      consultationRoomRequestedAt: assignedRoom ? undefined : patient.registrationTime || new Date().toISOString()
    };
    const queueOrderKey = 'vce_opd_registration_order_v1';
    const latestQueueOrder = Math.max(0, ...storedPatients.map(item => item.consultationRoomQueueOrder || 0), Number.parseInt(localStorage.getItem(queueOrderKey) || '0', 10) || 0);
    assignedPatient.consultationRoomQueueOrder = latestQueueOrder + 1;
    const nextPatients = [assignedPatient, ...storedPatients.filter(item => item.id !== patient.id)];
    localStorage.setItem('vce_patients_version', PATIENTS_STORAGE_VERSION);
    localStorage.setItem('vce_patients', JSON.stringify(nextPatients));
    localStorage.setItem(queueOrderKey, String(latestQueueOrder + 1));
    if (assignedRoom) localStorage.setItem(cursorKey, String(cursor));
    patientsRef.current = nextPatients;
    setPatients(nextPatients);
    return assignedPatient;
  });

  const assignWaitingOPDVisits = async () => withOPDAllocationLock(() => {
    let saved: Patient[];
    try {
      const value = JSON.parse(localStorage.getItem('vce_patients') || 'null');
      saved = Array.isArray(value) ? value as Patient[] : patientsRef.current;
    } catch { return; }
    const waiting = saved
      .filter(item => item.status === 'OPD' && item.consultationRoomStatus === 'Awaiting room assignment')
      .sort((a, b) => (a.consultationRoomQueueOrder ?? Number.MAX_SAFE_INTEGER) - (b.consultationRoomQueueOrder ?? Number.MAX_SAFE_INTEGER)
        || new Date(a.consultationRoomRequestedAt || a.registrationTime || a.createdAt || 0).getTime() - new Date(b.consultationRoomRequestedAt || b.registrationTime || b.createdAt || 0).getTime());
    if (!waiting.length) return;
    let configuredRooms = rooms;
    let roomSequence = flowConfig.generalConsultationRooms;
    try {
      const stored = JSON.parse(localStorage.getItem('vce_hospital_rooms_v8') || 'null');
      if (Array.isArray(stored)) configuredRooms = stored as RoomMaster[];
      const config = JSON.parse(localStorage.getItem('vce_patient_flow_config_v2') || 'null') as PatientFlowConfig | null;
      if (config?.generalConsultationRooms?.length) roomSequence = config.generalConsultationRooms;
    } catch { /* Use current in-memory room configuration. */ }
    const cursorKey = 'vce_opd_consultation_room_last_index_v1';
    let cursor = Number.parseInt(localStorage.getItem(cursorKey) || '-1', 10);
    if (!Number.isInteger(cursor)) cursor = -1;
    if (cursor < 0 && roomSequence.length) {
      const latestAssigned = [...saved]
        .filter(item => item.consultationRoomStatus === 'Assigned' && item.assignedRoom)
        .sort((a, b) => new Date(b.consultationRoomAssignedAt || b.registrationTime || b.createdAt || 0).getTime() - new Date(a.consultationRoomAssignedAt || a.registrationTime || a.createdAt || 0).getTime())[0];
      const recoveredIndex = latestAssigned ? roomSequence.indexOf(latestAssigned.assignedRoom || '') : -1;
      if (recoveredIndex >= 0) cursor = recoveredIndex;
    }
    let changed = false;
    const assignedByVisit = new Map<string, Patient>();
    waiting.forEach(patient => {
      const assignment = getNextAvailableConsultationRoom(roomSequence, configuredRooms, cursor);
      if (!assignment) return;
      cursor = assignment.index;
      changed = true;
      assignedByVisit.set(`${patient.id}::${patient.opdVisitId || ''}`, { ...patient, assignedRoom: assignment.roomNumber, consultationRoomStatus: 'Assigned', consultationRoomAssignedAt: new Date().toISOString(), consultationRoomRequestedAt: undefined });
    });
    if (!changed) return;
    const updated = saved.map(patient => assignedByVisit.get(`${patient.id}::${patient.opdVisitId || ''}`) || patient);
    localStorage.setItem('vce_patients', JSON.stringify(updated));
    localStorage.setItem(cursorKey, String(cursor));
    patientsRef.current = updated;
    setPatients(updated);
  });

  React.useEffect(() => {
    const syncSharedRegistrationData = (event: StorageEvent) => {
      if (event.key === 'vce_patients' && event.newValue) {
        try {
          const next = JSON.parse(event.newValue) as Patient[];
          if (Array.isArray(next)) {
            patientsRef.current = next;
            setPatients(next);
          }
        } catch { /* Ignore incomplete cross-tab writes. */ }
      }
      if (event.key === 'vce_hospital_rooms_v8' && event.newValue) {
        try {
          const next = JSON.parse(event.newValue) as RoomMaster[];
          if (Array.isArray(next)) setRooms(next.map(room => ({ ...room, category: normalizeRoomCategory(room.category) })));
        } catch { /* Ignore incomplete cross-tab writes. */ }
      }
      if (event.key === 'vce_patient_flow_config_v2' && event.newValue) {
        try { setFlowConfig(JSON.parse(event.newValue) as PatientFlowConfig); } catch { /* Keep current config. */ }
      }
    };
    window.addEventListener('storage', syncSharedRegistrationData);
    return () => window.removeEventListener('storage', syncSharedRegistrationData);
  }, []);

  const resetToDefaultPatients = () => {
    try {
      localStorage.setItem('vce_patients_version', PATIENTS_STORAGE_VERSION);
      localStorage.setItem('vce_patients', JSON.stringify(MOCK_PATIENTS));
      setPatients(MOCK_PATIENTS);
    } catch (e) {
      console.error('Failed to reset patients:', e);
    }
  };

  React.useEffect(() => {
    patientsRef.current = patients;
    try {
      localStorage.setItem('vce_patients', JSON.stringify(patients));
    } catch (e) {
      console.error('Failed to save patients to localStorage:', e);
    }
  }, [patients]);
  const [appointments, setAppointments] = useState<Appointment[]>(MOCK_APPOINTMENTS);
  const [inventory, setInventory] = useState<InventoryItem[]>(MOCK_INVENTORY);
  const [beds, setBeds] = useState<Bed[]>(MOCK_BEDS);
  const [labTests, setLabTests] = useState<LabTest[]>(MOCK_LAB_TESTS);
  const [labTestDefinitions, setLabTestDefinitions] = useState<LabTestDefinition[]>([
    { id: 'LD001', name: 'HbA1c', code: 'HBA1C', price: 450, referenceRange: '4.0-5.6%', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD002', name: 'Complete Blood Count', code: 'CBC', price: 300, referenceRange: 'Multiple', department: 'Hematology', assignedRoom: 'L01' },
    { id: 'LD003', name: 'Lipid Profile', code: 'LP', price: 800, referenceRange: 'Multiple', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD004', name: 'Thyroid Panel (T3, T4, TSH)', code: 'THY', price: 1200, referenceRange: 'Multiple', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD005', name: 'Liver Function Test', code: 'LFT', price: 750, referenceRange: 'Multiple', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD006', name: 'Renal Function Test', code: 'RFT', price: 700, referenceRange: 'Multiple', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD007', name: 'Urine Routine Examination', code: 'URE', price: 150, referenceRange: 'Normal', department: 'Clinical Pathology', assignedRoom: 'L01' },
    { id: 'LD008', name: 'Blood Group & Rh Type', code: 'BG', price: 100, referenceRange: 'O+/A+/etc', department: 'Hematology', assignedRoom: 'L01' },
    { id: 'LD009', name: 'Serum Ferritin', code: 'SF', price: 500, referenceRange: '30-400 ng/mL', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD010', name: 'C-Reactive Protein', code: 'CRP', price: 300, referenceRange: '< 3.0 mg/L', department: 'Immunology', assignedRoom: 'L01' },
    { id: 'LD011', name: 'Chest X-Ray PA View', code: 'CXR', price: 1000, referenceRange: 'Normal', department: 'Radiology', assignedRoom: 'D01' },
    { id: 'LD012', name: 'ECG 12 Lead', code: 'ECG', price: 450, referenceRange: 'Sinus Rhythm', department: 'Cardiology', assignedRoom: 'D01' },
    { id: 'LD013', name: 'Dengue NS1 Antigen', code: 'DNS1', price: 900, referenceRange: 'Negative', department: 'Serology', assignedRoom: 'L01' },
    { id: 'LD014', name: 'Vitamin D (25-OH)', code: 'VITD', price: 1500, referenceRange: '30-100 ng/mL', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD015', name: 'Fasting Blood Sugar', code: 'FBS', price: 80, referenceRange: '70-100 mg/dL', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD016', name: 'Post Prandial Blood Sugar', code: 'PPBS', price: 80, referenceRange: '< 140 mg/dL', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD017', name: 'HBA1C (Gold Standard)', code: 'HBA1CG', price: 800, referenceRange: '4-6%', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD018', name: 'Serum Electrolytes', code: 'SE', price: 550, referenceRange: 'Multiple', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD019', name: 'Hepatitis B (HBsAg)', code: 'HBSAG', price: 350, referenceRange: 'Non-reactive', department: 'Serology', assignedRoom: 'L01' },
    { id: 'LD020', name: 'HIV I & II Screening', code: 'HIV', price: 500, referenceRange: 'Non-reactive', department: 'Serology', assignedRoom: 'L01' },
    { id: 'LD021', name: 'Uric Acid', code: 'UA', price: 250, referenceRange: '3.5-7.2 mg/dL', department: 'Biochemistry', assignedRoom: 'L01' },
    { id: 'LD022', name: 'Calcium (Serum)', code: 'CA', price: 200, referenceRange: '8.5-10.5 mg/dL', department: 'Biochemistry', assignedRoom: 'L01' },
  ]);
  const [employees, setEmployees] = useState<Employee[]>(MOCK_EMPLOYEES);
  const [finance, setFinance] = useState<FinanceRecord[]>(() =>
    loadStoredArray<FinanceRecord>('vce_finance', MOCK_FINANCE).map(record => ({
      ...record,
      branchId: record.branchId && record.branchId !== 'consolidated' ? record.branchId : 'BR001'
    }))
  );
  const [suppliers, setSuppliers] = useState<Supplier[]>(MOCK_SUPPLIERS);
  const [invoices, setInvoices] = useState<Invoice[]>(() =>
    loadStoredArray<Invoice>('vce_invoices', MOCK_INVOICES).map(invoice => ({
      ...invoice,
      branchId: invoice.branchId && invoice.branchId !== 'consolidated' ? invoice.branchId : 'BR001'
    }))
  );
  React.useEffect(() => {
    try {
      localStorage.setItem('vce_finance', JSON.stringify(finance));
      localStorage.setItem('vce_invoices', JSON.stringify(invoices));
    } catch (error) {
      console.error('Failed to save financial records to localStorage:', error);
    }
  }, [finance, invoices]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(MOCK_PRESCRIPTIONS);
  const [billingItems, setBillingItems] = useState<BillingItem[]>(INITIAL_BILLING_ITEMS);
  const [surgeries, setSurgeries] = useState<Surgery[]>(MOCK_SURGERIES);
  const [ambulances, setAmbulances] = useState<Ambulance[]>(MOCK_AMBULANCES);
  const [campaigns, setCampaigns] = useState<Campaign[]>(MOCK_CAMPAIGNS);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);

  // Filtering Logic
  const filteredPatients = React.useMemo(() => {
    if (activeBranchId === 'consolidated') return patients;
    return patients.filter(x => !x.branchId || x.branchId === activeBranchId);
  }, [patients, activeBranchId]);
  const filteredAppointments = React.useMemo(() => activeBranchId === 'consolidated' ? appointments : appointments.filter(x => x.branchId === activeBranchId), [appointments, activeBranchId]);
  const filteredInventory = React.useMemo(() => activeBranchId === 'consolidated' ? inventory : inventory.filter(x => x.branchId === activeBranchId), [inventory, activeBranchId]);
  const filteredBeds = React.useMemo(() => activeBranchId === 'consolidated' ? beds : beds.filter(x => x.branchId === activeBranchId), [beds, activeBranchId]);
  const filteredLabTests = React.useMemo(() => activeBranchId === 'consolidated' ? labTests : labTests.filter(x => x.branchId === activeBranchId), [labTests, activeBranchId]);
  const filteredEmployees = React.useMemo(() => activeBranchId === 'consolidated' ? employees : employees.filter(x => x.branchId === activeBranchId), [employees, activeBranchId]);
  const filteredFinance = React.useMemo(() => activeBranchId === 'consolidated' ? finance : finance.filter(x => x.branchId === activeBranchId), [finance, activeBranchId]);
  const filteredInvoices = React.useMemo(() => activeBranchId === 'consolidated' ? invoices : invoices.filter(x => x.branchId === activeBranchId), [invoices, activeBranchId]);
  const filteredPrescriptions = React.useMemo(() => activeBranchId === 'consolidated' ? prescriptions : prescriptions.filter(x => x.branchId === activeBranchId), [prescriptions, activeBranchId]);
  const filteredSurgeries = React.useMemo(() => activeBranchId === 'consolidated' ? surgeries : surgeries.filter(x => x.branchId === activeBranchId), [surgeries, activeBranchId]);
  const filteredAmbulances = React.useMemo(() => activeBranchId === 'consolidated' ? ambulances : ambulances.filter(x => x.branchId === activeBranchId), [ambulances, activeBranchId]);
  const filteredCampaigns = React.useMemo(() => activeBranchId === 'consolidated' ? campaigns : campaigns.filter(x => x.branchId === activeBranchId), [campaigns, activeBranchId]);
  const filteredAdmissions = React.useMemo(() => activeBranchId === 'consolidated' ? admissions : admissions.filter(x => x.branchId === activeBranchId), [admissions, activeBranchId]);
  const filteredPurchaseOrders = React.useMemo(() => activeBranchId === 'consolidated' ? purchaseOrders : purchaseOrders.filter(x => x.branchId === activeBranchId), [purchaseOrders, activeBranchId]);

  const [databases, setDatabases] = useState<DatabaseInstance[]>([]);
  const [userDbMappings, setUserDbMappings] = useState<UserDatabaseMapping[]>([]);
  const [savedQueries, setSavedQueries] = useState<SavedQuery[]>([]);
  const [dynamicModules, setDynamicModules] = useState<DynamicModuleConfig[]>([]);
  const [rolesPermissions, setRolesPermissions] = useState<Record<string, ModulePermissions>>(INITIAL_ROLE_PERMISSIONS);
  const [bedCategories, setBedCategories] = useState<BedCategory[]>(INITIAL_BED_CATEGORIES);
  const [availableRoles, setAvailableRoles] = useState<string[]>(Object.values(UserRole));
  const [shops, setShops] = useState<Shop[]>(MOCK_SHOPS);
  const [itemGroups, setItemGroups] = useState<ItemGroup[]>(MOCK_ITEM_GROUPS);
  const [itemCategories, setItemCategories] = useState<ItemCategory[]>(MOCK_ITEM_CATEGORIES);
  const [itemUnits, setItemUnits] = useState<ItemUnit[]>(MOCK_ITEM_UNITS);
  const currency: 'BDT' = 'BDT';
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(MOCK_ATTENDANCE);
  const [leaves, setLeaves] = useState<LeaveRequest[]>(MOCK_LEAVES);
  const [payroll, setPayroll] = useState<PayrollRecord[]>(MOCK_PAYROLL);
  const [biometricMachines, setBiometricMachines] = useState<BiometricMachine[]>(MOCK_BIOMETRIC);
  const [companies, setCompanies] = useState<Company[]>(MOCK_COMPANIES);
  const [branches, setBranches] = useState<Branch[]>(MOCK_BRANCHES);
  const [dateFormat, setDateFormat] = useState<'DD/MM/YYYY' | 'YYYY-MM-DD'>(() => {
    const savedFormat = localStorage.getItem('vce_system_date_format_v2');
    return savedFormat === 'YYYY-MM-DD' ? 'YYYY-MM-DD' : 'DD/MM/YYYY';
  });

  useEffect(() => {
    localStorage.setItem('vce_system_date_format_v2', dateFormat);
  }, [dateFormat]);

  const FLOW_CONFIG_KEY = 'vce_patient_flow_config_v2';
  const ROOMS_CONFIG_KEY = 'vce_hospital_rooms_v8';

  const [flowConfig, setFlowConfig] = useState<PatientFlowConfig>(() => {
    try {
      const saved = localStorage.getItem(FLOW_CONFIG_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse flowConfig from localStorage', e);
    }
    return DEFAULT_FLOW_CONFIG;
  });

  const [rooms, setRooms] = useState<RoomMaster[]>(() => {
    try {
      const saved = localStorage.getItem(ROOMS_CONFIG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Normalize categories and merge any newly added rooms
          const existingIds = new Set(parsed.map((r: RoomMaster) => r.id));
          const normalized = parsed.map((r: RoomMaster) => ({
            ...r,
            category: normalizeRoomCategory(r.category)
          }));
          INITIAL_ROOMS.forEach(initR => {
            if (!existingIds.has(initR.id)) {
              normalized.push(initR);
            }
          });
          return normalized;
        }
      }
    } catch (e) {
      console.error('Failed to parse rooms from localStorage', e);
    }
    return INITIAL_ROOMS;
  });
  const [wards, setWards] = useState<WardMaster[]>(INITIAL_WARDS);
  const [floors, setFloors] = useState<FloorMaster[]>(INITIAL_FLOORS);

  React.useEffect(() => {
    void assignWaitingOPDVisits();
  }, [rooms, flowConfig.generalConsultationRooms]);

  const formatCurrency = (amount: number) => `৳${amount.toLocaleString('en-BD')}`;

  const hasPermission = useCallback((module: string, action: keyof ActionPermission): boolean => {
    if (role === UserRole.SUPER_ADMIN) return true;

    // If currentUser is just the role name, we can't easily find a specific employee
    // unless we assume the employee name matches the role for the sake of this demo
    // or we just rely on role-based permissions.
    const user = employees.find(e => e.name === currentUser || e.role === role);
    const perms = user?.customPermissions || rolesPermissions[role] || {};
    const modulePerms = perms[module];
    return !!modulePerms?.[action];
  }, [role, currentUser, employees, rolesPermissions]);

  const addPatient = (p: Patient) => {
    const branchToUse = p.branchId || (activeBranchId && activeBranchId !== 'consolidated' ? activeBranchId : 'BR001');
    const patientWithBranch: Patient = {
      ...p,
      branchId: branchToUse,
      createdAt: p.createdAt || new Date().toISOString()
    };
    setPatients(prev => [patientWithBranch, ...prev]);
  };
  const updatePatient = (id: string, updates: Partial<Patient>) => setPatients(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  const deletePatient = (id: string) => setPatients(prev => prev.filter(p => p.id !== id));

  const addBed = (b: Bed) => setBeds(prev => [...prev, b]);
  const updateBed = (id: string, updates: Partial<Bed>) => setBeds(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
  const deleteBed = (id: string) => setBeds(prev => prev.filter(b => b.id !== id));

  const addWard = (w: WardMaster) => setWards(prev => [...prev, w]);
  const updateWard = (id: string, updates: Partial<WardMaster>) => setWards(prev => prev.map(w => w.id === id ? { ...w, ...updates } : w));
  const deleteWard = (id: string) => setWards(prev => prev.filter(w => w.id !== id));

  const addFloor = (f: FloorMaster) => setFloors(prev => [...prev, f]);
  const updateFloor = (id: string, updates: Partial<FloorMaster>) => setFloors(prev => prev.map(f => f.id === id ? { ...f, ...updates } : f));
  const deleteFloor = (id: string) => setFloors(prev => prev.filter(f => f.id !== id));

  const addRoom = (r: RoomMaster) => setRooms(prev => {
    const next = [...prev, r];
    try { localStorage.setItem(ROOMS_CONFIG_KEY, JSON.stringify(next)); } catch {}
    return next;
  });
  const updateRoom = (id: string, updates: Partial<RoomMaster>) => setRooms(prev => {
    const next = prev.map(r => r.id === id ? { ...r, ...updates } : r);
    try { localStorage.setItem(ROOMS_CONFIG_KEY, JSON.stringify(next)); } catch {}
    return next;
  });
  const deleteRoom = (id: string) => setRooms(prev => {
    const next = prev.filter(r => r.id !== id);
    try { localStorage.setItem(ROOMS_CONFIG_KEY, JSON.stringify(next)); } catch {}
    return next;
  });

  const toggleRoomActive = (roomId: string) => {
    setRooms(prev => {
      const next = prev.map(r => r.id === roomId ? { ...r, isActive: r.isActive === false ? true : false } : r);
      try { localStorage.setItem(ROOMS_CONFIG_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const setCategoryRoomsActive = (categoryName: string, active: boolean) => {
    setRooms(prev => {
      const next = prev.map(r => {
        const norm = normalizeRoomCategory(r.category);
        if (norm === categoryName || r.category === categoryName) {
          return { ...r, isActive: active };
        }
        return r;
      });
      try { localStorage.setItem(ROOMS_CONFIG_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const updateFlowConfig = (updates: Partial<PatientFlowConfig>) => {
    setFlowConfig(prev => {
      const next = { ...prev, ...updates };
      try { localStorage.setItem(FLOW_CONFIG_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const resetFlowConfig = () => {
    setFlowConfig(DEFAULT_FLOW_CONFIG);
    setRooms(INITIAL_ROOMS);
    try {
      localStorage.setItem(FLOW_CONFIG_KEY, JSON.stringify(DEFAULT_FLOW_CONFIG));
      localStorage.setItem(ROOMS_CONFIG_KEY, JSON.stringify(INITIAL_ROOMS));
    } catch {}
  };

  const getVatRoomForGender = (gender: string): string => {
    const isMale = gender?.toLowerCase() === 'male';
    const primary = isMale ? flowConfig.vatRooms.male : flowConfig.vatRooms.female;
    const roomObj = rooms.find(r => r.roomNumber === primary && normalizeRoomCategory(r.category) === 'Visual Acuity Test (VAT)');
    if (roomObj && roomObj.isActive === false) {
      const alternate = isMale ? flowConfig.vatRooms.female : flowConfig.vatRooms.male;
      const altObj = rooms.find(r => r.roomNumber === alternate && normalizeRoomCategory(r.category) === 'Visual Acuity Test (VAT)');
      if (altObj && altObj.isActive !== false) {
        return alternate;
      }
    }
    return primary;
  };

  const getGeneralConsultationRoom = (preferred?: string): string => {
    const activeRooms = rooms.filter(
      r => (flowConfig.generalConsultationRooms.includes(r.roomNumber) || normalizeRoomCategory(r.category) === 'General Consultation Rooms') && r.isActive !== false
    );
    if (preferred && activeRooms.some(r => r.roomNumber === preferred)) {
      return preferred;
    }
    if (activeRooms.length === 0) {
      return flowConfig.generalConsultationRooms[0] || '9-A';
    }
    const leastLoaded = activeRooms.reduce((prev, curr) => (prev.currentLoad <= curr.currentLoad ? prev : curr));
    return leastLoaded.roomNumber;
  };

  const getSpecializedClinicRoom = (specialty: 'Cataract' | 'Retina' | 'Glaucoma' | 'Cornea' | string): string => {
    const found = flowConfig.specializedClinics.find(
      c => c.specialty.toLowerCase() === specialty.toLowerCase() || c.clinic.toLowerCase().includes(specialty.toLowerCase())
    );
    const target = found ? found.roomNumber : '22';
    return target;
  };

  const getPostOpFollowupRoom = (surgeryType?: 'Cataract' | 'Retina' | 'Glaucoma' | 'Cornea' | string): string => {
    const found = flowConfig.postOpFollowupRooms.find(
      p => p.surgeryType.toLowerCase() === (surgeryType || 'cataract').toLowerCase()
    );
    const target = found ? found.roomNumber : '14';
    const roomObj = rooms.find(r => r.roomNumber === target && normalizeRoomCategory(r.category) === 'Post-Operative Follow-up');
    if (roomObj && roomObj.isActive === false) {
      const activeFU = rooms.find(r => normalizeRoomCategory(r.category) === 'Post-Operative Follow-up' && r.isActive !== false);
      if (activeFU) return activeFU.roomNumber;
    }
    return target;
  };

  const getBillingCounter = (): string => {
    const activeCounters = rooms.filter(
      r => (flowConfig.billingCounters.includes(r.roomNumber) || normalizeRoomCategory(r.category) === 'Billing Counters') && r.isActive !== false
    );
    if (activeCounters.length === 0) return flowConfig.billingCounters[0] || '08';
    const leastLoaded = activeCounters.reduce((prev, curr) => (prev.currentLoad <= curr.currentLoad ? prev : curr));
    return leastLoaded.roomNumber;
  };

  const getNextRefractionRoom = (): string => {
    const activeRefractionRooms = rooms.filter(
      r => (flowConfig.refractionRooms.includes(r.roomNumber) || normalizeRoomCategory(r.category) === 'Refraction Rooms') && r.isActive !== false
    );
    if (activeRefractionRooms.length === 0) return '36';

    const nextIndex = (flowConfig.lastRefractionRoomIndex + 1) % activeRefractionRooms.length;
    const assigned = activeRefractionRooms[nextIndex];

    setFlowConfig(prev => {
      const next = { ...prev, lastRefractionRoomIndex: nextIndex };
      try { localStorage.setItem(FLOW_CONFIG_KEY, JSON.stringify(next)); } catch {}
      return next;
    });

    return assigned.roomNumber;
  };

  const getInvestigationRoomsForTests = (testNames: string[]): string[] => {
    if (!testNames || testNames.length === 0) return [];
    const activeInvRooms = rooms.filter(r => normalizeRoomCategory(r.category) === 'Investigation Rooms' && r.isActive !== false);
    const activeInvNums = new Set(activeInvRooms.map(r => r.roomNumber));
    const matched = new Set<string>();
    testNames.forEach(tName => {
      const lower = tName.toLowerCase();
      flowConfig.investigationRooms.forEach(inv => {
        if (activeInvNums.has(inv.roomNumber) && inv.tests.some(t => lower.includes(t.toLowerCase()) || t.toLowerCase().includes(lower))) {
          matched.add(inv.roomNumber);
        }
      });
    });
    if (matched.size === 0 && activeInvRooms.length > 0) {
      matched.add(activeInvRooms[0].roomNumber);
    }
    return Array.from(matched);
  };

  const progressPatientFlow = (
    patientId: string,
    nextStage: PatientFlowStage,
    assignedRoom?: string,
    extra?: Partial<Patient>
  ) => {
    setPatients(prev => {
      const next = prev.map(p => {
        if (p.id !== patientId) return p;
        return {
          ...p,
          ...extra,
          flowStage: nextStage,
          currentRoom: assignedRoom || p.currentRoom || p.assignedRoom,
          assignedRoom: assignedRoom || p.assignedRoom
        };
      });
      try { localStorage.setItem('vce_patients', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const transferPatientToSpecializedClinic: DataContextType['transferPatientToSpecializedClinic'] = (
    patientId, clinic, roomNumber, fromRoom, notes = '', workSnapshot = {}
  ) => {
    const clinicMapping = flowConfig.specializedClinics.find(item =>
      item.clinic === clinic || item.specialty === clinic
    );
    const configuredRoom = clinicMapping && rooms.find(room =>
      room.roomNumber === clinicMapping.roomNumber && normalizeRoomCategory(room.category) === 'Specialized Clinics'
    );
    if (!clinicMapping || clinicMapping.roomNumber !== roomNumber || !configuredRoom || configuredRoom.isActive === false) {
      return { ok: false, error: `The configured room for ${clinic} is unavailable. No transfer was saved; please retry after checking Room Master.` };
    }

    const current = patientsRef.current;
    const existing = current.find(item => item.id === patientId);
    if (!existing) return { ok: false, error: 'The patient record is no longer available. Refresh the queue and retry.' };

    // An already committed retry is successful but does not create another queue entry or transfer record.
    if (existing.flowStage === 'Specialized Clinic' &&
      (existing.currentRoom || existing.assignedRoom) === roomNumber &&
      existing.specializedClinicQueueStatus === 'Waiting' && existing.referredClinic === clinicMapping.clinic) {
      return { ok: true, alreadyTransferred: true };
    }

    const now = new Date().toISOString();
    const visitId = existing.opdVisitId || (existing.tokenNumber ? `OPD-${existing.tokenNumber}` : `OPD-${existing.id}`);
    const transferId = `${visitId}-${roomNumber}`;
    const transfer = {
      id: transferId,
      visitId,
      clinic: clinicMapping.clinic,
      roomNumber,
      fromRoom,
      transferredAt: now,
      transferredBy: currentUser || role || 'OPD Staff',
      ...(notes.trim() ? { notes: notes.trim() } : {})
    };
    const nextPatient: Patient = {
      ...existing,
      ...workSnapshot,
      opdVisitId: visitId,
      flowStage: 'Specialized Clinic',
      currentRoom: roomNumber,
      assignedRoom: roomNumber,
      referredClinic: clinicMapping.clinic,
      specializedClinicQueueStatus: 'Waiting',
      specializedClinicTransferHistory: [
        ...(existing.specializedClinicTransferHistory || []).filter(item => item.id !== transferId),
        transfer
      ]
    };
    const next = current.map(item => item.id === patientId ? nextPatient : item);
    const previousSerialized = JSON.stringify(current);
    try {
      const serialized = JSON.stringify(next);
      localStorage.setItem('vce_patients', serialized);
      const persisted = JSON.parse(localStorage.getItem('vce_patients') || 'null') as Patient[] | null;
      const persistedPatient = persisted?.find(item => item.id === patientId);
      if (!persistedPatient || persistedPatient.flowStage !== 'Specialized Clinic' || persistedPatient.currentRoom !== roomNumber || persistedPatient.specializedClinicQueueStatus !== 'Waiting') {
        throw new Error('Saved patient transfer could not be verified.');
      }
      patientsRef.current = next;
      setPatients(next);
      return { ok: true };
    } catch (error) {
      try { localStorage.setItem('vce_patients', previousSerialized); } catch { /* Original queue state remains in React memory. */ }
      return { ok: false, error: `Transfer could not be saved. Your work is still available; please retry${error instanceof Error ? ` (${error.message})` : ''}.` };
    }
  };

  const addLabTest = (t: LabTest) => {
    setLabTests(prev => [t, ...prev]);
    // Automation: If patient is IPD, add test to their running bill
    const admission = admissions.find(a => a.patientId === t.patientId && a.status === 'Active');
    if (admission && t.price) {
      addAdmissionItem(admission.id, { id: t.id, description: `Lab Test: ${t.testName}`, qty: 1, price: t.price });
    }
  };
  const updateLabTest = (id: string, updates: Partial<LabTest>) => setLabTests(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  const addLabTestDefinition = (d: LabTestDefinition) => setLabTestDefinitions(prev => [...prev, d]);
  const updateLabTestDefinition = (id: string, updates: Partial<LabTestDefinition>) => setLabTestDefinitions(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));

  const resolveBranchId = (branchId?: string) =>
    branchId && branchId !== 'consolidated'
      ? branchId
      : (activeBranchId && activeBranchId !== 'consolidated' ? activeBranchId : 'BR001');
  const addTransaction = (r: FinanceRecord) =>
    setFinance(prev => [{ ...r, branchId: resolveBranchId(r.branchId) }, ...prev]);
  const addInvoice = (i: Invoice) =>
    setInvoices(prev => [{ ...i, branchId: resolveBranchId(i.branchId) }, ...prev]);
  const updateInvoice = (id: string, u: Partial<Invoice>) => setInvoices(prev => prev.map(inv =>
    inv.id === id
      ? { ...inv, ...u, branchId: resolveBranchId(u.branchId || inv.branchId) }
      : inv
  ));
  const deleteInvoice = (id: string) => setInvoices(prev => prev.filter(i => i.id !== id));

  const addPrescription = (r: Prescription) => setPrescriptions(prev => [r, ...prev]);
  const addBillingItem = (i: BillingItem) => setBillingItems(prev => [...prev, i]);
  const updateBillingItem = (id: string, u: Partial<BillingItem>) => setBillingItems(prev => prev.map(item => item.id === id ? { ...item, ...u } : item));
  const deleteBillingItem = (id: string) => setBillingItems(prev => prev.filter(item => item.id !== id));

  const addEmployee = (e: Employee) => setEmployees(prev => [e, ...prev]);
  const updateEmployee = (id: string, u: Partial<Employee>) => setEmployees(prev => prev.map(e => e.id === id ? { ...e, ...u } : e));
  const deleteEmployee = (id: string) => setEmployees(prev => prev.filter(e => e.id !== id));

  const addRole = (n: string) => setAvailableRoles(prev => [...prev, n]);
  const deleteRole = (n: string) => setAvailableRoles(prev => prev.filter(r => r !== n));
  const updateRolePermissions = (n: string, p: ModulePermissions) => setRolesPermissions(prev => ({ ...prev, [n]: p }));
  const updateEmployeeCustomPermissions = (id: string, p: ModulePermissions | undefined) => setEmployees(prev => prev.map(e => e.id === id ? { ...e, customPermissions: p } : e));

  const addSurgery = (s: Surgery) => setSurgeries(prev => [...prev, s]);
  const updateSurgery = (id: string, u: Partial<Surgery>) => {
    setSurgeries(prev => prev.map(s => {
      if (s.id === id) {
        const updated = { ...s, ...u };
        // Automation: If surgery marked as Completed, update patient visit history
        if (u.status === 'Completed' && s.status !== 'Completed') {
          const patient = patients.find(p => p.id === s.patientId);
          if (patient) {
            const log: VisitLog = {
              id: `SV-${Date.now()}`,
              date: new Date().toISOString().split('T')[0],
              doctorName: s.surgeon,
              diagnosis: patient.diagnosis || 'Surgical Procedure',
              treatment: `Surgery: ${s.procedure}`,
              notes: 'Patient successfully underwent surgical procedure.'
            };
            updatePatient(patient.id, {
              visitHistory: [log, ...(patient.visitHistory || [])],
              lastVisit: log.date,
              status: 'Discharged'
            });
          }
        }
        return updated;
      }
      return s;
    }));
  };
  const deleteSurgery = (id: string) => setSurgeries(prev => prev.filter(s => s.id !== id));

  const addAmbulance = (a: Ambulance) => setAmbulances(prev => [...prev, a]);
  const updateAmbulance = (id: string, u: Partial<Ambulance>) => setAmbulances(prev => prev.map(a => a.id === id ? { ...a, ...u } : a));
  const deleteAmbulance = (id: string) => setAmbulances(prev => prev.filter(a => a.id !== id));

  const addCampaign = (c: Campaign) => setCampaigns(prev => [...prev, c]);
  const updateCampaign = (id: string, u: Partial<Campaign>) => setCampaigns(prev => prev.map(c => c.id === id ? { ...c, ...u } : c));
  const deleteCampaign = (id: string) => setCampaigns(prev => prev.filter(c => c.id !== id));

  const updateInventory = (id: string, u: Partial<InventoryItem>) => setInventory(prev => prev.map(i => i.id === id ? { ...i, ...u } : i));
  const addInventoryItem = (i: InventoryItem) => setInventory(prev => [...prev, i]);
  const addSupplier = (s: Supplier) => setSuppliers(prev => [...prev, s]);
  const addPurchaseOrder = (p: PurchaseOrder) => setPurchaseOrders(prev => [...prev, p]);

  const addAppointment = (a: Appointment) => setAppointments(prev => [...prev, a]);

  /**
   * Updated to automatically link completed appointments to Patient's visitHistory
   */
  const updateAppointment = (id: string, updates: Partial<Appointment>) => {
    setAppointments(prev => prev.map(a => {
      if (a.id === id) {
        const updated = { ...a, ...updates };

        // If status changes to Completed, add to patient's visit history
        if (updates.status === 'Completed' && a.status !== 'Completed') {
          const patient = patients.find(p => p.id === a.patientId);
          if (patient) {
            const log: VisitLog = {
              id: `V-${Date.now()}`,
              date: new Date().toISOString().split('T')[0],
              doctorName: a.doctorName,
              diagnosis: patient.diagnosis || 'General Consultation',
              treatment: a.type,
              notes: a.notes || 'Auto-generated from completed appointment.'
            };
            updatePatient(patient.id, {
              visitHistory: [log, ...(patient.visitHistory || [])],
              lastVisit: log.date
            });
          }
        }
        return updated;
      }
      return a;
    }));
  };

  const addAdmission = (a: Admission) => setAdmissions(prev => [{ ...a, billItems: a.billItems || [] }, ...prev]);
  const updateAdmission = (id: string, u: Partial<Admission>) => {
    setAdmissions(prev => prev.map(a => {
      if (a.id === id) {
        const updated = { ...a, ...u };
        if (u.status === 'Discharged' && a.status !== 'Discharged') {
          updatePatient(a.patientId, { status: 'Discharged' });
        }
        return updated;
      }
      return a;
    }));
  };
  const deleteAdmission = (id: string) => setAdmissions(prev => prev.filter(a => a.id !== id));
  const addAdmissionItem = (admissionId: string, item: InvoiceItem) => {
    setAdmissions(prev => prev.map(a => {
      if (a.id === admissionId) {
        const existing = a.billItems.find(i => i.id === item.id);
        if (existing) {
          return { ...a, billItems: a.billItems.map(i => i.id === item.id ? { ...i, qty: i.qty + item.qty } : i) };
        }
        return { ...a, billItems: [...a.billItems, item] };
      }
      return a;
    }));
  };

  const addDatabase = (d: DatabaseInstance) => setDatabases(prev => [...prev, d]);
  const updateDatabase = (id: string, u: Partial<DatabaseInstance>) => setDatabases(prev => prev.map(d => d.id === id ? { ...d, ...u } : d));
  const deleteDatabase = (id: string) => setDatabases(prev => prev.filter(d => d.id !== id));
  const updateUserDbMapping = (m: UserDatabaseMapping) => setUserDbMappings(prev => [...prev.filter(x => x.userId !== m.userId || x.dbId !== m.dbId), m]);
  const saveSqlQuery = (q: SavedQuery) => setSavedQueries(prev => [...prev.filter(x => x.id !== q.id), q]);
  const deleteSqlQuery = (id: string) => setSavedQueries(prev => prev.filter(q => q.id !== id));
  const updateDynamicModule = (c: DynamicModuleConfig) => setDynamicModules(prev => [...prev.filter(x => x.moduleId !== c.moduleId), c]);

  const addBedCategory = (c: BedCategory) => setBedCategories(prev => [...prev, c]);
  const updateBedCategory = (id: string, u: Partial<BedCategory>) => setBedCategories(prev => prev.map(c => c.id === id ? { ...c, ...u } : c));
  const deleteBedCategory = (id: string) => setBedCategories(prev => prev.filter(c => c.id !== id));

  const addCompany = (c: Company) => setCompanies(prev => [...prev, c]);
  const updateCompany = (id: string, u: Partial<Company>) => setCompanies(prev => prev.map(c => c.id === id ? { ...c, ...u } : c));
  const deleteCompany = (id: string) => setCompanies(prev => prev.filter(c => c.id !== id));

  const addBranch = (b: Branch) => setBranches(prev => [...prev, b]);
  const updateBranch = (id: string, u: Partial<Branch>) => setBranches(prev => prev.map(b => b.id === id ? { ...b, ...u } : b));
  const deleteBranch = (id: string) => setBranches(prev => prev.filter(b => b.id !== id));

  const addShop = (s: Shop) => setShops(prev => [...prev, s]);
  const updateShop = (id: string, u: Partial<Shop>) => setShops(prev => prev.map(s => s.id === id ? { ...s, ...u } : s));
  const deleteShop = (id: string) => setShops(prev => prev.filter(s => s.id !== id));

  const addItemGroup = (g: ItemGroup) => setItemGroups(prev => [...prev, g]);
  const updateItemGroup = (id: string, u: Partial<ItemGroup>) => setItemGroups(prev => prev.map(g => g.id === id ? { ...g, ...u } : g));
  const deleteItemGroup = (id: string) => setItemGroups(prev => prev.filter(g => g.id !== id));

  const addItemCategory = (c: ItemCategory) => setItemCategories(prev => [...prev, c]);
  const updateItemCategory = (id: string, u: Partial<ItemCategory>) => setItemCategories(prev => prev.map(c => c.id === id ? { ...c, ...u } : c));
  const deleteItemCategory = (id: string) => setItemCategories(prev => prev.filter(c => c.id !== id));

  const addItemUnit = (u: ItemUnit) => setItemUnits(prev => [...prev, u]);
  const updateItemUnit = (id: string, updates: Partial<ItemUnit>) => setItemUnits(prev => prev.map(u => u.id === id ? { ...u, ...updates } : u));
  const deleteItemUnit = (id: string) => setItemUnits(prev => prev.filter(u => u.id !== id));

  const addAttendance = (r: AttendanceRecord) => setAttendance(prev => [r, ...prev]);
  const updateLeave = (id: string, u: Partial<LeaveRequest>) => setLeaves(prev => prev.map(l => l.id === id ? { ...l, ...u } : l));
  const addLeave = (r: LeaveRequest) => setLeaves(prev => [r, ...prev]);
  const addPayroll = (r: PayrollRecord) => setPayroll(prev => [r, ...prev]);
  const updatePayroll = (id: string, u: Partial<PayrollRecord>) => setPayroll(prev => prev.map(p => p.id === id ? { ...p, ...u } : p));
  const deletePayroll = (id: string) => setPayroll(prev => prev.filter(p => p.id !== id));
  const testBiometricMachine = async (id: string) => {
    // Simulate API call to machine
    await new Promise(resolve => setTimeout(resolve, 1500));
    const m = biometricMachines.find(x => x.id === id);
    if (!m) return false;
    updateRoom(id, { currentLoad: 0 }); // Just to trigger a state update in some related entity if needed, or just return true
    return true;
  };

  const getRecommendedOPDRoom = (type: 'OPD' | 'Camp' | 'Lab' | 'Diagnosis') => {
    const typeRooms = rooms.filter(r => r.type === type);
    if (typeRooms.length === 0) return undefined;
    return typeRooms.reduce((prev, curr) => prev.currentLoad < curr.currentLoad ? prev : curr);
  };

  // Fixed: Removed erroneous AuthContext.Provider wrapper that was re-providing Auth data incorrectly
  return (
    <DataContext.Provider value={{
      patients: filteredPatients, appointments: filteredAppointments, inventory: filteredInventory, beds: filteredBeds,
      wards, floors, rooms, labTests: filteredLabTests, labTestDefinitions, employees: filteredEmployees, finance: filteredFinance,
      suppliers, invoices: filteredInvoices, prescriptions: filteredPrescriptions, billingItems,
      surgeries: filteredSurgeries, ambulances: filteredAmbulances, campaigns: filteredCampaigns,
      purchaseOrders: filteredPurchaseOrders, admissions: filteredAdmissions, databases, userDbMappings, savedQueries, dynamicModules,
      rolesPermissions, bedCategories, availableRoles,
      shops, itemGroups, itemCategories, itemUnits, attendance, leaves, payroll, biometricMachines, companies, branches,
      currency, dateFormat, setDateFormat, formatCurrency,
      addPatient, saveOPDRegistration, updatePatient, deletePatient, resetToDefaultPatients, addBed, updateBed, deleteBed, addWard, updateWard, deleteWard, addFloor, updateFloor, deleteFloor, addRoom, updateRoom, deleteRoom,
      addLabTest, updateLabTest, addLabTestDefinition, updateLabTestDefinition, addTransaction, addInvoice, updateInvoice, deleteInvoice, addPrescription, addBillingItem, updateBillingItem, deleteBillingItem,
      addEmployee, updateEmployee, deleteEmployee, addRole, deleteRole, updateRolePermissions, updateEmployeeCustomPermissions,
      addSurgery, updateSurgery, deleteSurgery, addAmbulance, updateAmbulance, deleteAmbulance, addCampaign, updateCampaign, deleteCampaign, updateInventory, addInventoryItem, addSupplier, addPurchaseOrder, addAppointment, updateAppointment,
      addAdmission, updateAdmission, deleteAdmission, addAdmissionItem,
      addDatabase, updateDatabase, deleteDatabase, updateUserDbMapping, saveSqlQuery, deleteSqlQuery, updateDynamicModule,
      addBedCategory, updateBedCategory, deleteBedCategory,
      addShop, updateShop, deleteShop, addItemGroup, updateItemGroup, deleteItemGroup,
      addItemCategory, updateItemCategory, deleteItemCategory, addItemUnit, updateItemUnit, deleteItemUnit,
      addAttendance, updateLeave, addLeave, addPayroll, updatePayroll, deletePayroll, testBiometricMachine,
      addCompany, updateCompany, deleteCompany, addBranch, updateBranch, deleteBranch,
      getRecommendedOPDRoom, hasPermission,
      flowConfig, updateFlowConfig, resetFlowConfig,
      getNextRefractionRoom, getVatRoomForGender, getGeneralConsultationRoom,
      getSpecializedClinicRoom, getPostOpFollowupRoom, getBillingCounter,
      getInvestigationRoomsForTests, progressPatientFlow, transferPatientToSpecializedClinic, toggleRoomActive, setCategoryRoomsActive
    }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData must be used within a DataProvider');
  return context;
};
