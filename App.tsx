
import React, { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import CommandPalette from './components/CommandPalette';
import ProtectedRoute from './components/ProtectedRoute';
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Patients = lazy(() => import('./pages/Patients'));
const Registration = lazy(() => import('./pages/Registration'));
const Pharmacy = lazy(() => import('./pages/Pharmacy'));
const OPD = lazy(() => import('./pages/OPD'));
const VATRoomManagement = lazy(() => import('./pages/VATRoomManagement'));
const RefractionRoomManagement = lazy(() => import('./pages/RefractionRoomManagement'));
const PostOpFollowupManagement = lazy(() => import('./pages/PostOpFollowupManagement'));
const GeneralDoctors = lazy(() => import('./pages/GeneralDoctors'));
const IPD = lazy(() => import('./pages/IPD'));
const Lab = lazy(() => import('./pages/Lab'));
const Appointments = lazy(() => import('./pages/Appointments'));
const Campaigns = lazy(() => import('./pages/Campaigns'));
const CampFHFEntry = lazy(() => import('./pages/CampFHFEntry'));
const CampMISReport = lazy(() => import('./pages/CampMISReport'));
const Reports = lazy(() => import('./pages/Reports'));
const OT = lazy(() => import('./pages/OT'));
const HR = lazy(() => import('./pages/HR'));
const Ambulance = lazy(() => import('./pages/Ambulance'));
const Finance = lazy(() => import('./pages/Finance'));
const Billing = lazy(() => import('./pages/Billing'));
const EPrescription = lazy(() => import('./pages/EPrescription'));
const EMR = lazy(() => import('./pages/EMR'));
const Settings = lazy(() => import('./pages/Settings'));
const SystemSettingsDemo = lazy(() => import('./pages/SystemSettingsDemo'));
const DatabasePanel = lazy(() => import('./pages/DatabasePanel'));
const MigrationBridge = lazy(() => import('./pages/MigrationBridge'));
const UserManual = lazy(() => import('./pages/UserManual'));
const Login = lazy(() => import('./pages/Login'));
const PatientPortal = lazy(() => import('./pages/PatientPortal'));
const BranchManagement = lazy(() => import('./pages/BranchManagement'));
const SuperControl = lazy(() => import('./pages/SuperControl'));
import KeyboardNavigationHandler from './components/KeyboardNavigationHandler';

const App: React.FC = () => {
  const { isAuthenticated } = useAuth();
  // Sidebar state persistent across reloads
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? JSON.parse(saved) : true;
  });

  const [autoHide, setAutoHide] = useState(() => {
    const saved = localStorage.getItem('sidebarAutoHide');
    return saved !== null ? JSON.parse(saved) : false;
  });

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);

  useEffect(() => {
    localStorage.setItem('sidebarOpen', JSON.stringify(sidebarOpen));
  }, [sidebarOpen]);

  useEffect(() => {
    localStorage.setItem('sidebarAutoHide', JSON.stringify(autoHide));
  }, [autoHide]);

  // Cleanly convert any legacy hash URLs (e.g. /#/patients -> /patients)
  useEffect(() => {
    if (window.location.hash && window.location.hash.startsWith('#/')) {
      const cleanPath = window.location.hash.slice(1);
      window.history.replaceState(null, '', cleanPath);
      window.location.reload();
    }
  }, []);

  if (!isAuthenticated) {
    return (
      <Router>
        <Suspense fallback={<div className="min-h-screen bg-slate-50" aria-live="polite" aria-busy="true" /> }>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/portal" element={<PatientPortal />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </Router>
    );
  }

  const isSidebarExpanded = autoHide ? sidebarHovered : sidebarOpen;

  return (
    <Router>
      <KeyboardNavigationHandler />
      <div className="min-h-screen bg-slate-50 text-black font-sans">
        <Sidebar
          isOpen={sidebarOpen}
          setIsOpen={setSidebarOpen}
          autoHide={autoHide}
          setAutoHide={setAutoHide}
          mobileOpen={mobileSidebarOpen}
          setMobileOpen={setMobileSidebarOpen}
          onHoverChange={setSidebarHovered}
        />

        <TopBar
          sidebarOpen={sidebarOpen}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          autoHide={autoHide}
          onToggleMobileMenu={() => setMobileSidebarOpen(prev => !prev)}
          sidebarHovered={sidebarHovered}
        />

        <CommandPalette isOpen={commandPaletteOpen} setIsOpen={setCommandPaletteOpen} />

        <div
          className={`transition-all duration-300 ease-in-out pt-15 md:pt-16 px-2 sm:px-3 md:px-4 lg:px-4 xl:px-5 pb-8 min-h-screen max-w-full overflow-x-hidden print:ml-0 print:p-0 ${isSidebarExpanded
            ? 'ml-0 md:ml-[80px] lg:ml-[260px]'
            : (autoHide ? 'ml-0 md:ml-4' : 'ml-0 md:ml-[80px]')
            }`}
        >
          <Suspense fallback={<div className="min-h-[50vh] rounded-2xl border border-slate-200 bg-white/70 p-6 text-sm font-semibold text-slate-600" role="status" aria-live="polite">Loading page…</div>}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
            <Route path="/patients" element={
              <ProtectedRoute permissionRequired="Patient List">
                <Patients />
              </ProtectedRoute>
            } />
            <Route path="/patients/register" element={
              <ProtectedRoute permissionRequired="Patient Registration">
                <Registration />
              </ProtectedRoute>
            } />
            <Route path="/registration" element={<Navigate to="/patients/register" replace />} />
            <Route path="/Patient registration/*" element={<Navigate to="/patients/register" replace />} />
            <Route path="/Patient%20registration/*" element={<Navigate to="/patients/register" replace />} />
            <Route path="/Patient registration" element={<Navigate to="/patients/register" replace />} />
            <Route path="/Patient%20registration" element={<Navigate to="/patients/register" replace />} />
            <Route path="/appointments" element={
              <ProtectedRoute permissionRequired="Appointments">
                <Appointments />
              </ProtectedRoute>
            } />
            <Route path="/opd" element={
              <ProtectedRoute permissionRequired="OPD Queue">
                <OPD />
              </ProtectedRoute>
            } />
            <Route path="/opd/clinic/:clinicSlug" element={
              <ProtectedRoute permissionRequired="OPD Queue">
                <OPD />
              </ProtectedRoute>
            } />
            <Route path="/post-op-follow-up" element={
              <ProtectedRoute permissionRequired="OPD Queue">
                <PostOpFollowupManagement />
              </ProtectedRoute>
            } />
            <Route path="/general-doctors" element={
              <ProtectedRoute permissionRequired="OPD Queue">
                <GeneralDoctors />
              </ProtectedRoute>
            } />
            <Route path="/vat-room" element={
              <ProtectedRoute permissionRequired="VAT Room Management">
                <VATRoomManagement />
              </ProtectedRoute>
            } />
            <Route path="/refraction-room" element={
              <ProtectedRoute permissionRequired="Refraction Room Management">
                <RefractionRoomManagement />
              </ProtectedRoute>
            } />
            <Route path="/emr" element={
              <ProtectedRoute permissionRequired="EMR (Medical Records)">
                <EMR />
              </ProtectedRoute>
            } />
            <Route path="/e-prescription" element={
              <ProtectedRoute permissionRequired="E-Prescription">
                <EPrescription />
              </ProtectedRoute>
            } />
            <Route path="/ipd" element={
              <ProtectedRoute permissionRequired="IPD & Bed Mgmt">
                <IPD />
              </ProtectedRoute>
            } />
            <Route path="/ot" element={
              <ProtectedRoute permissionRequired="OT & Surgeries">
                <OT />
              </ProtectedRoute>
            } />
            <Route path="/lab" element={
              <ProtectedRoute permissionRequired="Lab & Diagnostics">
                <Lab />
              </ProtectedRoute>
            } />
            <Route path="/billing" element={
              <ProtectedRoute permissionRequired="Billing & POS">
                <Billing />
              </ProtectedRoute>
            } />
            <Route path="/pharmacy" element={
              <ProtectedRoute permissionRequired="Pharmacy & Optical">
                <Pharmacy />
              </ProtectedRoute>
            } />
            <Route path="/finance" element={
              <ProtectedRoute permissionRequired="Financial Ledger">
                <Finance />
              </ProtectedRoute>
            } />
            <Route path="/hr" element={
              <ProtectedRoute permissionRequired="HR & Staff">
                <HR />
              </ProtectedRoute>
            } />
            <Route path="/campaigns" element={
              <ProtectedRoute permissionRequired="Outreach Camps">
                <Campaigns />
              </ProtectedRoute>
            } />
            <Route path="/campaigns/fhf-entry" element={
              <ProtectedRoute permissionRequired="Outreach Camps">
                <CampFHFEntry />
              </ProtectedRoute>
            } />
            <Route path="/campaigns/mis-report" element={
              <ProtectedRoute permissionRequired="Outreach Camps">
                <CampMISReport />
              </ProtectedRoute>
            } />
            <Route path="/ambulance" element={
              <ProtectedRoute permissionRequired="Ambulance Fleet">
                <Ambulance />
              </ProtectedRoute>
            } />
            <Route path="/database" element={
              <ProtectedRoute permissionRequired="Database Management">
                <DatabasePanel />
              </ProtectedRoute>
            } />
            <Route path="/branches" element={
              <ProtectedRoute permissionRequired="Database Management">
                <BranchManagement />
              </ProtectedRoute>
            } />
            <Route path="/super-control" element={
              <ProtectedRoute permissionRequired="Database Management">
                <SuperControl />
              </ProtectedRoute>
            } />
            <Route path="/migration" element={
              <ProtectedRoute permissionRequired="Database Management">
                <MigrationBridge />
              </ProtectedRoute>
            } />
            <Route path="/reports" element={
              <ProtectedRoute permissionRequired="Reports & Analytics">
                <Reports />
              </ProtectedRoute>
            } />
            <Route path="/manual" element={
              <ProtectedRoute permissionRequired="User Manual">
                <UserManual />
              </ProtectedRoute>
            } />
            <Route path="/settings" element={
              <ProtectedRoute permissionRequired="System Settings">
                <Settings />z
              </ProtectedRoute>
            } />
            <Route path="/settings-demo" element={<SystemSettingsDemo />} />
            <Route path="/system-settings-demo" element={<SystemSettingsDemo />} />
            <Route path="/System Settings Demo" element={<SystemSettingsDemo />} />
            <Route path="/System%20Settings%20Demo" element={<SystemSettingsDemo />} />
            <Route path="/portal" element={<PatientPortal />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </div>
      </div>
    </Router>
  );
};

export default App;
