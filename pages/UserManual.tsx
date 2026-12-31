import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MENU_GROUPS, APP_NAME } from '../constants';
import {
  ArrowLeft, ArrowRight, BookOpen, Bookmark, BookmarkCheck, Check, ChevronDown,
  ChevronRight, Download, ExternalLink, Globe, HelpCircle,
  Home, Printer, Search, ShieldCheck, Stethoscope
} from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

type Guide = {
  title: string;
  summary: string;
  purpose: string;
  steps: string[];
  fields: string[];
  actions: string[];
  notes: string[];
  route?: string;
  roles?: string;
};

const guides: Record<string, Guide> = {
  Introduction: {
    title: 'Welcome to Visionary Care HMS',
    summary: 'A practical guide to the screens and workflows available in this Eye Hospital Management System.',
    purpose: 'Use this manual to find a module, understand its visible controls, and follow a safe sequence for common work. The navigation list is built from the application menu configuration so its labels and links follow the deployed app.',
    steps: ['Choose a topic from Manual Sections or search by a page name or task.', 'Use Quick Start for the patient journey, or choose a role guide for a focused starting point.', 'Use Open Module to go to the corresponding page; your access remains governed by the signed-in account.', 'Bookmark frequently used topics. Bookmarks and recently viewed topics are stored in this browser.'],
    fields: [], actions: ['Search this manual', 'Open module', 'Download PDF', 'Print current topic'],
    notes: ['Clinical examples in this manual are instructional. Always use the active patient and visit shown in the system.', 'Avoid including identifiable patient information in screenshots or training material.', 'The app exposes navigation and workflows, but some account and backend operations are demo/local-state implementations; confirm availability with your system administrator.']
  },
  'Dashboard': {
    title: 'Dashboard', summary: 'Review operational snapshots and use dashboard shortcuts to move into the relevant workflow.',
    purpose: 'The dashboard brings together high-level patient, revenue, bed, surgery, inventory, camp, and clinical-operation indicators. Values reflect the current application data and selected period where available.',
    steps: ['Open Dashboard from Main in the sidebar.', 'Select a reporting period when the dashboard provides a period control.', 'Review summary cards and queue stages; follow a card link to inspect the related module.', 'Use Print Brief, Sync Data, Customize, or Add Patient only when those actions are available to your account.'],
    fields: ['Reporting period: Today, Last 7 Days, Month, Quarter, or Custom (where shown).'], actions: ['Print Brief', 'Sync Data', 'Customize', 'Add Patient'],
    notes: ['Dashboard indicators are summaries; use the source module for patient-level decisions.', 'Executive Intelligence is an operational digest and should not replace clinical judgment.']
  },
  'Patient Registration': {
    title: 'Patient Registration', summary: 'Create or update a patient record and begin a visit in the selected department.',
    purpose: 'Registration captures demographic, contact, emergency-contact, address, and visit/department details. Patient ID, token, fee, and room values should come from the live application configuration.',
    steps: ['Choose a department such as OPD, Camp, Lab, or Diagnostics.', 'Search for an existing patient before creating a new record to avoid duplicates.', 'Complete required patient, contact, and address fields; use address lookup options where provided.', 'Confirm the displayed fee and room assignment, then choose Save & Print.', 'Use Re-Print Slip for a previously saved registration when available.'],
    fields: ['Patient category and full legal name', 'Age (years/months/days) or date of birth', 'Gender, marital status, blood group and payment category', 'Primary/secondary phone, email, emergency contact and relationship', 'Street/area, Upazila/Thana, district, postal code, division and country', 'Department, live token, registration fee, room and VAT room (when configured)'],
    actions: ['Save & Print', 'Cancel', 'Re-Print Slip', 'Settings', 'Foreign Patient'], roles: 'Reception / registration roles, subject to configured permissions.',
    notes: ['Use the patient’s current visit and verify the token and assigned room before handing over the slip.', 'If validation fails, correct the field indicated by the form; do not create a second registration to work around an error.']
  },
  'Patient List': {
    title: 'Patient List', summary: 'Search the patient registry and open a selected patient record.',
    purpose: 'Use the registry to locate patient records by available identifiers and review or edit information allowed by your role.',
    steps: ['Open Patient List under Front Office.', 'Search using a patient name or patient ID.', 'Select the intended patient row to open that patient’s profile or available record actions.', 'Confirm the patient ID and visit before making an update.'],
    fields: ['Searchable patient identity and demographic fields shown in the registry.'], actions: ['Search', 'Open profile', 'Edit or view actions as permitted'],
    notes: ['Similar names can occur. Confirm the patient ID before opening records or changing data.']
  },
  Appointments: {
    title: 'Appointments', summary: 'Review and manage scheduled outpatient appointments.', purpose: 'Use the appointment page to find scheduled visits and perform the actions exposed to your role.',
    steps: ['Open Appointments from Front Office.', 'Use the available date, status, or patient filters.', 'Select an appointment to review its details.', 'Apply an available action and confirm the saved status.'], fields: ['Patient and appointment details visible on the page.'], actions: ['Search/filter', 'Create or update appointment where enabled'], notes: ['An appointment is not a substitute for confirming the patient’s active visit and queue status.']
  },
  'OPD Queue': {
    title: 'OPD Queue & Triage', summary: 'Monitor outpatient visits, triage status, assigned rooms, doctors, and queue actions.',
    purpose: 'The queue consolidates registered visits and subsequent clinical destinations. Queue tabs and counts are driven by current visit records and configured workflow.',
    steps: ['Open OPD Queue & Triage from OPD.', 'Choose a queue category or search by patient, ID, or room.', 'Confirm the patient identity, active visit, allocated room/stage, triage/VA status, doctor, and queue status.', 'Use an action only when authorized; confirm any destination before transferring.', 'Refresh or revisit the queue to confirm the saved status.'],
    fields: ['Queue number', 'Patient name, ID, age and gender', 'Allocated room and stage', 'Triage / VA status', 'Assigned doctor and queue status'], actions: ['Register Patient', 'Room Master & Flow Rules', 'Queue actions shown for the row'],
    roles: 'Access follows OPD queue permissions.', notes: ['A transfer should keep the same active OPD visit and token linked to the destination queue.', 'If a save fails, verify both sending and receiving queues before retrying.']
  },
  'VAT Room Management': {
    title: 'VAT Room Management', summary: 'Record visual acuity for patients in the gender-specific VAT queues.', purpose: 'VAT queues are separated by configured male and female rooms and progress patients to the next destination under the configured patient flow.',
    steps: ['Select Male VAT Room (Room 40) or Female VAT Room (Room 41).', 'Find the patient by token, name, or ID and verify identity and visit.', 'Open Record VA, enter OD (right eye) and OS (left eye) values, and complete VAT.', 'Choose the configured destination/transfer action where shown and verify the receiving queue.'],
    fields: ['Token, patient identity, age/gender, registration time, waiting time and queue status', 'OD and OS visual acuity values'], actions: ['Record VA', 'Complete VAT / transfer controls shown'],
    roles: 'VAT technician access depends on role permissions.', notes: ['The expected room IDs are Room 40 for male and Room 41 for female; availability is determined by Room Master.', 'Do not call a patient from this page when the current deployment presents Record VA as the available action.']
  },
  'General Doctors': {
    title: 'General Doctors', summary: 'Work the general consultation queues grouped by consultation room.', purpose: 'This page presents consultation rooms and their waiting visits from the OPD workflow.',
    steps: ['Select a room tab, then search by patient, token, or doctor.', 'Verify the patient and visit before starting a consultation.', 'Record consultation work in the connected clinical workflow.', 'Use Transfer to send the visit to an appropriate configured destination and confirm it appears there.'],
    fields: ['Configured consultation rooms include 9-A, 9-B, 10, 12, 13, 20 and 28, plus other eligible Room Master entries.', 'Token, patient, age/gender, doctor, reason, wait and status'], actions: ['Start Consultation', 'Transfer', 'OPD Queue Tools'], notes: ['Room list and doctor assignments may vary with Room Master and patient-flow configuration.']
  },
  'Refraction Room Management': {
    title: 'Refraction Room Management', summary: 'Record refraction results in an assigned refraction room and transfer the visit onward.', purpose: 'The refraction queue is populated by the configured OPD and billing flow and uses existing visit records.',
    steps: ['Complete the required billing step when the workflow requires it.', 'Choose a configured refraction room and open the patient’s active visit.', 'Enter the available AR, subjective distance vision and near vision measurements.', 'Save the results, select the destination room, and confirm transfer.', 'Verify the visit and results in the receiving queue/medical record.'],
    fields: ['Rooms: 36, 37, 21-1 and 21-2 when enabled in Room Master.', 'AR: OD/OS SPH, CYL and Axis', 'Subjective distance: OD/OS SPH, CYL, Axis and VA', 'Near vision: OD/OS ADD and Near VA'], actions: ['Open refraction', 'Complete & Transfer', 'Complete, Transfer & Print', 'Reprint Slip'],
    notes: ['Room 21-1 and Room 21-2 are distinct from Glaucoma Clinic Room 21.', 'Only enter measurements from the current patient and visit.']
  },
  'Specialized Clinics': {
    title: 'Specialized Clinics', summary: 'Review clinic-specific queues and referral visits.', purpose: 'Clinic pages are linked to configured destination rooms and show visits routed to each clinic.',
    steps: ['Open OPD → Specialized Clinics and choose the clinic.', 'Confirm the clinic name and exact room number in the page heading.', 'Review the patient’s active visit and saved referral notes/findings.', 'Complete the clinic work or transfer using the available clinic actions.'],
    fields: ['Cataract Clinic — Room 22', 'Retina Clinic — Room 27', 'Glaucoma Clinic — Room 21', 'Cornea Clinic — Room 15'], actions: ['Select clinic', 'Open patient', 'Refer/transfer actions where available'],
    notes: ['Room 21 means Glaucoma Clinic. Refraction rooms 21-1 and 21-2 are separate IDs.', 'Confirm the destination room before committing a referral.']
  },
  'Cataract Clinic — Room 22': { title: 'Cataract Clinic — Room 22', summary: 'Work the Cataract Clinic queue for Room 22.', purpose: 'This clinic page is filtered to its configured destination room.', steps: ['Confirm the page heading is Cataract Clinic — Room 22.', 'Open the intended patient and active visit.', 'Review referral notes and saved clinical findings before continuing.'], fields: ['Clinic room and current patient queue.'], actions: ['Patient row actions available to your role'], notes: ['Verify the destination and active visit after a transfer.'] },
  'Retina Clinic — Room 27': { title: 'Retina Clinic — Room 27', summary: 'Work the Retina Clinic queue for Room 27.', purpose: 'This clinic page is filtered to its configured destination room.', steps: ['Confirm the page heading is Retina Clinic — Room 27.', 'Open the intended patient and active visit.', 'Review referral notes and saved clinical findings before continuing.'], fields: ['Clinic room and current patient queue.'], actions: ['Patient row actions available to your role'], notes: ['Room 27 may also be used by configured Retina surgery follow-up; follow the queue/page context.'] },
  'Glaucoma Clinic — Room 21': { title: 'Glaucoma Clinic — Room 21', summary: 'Work the Glaucoma Clinic queue for exact Room 21.', purpose: 'This clinic page is filtered to Room 21, not the refraction rooms 21-1 or 21-2.', steps: ['Confirm the page heading is Glaucoma Clinic — Room 21.', 'Open the intended patient and active visit.', 'Review referral notes and saved clinical findings before continuing.'], fields: ['Clinic room and current patient queue.'], actions: ['Patient row actions available to your role'], notes: ['Do not substitute Refraction Room 21-1 or 21-2 for Glaucoma Room 21.'] },
  'Cornea Clinic — Room 15': { title: 'Cornea Clinic — Room 15', summary: 'Work the Cornea Clinic queue for Room 15.', purpose: 'This clinic page is filtered to its configured destination room.', steps: ['Confirm the page heading is Cornea Clinic — Room 15.', 'Open the intended patient and active visit.', 'Review referral notes and saved clinical findings before continuing.'], fields: ['Clinic room and current patient queue.'], actions: ['Patient row actions available to your role'], notes: ['Verify the room and visit before treatment or transfer.'] },
  'Post-Op Follow-up': {
    title: 'Post-Op Follow-up', summary: 'Review post-operative follow-up queues grouped by surgical specialty.', purpose: 'The page shows follow-up visits routed to configured post-operative rooms.',
    steps: ['Select the relevant surgery follow-up room.', 'Confirm patient identity, visit and surgical follow-up reason.', 'Review the current status and use available follow-up actions.', 'Transfer only to an enabled destination and verify queue synchronization.'],
    fields: ['Cataract Surgery Follow-up — Room 14', 'Retina Surgery Follow-up — Room 27', 'Glaucoma Surgery Follow-up — Room 21', 'Cornea Surgery Follow-up — Room 15'], actions: ['Search by name, ID or token', 'Patient actions available to your role'], notes: ['Room assignments are sourced from Room Master and can differ by deployment.']
  },
  'EMR (Medical Records)': {
    title: 'Medical Records & Clinical Hub', summary: 'Review the patient’s clinical record and document visit-level findings.', purpose: 'The clinical hub organizes available history, examination, vitals, visual acuity, refraction, drawings and prescription sections.',
    steps: ['Open the patient from the current visit or patient profile.', 'Check the patient ID and visit ID before editing.', 'Choose the relevant clinical tab and enter findings in its existing fields.', 'Save and confirm that the changes are attached to the active visit.'],
    fields: ['Vitals & VA', 'Findings', 'Refraction', 'Drawings', 'Prescription (tabs shown according to the record view)'], actions: ['Open clinical record', 'Save/update controls available in the hub'], roles: 'Clinical access depends on configured permissions.',
    notes: ['Refraction and VAT screens are intended to synchronize with the patient’s current visit where implemented.', 'Do not assume an unsaved edit is present in the medical record.']
  },
  'E-Prescription': { title: 'E-Prescription', summary: 'Create and review electronic prescriptions linked to a patient visit.', purpose: 'Use this module for prescription tasks available to your account.', steps: ['Open the correct patient and visit.', 'Enter the prescription details using the displayed fields.', 'Review the medication, directions and patient before saving or printing.'], fields: ['Prescription fields displayed by the current application build.'], actions: ['Create/edit, save and print actions when available'], notes: ['Verify medication and dosage against the clinician’s instruction before finalizing.'] },
  'IPD & Bed Mgmt': {
    title: 'IPD & Bed Management', summary: 'Review bed availability and manage inpatient admissions and bed assignments.', purpose: 'The bed dashboard groups configured beds by ward and presents available, occupied, sanitization and unavailable states.',
    steps: ['Use Bed View or List View to inspect configured beds.', 'Filter by ward, bed type, grouping, or search term.', 'Review bed status and patient/admission information.', 'Use Process New Admission to open the admission form; confirm the patient and available bed before saving.'],
    fields: ['Ward/unit, bed number, category/type, floor and status where configured.'], actions: ['Bed View', 'List View', 'Export', 'Print', 'Refresh', 'Process New Admission', 'Bed Ledger Reports', 'IPD Setup & Configuration'],
    notes: ['Counts and bed assignments are sourced from application data and Room/Bed configuration.', 'Do not assign an occupied, sanitization, or unavailable bed.']
  },
  'OT & Surgeries': { title: 'OT & Surgeries', summary: 'Schedule and review surgical sessions and operation-theatre work.', purpose: 'The OT module contains surgical scheduling and related operative workflows available to your role.', steps: ['Open Plan New Surgical Session where available.', 'Select the patient, procedure, surgeon and OT theatre.', 'Enter the session date, start time and status.', 'Review all values and confirm the schedule.'], fields: ['Patient, procedural code, operating lead surgeon, OT theatre, date, start time and status.'], actions: ['Plan New Surgical Session', 'Confirm Surgery Schedule'], notes: ['Date entry is displayed as DD/MM/YYYY in the relevant date picker. Confirm the calendar selection before saving.'] },
  'Lab & Diagnostics': { title: 'Lab & Diagnostics', summary: 'Review diagnostic work and its current status.', purpose: 'Use the module to find diagnostic orders and update the actions available to your role.', steps: ['Search for the correct patient or visit.', 'Review the requested investigation and status.', 'Record or review results using the applicable controls.', 'Confirm saved status in the work list.'], fields: ['Investigation and order fields presented in the current screen.'], actions: ['Search/filter', 'Record or review results where permitted'], notes: ['The configured investigation rooms include 16, 24 and 39 when enabled.'] },
  'Billing & POS': { title: 'Billing & POS', summary: 'Review invoices, payment status and point-of-sale actions.', purpose: 'Use the billing module to process configured fees and payments associated with a patient or sale.', steps: ['Select the correct patient, visit or transaction.', 'Review line items, charges, discounts and total.', 'Record the payment method and amount using the displayed controls.', 'Save/print the receipt and verify the updated balance/status.'], fields: ['Invoice/visit, item, quantity, fee, payment and balance information as displayed.'], actions: ['Create invoice', 'Record payment', 'Print receipt'], notes: ['Currency should follow the configured system currency (BDT in this installation).', 'Refraction allocation may depend on completing the configured billing step.'] },
  'Pharmacy & Optical': { title: 'Pharmacy & Optical', summary: 'Work medicine, optical inventory and sales tasks.', purpose: 'The module supports stock and sales views exposed by the current system.', steps: ['Search for the product or transaction.', 'Check item details, available quantity and batch/expiry information if shown.', 'Complete the permitted stock or sales action.', 'Verify the saved transaction and resulting stock.'], fields: ['Product, stock, batch and transaction information presented on screen.'], actions: ['Search', 'Billing/POS', 'Stock actions available to your role'], notes: ['Check expiry and batch details before dispensing when those fields are provided.'] },
  'Financial Ledger': { title: 'Financial Ledger', summary: 'Review financial entries and available statements.', purpose: 'Use the ledger for financial views and reports available to your permissions.', steps: ['Choose the reporting period and branch/account filters where present.', 'Review the ledger rows and opening/closing totals.', 'Open a source invoice when reconciliation is needed.', 'Export or print the reviewed statement.'], fields: ['Date, reference, debit, credit, balance and source fields where displayed.'], actions: ['Filter', 'Export', 'Print'], notes: ['Reconcile figures against source invoices and payments; do not treat dashboard totals as ledger entries.'] },
  'HR & Staff': { title: 'HR & Staff', summary: 'Review staff directory and staff records available to your role.', purpose: 'Use the staff module for the HR actions supported in this build.', steps: ['Search the staff list.', 'Open the staff record and verify identity.', 'Use only actions available to your account.'], fields: ['Staff identity and employment fields currently displayed.'], actions: ['Search', 'View/edit actions when authorized'], notes: ['Staff directory records and sign-in accounts may be separate in this application build.'] },
  'Organization & Branches': { title: 'Organization & Branches', summary: 'Review organization and branch configuration.', purpose: 'Branch configuration can affect operational data selection and displayed values.', steps: ['Choose the appropriate organization or branch record.', 'Review its displayed configuration.', 'Make authorized edits and save; confirm the selected branch in affected modules.'], fields: ['Organization and branch details shown by the current page.'], actions: ['View/configure actions available to your role'], notes: ['Configuration changes may affect later transactions. Follow local change-control procedures.'] },
  'Outreach Camps': { title: 'Outreach Camps', summary: 'Review outreach campaigns and camp activity.', purpose: 'Use the page to manage camp records and related registration activity as available.', steps: ['Select a campaign or camp record.', 'Review schedule, location and activity details.', 'Use the available registration or reporting action.'], fields: ['Campaign and camp details shown on screen.'], actions: ['Search', 'Create/update/report where available'], notes: ['Camp registrations may use a separate department/token flow from regular OPD.'] },
  'Ambulance Fleet': { title: 'Ambulance Fleet', summary: 'Review ambulance fleet records and status.', purpose: 'This guide follows the menu entry; exact controls depend on the deployed configuration.', steps: ['Open Ambulance Fleet from Management.', 'Review vehicle and status details.', 'Use authorized fleet actions and confirm the saved state.'], fields: ['Vehicle and operational fields shown by the current page.'], actions: ['Available fleet actions'], notes: ['Confirm current deployment behavior with an administrator if the page is configured differently.'] },
  'Database Management': { title: 'Database Management', summary: 'Review database and backup utilities available to authorized administrators.', purpose: 'Access is sensitive and should be restricted to authorized technical administrators.', steps: ['Open Database Management only when authorized.', 'Review the action and target before proceeding.', 'Follow the organization’s backup and change-control process.'], fields: ['Database status or utility fields shown by the page.'], actions: ['Only the actions displayed for your role'], roles: 'Administrator/technical access only.', notes: ['This manual does not claim that a live database service is connected in every deployment.'] },
  'Super Control Center': { title: 'Super Control Center', summary: 'Review system configuration and operational controls available to super administrators.', purpose: 'This area may contain global configuration and should be used only by authorized administrators.', steps: ['Open the center using an authorized account.', 'Review the selected configuration section.', 'Save only reviewed changes and verify their effect.'], fields: ['Configuration fields displayed by the current deployment.'], actions: ['Configuration actions available to your role'], roles: 'Super administrator access.', notes: ['Changes can affect multiple modules. Use your organization’s approval process.'] },
  'Legacy Migration Bridge': { title: 'Legacy Migration Bridge', summary: 'Review data migration utilities and schema mapping.', purpose: 'The migration page supports controlled import/mapping tasks where configured.', steps: ['Review source and destination mapping.', 'Validate the mapping before import.', 'Run only an authorized migration and review its result.'], fields: ['Source schema, destination fields and validation results.'], actions: ['Validate, import or export actions where enabled'], roles: 'Technical/admin access.', notes: ['Take a verified backup before migration work.'] },
  'Reports & Analytics': { title: 'Reports & Analytics', summary: 'Build and review operational reports exposed by the system.', purpose: 'Reports present operational views and exports based on available application data.', steps: ['Choose the report and reporting period.', 'Set branch and other available filters.', 'Review the result before export or print.', 'Keep exported patient information within approved channels.'], fields: ['Report filters and columns available for the selected report.'], actions: ['Run', 'Export', 'Print'], notes: ['Report totals should be reconciled with source modules when used for financial or clinical decisions.'] },
  'System Settings': { title: 'System Settings', summary: 'Review system-level preferences and configuration.', purpose: 'System Settings controls are permission-dependent and can affect application-wide behavior.', steps: ['Open settings using an authorized administrator account.', 'Choose the relevant setting and review its current value.', 'Save only intended changes and confirm the updated display in the affected module.'], fields: ['Settings exposed by the current application build.'], actions: ['View/edit settings allowed to your role'], roles: 'Administrator access is required for protected settings.', notes: ['Some settings may be demonstration UI rather than server-backed configuration. Verify persistence before relying on a change.'] },
  'System Settings Demo': { title: 'System Settings Demo', summary: 'Demonstration settings and staff-account interface.', purpose: 'This route is labeled as a demo in the app. Do not assume a displayed staff record is a working authentication account.', steps: ['Review available settings and staff account interface.', 'Confirm with your system administrator before using it for operational account provisioning.'], fields: ['Settings and staff records displayed in this demo page.'], actions: ['Actions visible in the demo UI'], roles: 'Administrator UI access may be required.', notes: ['Creating a staff directory record is not equivalent to securely creating login credentials unless the deployment’s authentication service confirms it.'] }
};
guides['Medical Records & Clinical Hub'] = guides['EMR (Medical Records)'];

const routeToTopic: Record<string, string> = Object.fromEntries(
  MENU_GROUPS.flatMap(group => [
    ...group.items.map(item => [item.path, ('label' in item && item.label) || item.name] as const),
    ...(('submenus' in group && Array.isArray(group.submenus)) ? group.submenus.flatMap(sub => sub.items.map(item => [item.path, ('label' in item && item.label) || item.name] as const)) : [])
  ])
);
const topicForPath = (path: string) => {
  if (routeToTopic[path]) return routeToTopic[path];
  const matchingRoute = Object.keys(routeToTopic).sort((a, b) => b.length - a.length).find(route => route !== '/' && path.startsWith(route));
  return matchingRoute ? routeToTopic[matchingRoute] : 'Introduction';
};

const tr: Record<string, Record<string, string>> = {
  English: { search: 'Search this manual…', sections: 'Manual Sections', intro: 'Introduction', quick: 'Quick Start', roles: 'Role Guides', bookmarks: 'Bookmarks', recent: 'Recently Viewed', open: 'Open Module', download: 'Download PDF', print: 'Print Topic', previous: 'Previous', next: 'Next', purpose: 'Purpose', steps: 'Workflow', fields: 'Fields & Information', actions: 'Actions', notes: 'Safety & Notes', noResults: 'No topics match your search.', language: 'Language', updated: 'Manual version 3.0 • Navigation linked to current menu configuration' },
  Bangla: { search: 'ম্যানুয়াল খুঁজুন…', sections: 'ম্যানুয়াল বিভাগ', intro: 'ভূমিকা', quick: 'দ্রুত শুরু', roles: 'ভূমিকা অনুযায়ী নির্দেশিকা', bookmarks: 'সংরক্ষিত বিষয়', recent: 'সাম্প্রতিক দেখা', open: 'মডিউল খুলুন', download: 'PDF ডাউনলোড', print: 'বিষয় প্রিন্ট', previous: 'আগের', next: 'পরের', purpose: 'উদ্দেশ্য', steps: 'কাজের ধাপ', fields: 'ফিল্ড ও তথ্য', actions: 'অ্যাকশন', notes: 'নিরাপত্তা ও নোট', noResults: 'কোনো বিষয় পাওয়া যায়নি।', language: 'ভাষা', updated: 'ম্যানুয়াল সংস্করণ ৩.০ • বর্তমান মেনুর সাথে সংযুক্ত' }
};
const getTitle = (item: any) => item.label || item.name;
const flatMenu = MENU_GROUPS.flatMap((group: any) => [
  ...group.items.map((item: any) => ({ ...item, title: getTitle(item), group: group.group })),
  ...(Array.isArray(group.submenus) ? group.submenus.flatMap((sub: any) => [
    { name: sub.group, label: sub.group, path: '', title: sub.group, group: group.group, isSection: true },
    ...sub.items.map((item: any) => ({ ...item, title: getTitle(item), group: group.group, subgroup: sub.group }))
  ]) : [])
]);
const guideFor = (title: string, route?: string): Guide => guides[title] || guides[title.replace(' — ', ' — ')] || {
  title, summary: `${title} page guide.`, purpose: 'This guide is linked to the application navigation. Exact controls depend on the current deployment and your permissions.',
  steps: [`Open ${title} from the sidebar.`, 'Review the page heading and selected record before taking action.', 'Use the controls shown on the page and confirm the saved result.'],
  fields: ['Fields currently visible on the page.'], actions: ['Actions available on the page'], route,
  notes: ['Follow the on-screen validation and local operating procedures.']
};

const UserManual: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialTopic = searchParams.get('topic') || topicForPath(location.pathname);
  const [language, setLanguage] = useState('English');
  const [activeSection, setActiveSection] = useState(initialTopic in guides ? initialTopic : (flatMenu.some(item => item.title === initialTopic) ? initialTopic : 'Introduction'));
  const [query, setQuery] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>(() => JSON.parse(localStorage.getItem('vce_manual_bookmarks') || '[]'));
  const [recent, setRecent] = useState<string[]>(() => JSON.parse(localStorage.getItem('vce_manual_recent') || '[]'));
  const [expandedGroups, setExpandedGroups] = useState<string[]>(() => MENU_GROUPS.map(group => group.group));
  const [showQuickStart, setShowQuickStart] = useState(false);
  const [showRoleGuides, setShowRoleGuides] = useState(false);
  const [navigationReviewNeeded, setNavigationReviewNeeded] = useState(false);
  const manualRef = useRef<HTMLDivElement>(null);
  const t = tr[language] || tr.English;
  const activeItem = flatMenu.find(item => item.title === activeSection);
  const guide = { ...guideFor(activeSection, activeItem?.path), route: activeItem?.path || guideFor(activeSection, activeItem?.path).route };
  const visibleGroups = useMemo(() => MENU_GROUPS.map((group: any) => ({
    ...group,
    items: flatMenu.filter(item => {
      if (item.group !== group.group) return false;
      const topicGuide = guideFor(item.title, item.path);
      const searchableText = [item.title, item.path, topicGuide.summary, topicGuide.purpose, ...topicGuide.steps, ...topicGuide.fields, ...topicGuide.actions, ...topicGuide.notes].join(' ').toLowerCase();
      return searchableText.includes(query.toLowerCase());
    })
  })).filter(group => group.items.length), [query]);
  const allTopics = ['Introduction', ...flatMenu.map(item => item.title).filter((title, i, arr) => arr.indexOf(title) === i)];
  const currentIndex = Math.max(0, allTopics.indexOf(activeSection));
  const navigationSignature = useMemo(() => JSON.stringify(flatMenu.map(item => [item.title, item.path, item.group, item.subgroup || ''])), []);

  useEffect(() => {
    if (!allTopics.includes(activeSection)) setActiveSection('Introduction');
    setRecent(previous => {
      const next = [activeSection, ...previous.filter(topic => topic !== activeSection)].slice(0, 8);
      localStorage.setItem('vce_manual_recent', JSON.stringify(next));
      return next;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection]);

  useEffect(() => { localStorage.setItem('vce_manual_bookmarks', JSON.stringify(bookmarks)); }, [bookmarks]);
  useEffect(() => {
    const priorSignature = localStorage.getItem('vce_manual_navigation_signature');
    if (!priorSignature) {
      localStorage.setItem('vce_manual_navigation_signature', navigationSignature);
      setNavigationReviewNeeded(false);
    } else {
      setNavigationReviewNeeded(priorSignature !== navigationSignature);
    }
  }, [navigationSignature]);
  const acknowledgeNavigationReview = () => {
    localStorage.setItem('vce_manual_navigation_signature', navigationSignature);
    setNavigationReviewNeeded(false);
  };
  const toggleBookmark = () => setBookmarks(previous => previous.includes(activeSection) ? previous.filter(item => item !== activeSection) : [activeSection, ...previous]);
  const selectTopic = (topic: string) => { setActiveSection(topic); setShowQuickStart(false); setShowRoleGuides(false); };
  const goTopic = (index: number) => selectTopic(allTopics[(index + allTopics.length) % allTopics.length]);
  const printTopic = () => window.print();

  const downloadPDF = async (topicOnly = false) => {
    const exportRoot = document.createElement('div');
    Object.assign(exportRoot.style, { position: 'fixed', left: '-10000px', top: '0', width: '850px', padding: '42px', background: '#ffffff', color: '#17212b', fontFamily: 'Arial, sans-serif', zIndex: '-1' });
    const cover = document.createElement('header');
    cover.innerHTML = `<div style="font-size:26px;font-weight:800">VISIONARY CARE HMS</div><div style="margin-top:8px;font-size:14px;letter-spacing:3px;font-weight:700">OFFICIAL USER DOCUMENTATION · VERSION 3.0 · ${language === 'Bangla' ? 'BANGLA UI LABELS / ENGLISH GUIDE TEXT' : 'ENGLISH EDITION'}</div><hr style="margin:24px 0;border:0;border-top:3px solid #0f172a">`;
    exportRoot.appendChild(cover);
    const topicsToExport = topicOnly ? [activeSection] : allTopics;
    for (const topic of topicsToExport) {
      const item = flatMenu.find(entry => entry.title === topic);
      const current = guideFor(topic, item?.path);
      const section = document.createElement('section');
      section.style.cssText = 'padding:18px 0 24px;border-bottom:1px solid #dbe4ea;break-inside:avoid';
      const list = (arr: string[]) => arr.map(value => `<li style="margin:0 0 6px;line-height:1.5">${escapeHtml(value)}</li>`).join('');
      section.innerHTML = `<div style="font-size:11px;color:#0f766e;font-weight:700;text-transform:uppercase;letter-spacing:1.5px">${escapeHtml(item?.group || 'Getting Started')}</div><h2 style="margin:6px 0 8px;font-size:23px;color:#0f172a">${escapeHtml(current.title)}</h2><p style="font-weight:600;line-height:1.6">${escapeHtml(current.summary)}</p><h3 style="color:#115e59">Purpose</h3><p style="line-height:1.6">${escapeHtml(current.purpose)}</p><h3>Workflow</h3><ol>${list(current.steps)}</ol>${current.fields.length ? `<h3>Fields & Information</h3><ul>${list(current.fields)}</ul>` : ''}<h3>Actions</h3><ul>${list(current.actions)}</ul><h3>Safety & Notes</h3><ul>${list(current.notes)}</ul>`;
      exportRoot.appendChild(section);
    }
    document.body.appendChild(exportRoot);
    const canvas = await html2canvas(exportRoot, { scale: 1.4, useCORS: true, backgroundColor: '#ffffff', logging: false });
    document.body.removeChild(exportRoot);
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 12;
    const usableW = pageW - margin * 2;
    const sliceHeight = Math.floor(canvas.width * ((pageH - margin * 2) / usableW));
    let y = 0;
    let page = 0;
    while (y < canvas.height) {
      const h = Math.min(sliceHeight, canvas.height - y);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = h;
      const ctx = slice.getContext('2d');
      if (!ctx) break;
      ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      const image = slice.toDataURL('image/jpeg', 0.92);
      if (page) pdf.addPage();
      const renderedH = h * usableW / canvas.width;
      pdf.addImage(image, 'JPEG', margin, margin, usableW, renderedH, undefined, 'FAST');
      pdf.setFontSize(8);
      pdf.setTextColor(80, 95, 105);
      pdf.text(`Visionary Care HMS · ${topicOnly ? activeSection : 'Complete Manual'} · Page ${page + 1}`, pageW - margin, pageH - 5, { align: 'right' });
      y += h;
      page++;
    }
    const documentLabel = topicOnly ? activeSection.replace(/[^a-z0-9]+/gi, '_') : 'Complete';
    pdf.save(`${APP_NAME.replace(/\s+/g, '_')}_${documentLabel}_User_Manual_${language}.pdf`);
  };

  const renderGuide = () => (
    <div ref={manualRef} className="manual-paper relative overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
      <div className="pointer-events-none absolute right-4 top-40 rotate-[-34deg] select-none text-[86px] font-black tracking-widest text-slate-900/[0.025]">VISIONARY</div>
      <div className="relative border-b-[3px] border-slate-900 px-7 py-7 md:px-10">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <div className="mb-4 flex items-center gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-2xl font-black text-white">V</span>
              <div>
                <div className="text-2xl font-black tracking-tight text-slate-950">VISIONARY CARE HMS</div>
                <div className="mt-1 text-xs font-bold uppercase tracking-[0.24em] text-slate-700">Official User Documentation · v3.0</div>
              </div>
            </div>
            <div className="text-xs font-semibold text-slate-700">{activeItem?.group ? `${activeItem.group} / ` : 'Manual / '}{guide.title}</div>
          </div>
          <div className="text-left text-xs font-bold uppercase leading-6 text-slate-700 sm:text-right">Visionary Care Solutions<br />{language} Edition<br />Navigation: current app menu</div>
        </div>
      </div>
      <article className="relative space-y-6 px-7 py-7 md:px-10 md:py-9">
        <div>
          <p className="mb-2 text-xs font-black uppercase tracking-[0.18em] text-teal-800">{activeItem?.group || 'Getting Started'}{activeItem?.subgroup ? ` · ${activeItem.subgroup}` : ''}</p>
          <h2 className="text-3xl font-black tracking-tight text-slate-950">{guide.title}</h2>
          <p className="mt-2 text-base font-semibold leading-7 text-slate-700">{guide.summary}</p>
        </div>
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <h3 className="mb-2 text-lg font-extrabold text-teal-900">{t.purpose}</h3><p className="leading-7 text-slate-800">{guide.purpose}</p>
        </section>
        {activeSection === 'Introduction' && <QuickStartDiagram />}
        {activeSection === 'Introduction' && <div className="grid gap-3 sm:grid-cols-3"><RoleCard title="Reception" text="Registration, patient search, appointments and payment handoff." /><RoleCard title="Clinical staff" text="Queue, triage, consultation, VAT, refraction and medical records." /><RoleCard title="Administration" text="Configuration, reports and access-controlled management." /></div>}
        <section>
          <h3 className="mb-3 text-xl font-extrabold text-slate-950">{t.steps}</h3>
          <ol className="space-y-2.5">{guide.steps.map((step, i) => <li key={step} className="flex gap-3 leading-7 text-slate-800"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-black text-teal-900">{i + 1}</span><span>{step}</span></li>)}</ol>
        </section>
        {guide.fields.length > 0 && <section className="rounded-2xl border border-slate-200 p-5"><h3 className="mb-3 text-xl font-extrabold text-slate-950">{t.fields}</h3><ul className="grid gap-2 sm:grid-cols-2">{guide.fields.map(field => <li key={field} className="flex gap-2 text-sm leading-6 text-slate-800"><Check size={17} className="mt-1 shrink-0 text-teal-700" />{field}</li>)}</ul></section>}
        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-3 text-lg font-extrabold text-slate-950">{t.actions}</h3><div className="flex flex-wrap gap-2">{guide.actions.map(action => <span key={action} className="rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-900">{action}</span>)}</div>{guide.roles && <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-700"><strong>Access:</strong> {guide.roles}</p>}</div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5"><h3 className="mb-3 text-lg font-extrabold text-slate-950">{t.notes}</h3><ul className="space-y-2">{guide.notes.map(note => <li key={note} className="text-sm leading-6 text-slate-800">• {note}</li>)}</ul></div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-lg font-extrabold text-slate-950">Frequently asked questions</h3>
          <div className="space-y-2">
            <details className="rounded-xl border border-slate-200 px-4 py-3"><summary className="cursor-pointer font-bold text-slate-900">A patient does not appear in the expected queue. What should I check?</summary><p className="mt-2 text-sm leading-6 text-slate-700">Confirm the active visit, required billing step, enabled destination room, patient-flow configuration, and queue status. Refresh both the sending and destination queue before retrying.</p></details>
            <details className="rounded-xl border border-slate-200 px-4 py-3"><summary className="cursor-pointer font-bold text-slate-900">What is the difference between a Patient ID and a Visit ID?</summary><p className="mt-2 text-sm leading-6 text-slate-700">The Patient ID identifies the person. A Visit ID identifies a particular encounter. Confirm both before recording or transferring clinical work.</p></details>
            <details className="rounded-xl border border-slate-200 px-4 py-3"><summary className="cursor-pointer font-bold text-slate-900">A transfer or save seems to have failed. Should I click again?</summary><p className="mt-2 text-sm leading-6 text-slate-700">First check whether the visit already appears in the destination queue and whether it remains in the sending queue. Retry only after checking both sides to avoid duplicate active entries.</p></details>
            <details className="rounded-xl border border-slate-200 px-4 py-3"><summary className="cursor-pointer font-bold text-slate-900">Why can’t I open a page or use an action?</summary><p className="mt-2 text-sm leading-6 text-slate-700">Page access and actions depend on role permissions and the current account configuration. Ask an authorized administrator to review access; manual navigation does not grant permissions.</p></details>
          </div>
        </section>
        {activeSection === 'Introduction' && <section className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5"><h3 className="mb-2 text-lg font-extrabold text-indigo-950">Known implementation boundary</h3><p className="text-sm leading-6 text-slate-800">This manual is generated from the live navigation labels and curated workflow notes. Screens and controls can vary by role and deployment. Where an operation depends on a server-backed authentication or integration service, verify that service is enabled; this guide does not describe demo-only controls as production features.</p></section>}
      </article>
      <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-7 py-4 text-xs font-bold uppercase tracking-wide text-slate-600 md:px-10"><span>© {new Date().getFullYear()} Visionary Care Solutions · Internal use</span><span>Topic {currentIndex + 1} of {allTopics.length}</span></div>
    </div>
  );

  return <div className="min-h-full space-y-5 pb-8 text-slate-900">
    <style>{`@media print { body * { visibility: hidden !important; } .manual-paper, .manual-paper * { visibility: visible !important; } .manual-paper { position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; border: 0 !important; box-shadow: none !important; } }`}</style>
    <header className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white/90 p-5 shadow-sm md:flex-row md:items-center">
      <div><h1 className="flex items-center gap-3 text-2xl font-black tracking-tight text-slate-950 md:text-3xl"><BookOpen className="text-teal-700" size={30} />Interactive User Manual</h1><p className="mt-1 text-sm font-medium text-slate-700">Comprehensive guide for {APP_NAME} · Automatically linked to application navigation.</p><p className="mt-1 text-xs font-bold text-teal-800">Version 3.0 · Reviewed 10 Dec 2026 · Procedure details should be reviewed when workflows change.</p></div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <label className="flex items-center gap-2 border-r border-slate-200 px-3 text-xs font-bold text-slate-700"><Globe size={16} /><span>{t.language}</span><select aria-label="Manual language" value={language} onChange={e => setLanguage(e.target.value)} className="bg-transparent py-1 text-sm font-bold text-slate-900 outline-none"><option>English</option><option>Bangla</option></select></label>
        <button onClick={downloadPDF} className="flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"><Download size={16} />{t.download}</button>
        <button onClick={printTopic} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50"><Printer size={16} />{t.print}</button>
      </div>
    </header>

    {navigationReviewNeeded && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"><span><strong>Navigation updated.</strong> The app menu changed since this manual was last viewed in this browser. Review the affected topics and procedures.</span><button onClick={acknowledgeNavigationReview} className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold hover:bg-amber-100">Mark navigation reviewed</button></div>}
    {language === 'Bangla' && <div role="status" className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-950">বাংলা নেভিগেশন লেবেল সক্রিয়। বিস্তারিত ক্লিনিক্যাল ও অপারেশনাল নির্দেশনা এই সংস্করণে ইংরেজিতে রয়েছে এবং বাংলা অনুবাদ ক্লিনিক্যাল পর্যালোচনার অপেক্ষায়।</div>}

    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[285px_minmax(0,1fr)]">
      <aside className="self-start rounded-3xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-[76px] lg:max-h-[calc(100dvh-100px)] lg:overflow-y-auto">
        <label className="mb-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"><Search size={16} className="shrink-0 text-slate-500" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search} className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500" /><kbd className="hidden rounded border bg-white px-1 text-[10px] text-slate-500 sm:inline">/</kbd></label>
        <div className="mb-2 px-3 text-[11px] font-black uppercase tracking-[0.18em] text-slate-600">{t.sections}</div>
        <button onClick={() => selectTopic('Introduction')} className={`mb-1 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-bold ${activeSection === 'Introduction' ? 'bg-teal-50 text-teal-900' : 'text-slate-800 hover:bg-slate-50'}`}>{t.intro}{activeSection === 'Introduction' && <ChevronRight size={16} />}</button>
        <button onClick={() => setShowQuickStart(!showQuickStart)} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-bold text-slate-800 hover:bg-slate-50">{t.quick}<ChevronDown size={15} className={showQuickStart ? 'rotate-180' : ''} /></button>
        {showQuickStart && <div className="mb-2 rounded-xl bg-slate-50 p-2">{['Patient Registration', 'OPD Queue', 'VAT Room Management', 'General Doctors', 'Refraction Room Management', 'Medical Records & Clinical Hub', 'E-Prescription'].map(topic => <button key={topic} onClick={() => selectTopic(topic)} className="block w-full rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-teal-900 hover:bg-teal-50">{topic}</button>)}</div>}
        <button onClick={() => setShowRoleGuides(!showRoleGuides)} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-bold text-slate-800 hover:bg-slate-50">{t.roles}<ChevronDown size={15} className={showRoleGuides ? 'rotate-180' : ''} /></button>
        {showRoleGuides && <div className="mb-2 rounded-xl bg-slate-50 p-2">{[{label:'Reception', topic:'Patient Registration'}, {label:'Doctor / clinician', topic:'Medical Records & Clinical Hub'}, {label:'VAT technician', topic:'VAT Room Management'}, {label:'Refractionist', topic:'Refraction Room Management'}, {label:'Administrator', topic:'System Settings'}].map(item => <button key={item.label} onClick={() => selectTopic(item.topic)} className="block w-full rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-white">{item.label}</button>)}</div>}
        {bookmarks.length > 0 && <div className="mt-2 border-t border-slate-100 pt-2"><div className="px-3 py-1 text-[11px] font-black uppercase tracking-widest text-slate-600">{t.bookmarks}</div>{bookmarks.map(topic => <button key={topic} onClick={() => selectTopic(topic)} className="block w-full truncate rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-teal-50">{topic}</button>)}</div>}
        {recent.length > 1 && <div className="mt-2 border-t border-slate-100 pt-2"><div className="px-3 py-1 text-[11px] font-black uppercase tracking-widest text-slate-600">{t.recent}</div>{recent.filter(topic => topic !== activeSection).slice(0,4).map(topic => <button key={topic} onClick={() => selectTopic(topic)} className="block w-full truncate rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-teal-50">{topic}</button>)}</div>}
        <div className="mt-3 border-t border-slate-100 pt-2">{visibleGroups.length ? visibleGroups.map((group: any) => <div key={group.group} className="mt-1">
          <button onClick={() => setExpandedGroups(current => current.includes(group.group) ? current.filter(name => name !== group.group) : [...current, group.group])} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.14em] text-slate-600 hover:bg-slate-50">{group.group}<ChevronDown size={14} className={expandedGroups.includes(group.group) ? '' : '-rotate-90'} /></button>
          {expandedGroups.includes(group.group) && <div className="space-y-0.5">{group.items.map((item: any) => <button key={item.path} onClick={() => selectTopic(item.title)} className={`flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold leading-5 ${activeSection === item.title ? 'bg-teal-700 text-white' : 'text-slate-800 hover:bg-teal-50 hover:text-teal-900'}`}><span>{item.subgroup ? `↳ ${item.title}` : item.title}</span>{activeSection === item.title && <ChevronRight size={14} className="mt-0.5 shrink-0" />}</button>)}</div>}
        </div>) : <p className="px-3 py-5 text-xs text-slate-600">{t.noResults}</p>}</div>
        <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-3 text-xs leading-5 text-teal-950"><div className="mb-1 flex items-center gap-2 font-black"><ShieldCheck size={15} />Role-based access</div>Only pages and actions permitted for the signed-in account can be used. Manual links do not grant access.</div>
      </aside>

      <main className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1 text-xs font-semibold text-slate-600"><button onClick={() => selectTopic('Introduction')} className="inline-flex items-center gap-1 hover:text-teal-800"><Home size={14} />Manual</button><ChevronRight size={13} /><span className="truncate text-slate-900">{guide.title}</span></div>
          <div className="flex items-center gap-2">
            <button onClick={toggleBookmark} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50" aria-label={bookmarks.includes(activeSection) ? 'Remove bookmark' : 'Bookmark topic'}>{bookmarks.includes(activeSection) ? <BookmarkCheck size={15} className="text-teal-700" /> : <Bookmark size={15} />}{bookmarks.includes(activeSection) ? 'Saved' : 'Bookmark'}</button>
            <button onClick={() => downloadPDF(true)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"><Download size={14} />Topic PDF</button>
            {guide.route && <button onClick={() => navigate(guide.route!)} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800"><ExternalLink size={14} />{t.open}</button>}
          </div>
        </div>
        {renderGuide()}
        <div className="mt-4 flex items-center justify-between gap-3">
          <button onClick={() => goTopic(currentIndex - 1)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50"><ArrowLeft size={16} />{t.previous}</button>
          <span className="text-xs font-semibold text-slate-500">{currentIndex + 1} / {allTopics.length}</span>
          <button onClick={() => goTopic(currentIndex + 1)} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800">{t.next}<ArrowRight size={16} /></button>
        </div>
        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-700"><div className="flex items-center gap-2 font-black text-slate-900"><HelpCircle size={15} className="text-teal-700" />Need help on this screen?</div><p className="mt-1">Use the Help button in the top bar to return to this topic. Access to the destination page is still controlled by your account permissions.</p></div>
      </main>
    </div>
    <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="fixed bottom-5 right-5 z-20 rounded-full border border-slate-200 bg-white p-3 text-teal-800 shadow-lg hover:bg-teal-50 print:hidden" aria-label="Back to top" title="Back to top"><ArrowLeft size={17} className="rotate-90" /></button>
  </div>;
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] || character));

const RoleCard = ({title, text}: {title:string; text:string}) => <div className="rounded-2xl border border-teal-100 bg-white p-4"><div className="mb-1 font-extrabold text-teal-900">{title}</div><p className="text-sm leading-6 text-slate-700">{text}</p></div>;

const QuickStartDiagram = () => <section className="rounded-2xl border border-teal-100 bg-gradient-to-r from-teal-50 to-white p-5"><h3 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-slate-950"><Stethoscope size={19} className="text-teal-700" />Typical OPD visit path</h3><div className="grid gap-2 sm:grid-cols-4">{[
  ['1','Register','Patient Registration'], ['2','Triage & VAT','Male Room 40 · Female Room 41'], ['3','Consult / Refraction','Configured doctor and refraction queues'], ['4','Follow-up / records','Clinic, post-op and Medical Records']
].map(([n, title, detail]) => <div key={n} className="relative rounded-xl border border-teal-100 bg-white p-3"><span className="mb-2 flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-xs font-black text-white">{n}</span><div className="text-sm font-extrabold text-slate-900">{title}</div><div className="mt-1 text-xs leading-5 text-slate-700">{detail}</div></div>)}</div><p className="mt-3 text-xs text-slate-600">Actual routing follows the active room master, patient-flow and billing configuration.</p></section>;

export default UserManual;
