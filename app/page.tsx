import InvoicePdfFrame from "@/components/invoice-pdf-frame";
import BookingContractNotice from "@/components/booking-contract-notice";
import SharedCoreSettings from '@/components/shared-core-settings';
import CustomServiceCatalog from '@/components/custom-service-catalog';
import DunningCenter from '@/components/dunning-center';
import SearchableSelect from '@/components/searchable-select';
import StudentEmailDialog from '@/components/student-email-dialog';
import {financeInvoiceSummary} from '@/lib/finance-summary';
import DatevLightSettings from '@/components/datev-light-settings';
import FullscreenButton from '@/components/fullscreen-button';
"use client";
import InvoiceJournal from "@/components/invoice-journal";
import LogbookPanel from "@/components/logbook-panel";
import { logbookHelp } from "@/lib/logbook-help";
import { movementTypes } from "@/lib/cash-movements";
import ImportVerification from "@/components/import-verification";
import {LegacyWarning} from "@/components/legacy-transition";
import { isPriceChangeEligible } from "@/lib/price-change";
import {displayName,descriptionName} from "@/lib/display-labels";
import { groupInvoiceLines } from "@/lib/invoice-lines";
import { outputCatalog } from "@/lib/output-catalog";

import { lessonsForClass } from "@/lib/training-lessons";
import LessonParticipants from "@/components/lesson-participants";
import RecordedLessonParticipants from "@/components/recorded-lesson-participants";
import ReportCatalog from "@/components/report-catalog";
import DatevExportCenter from "@/components/datev-export-center";
import PriceCombination from "@/components/price-combination";
import FullExportImport from "@/components/full-export-import";
import LegacyStaffArchive from "@/components/legacy-staff-archive";
import LegacyReports from "@/components/legacy-reports";
import LegacyPayroll from "@/components/legacy-payroll";
import LegacyVehicleArchive from "@/components/legacy-vehicle-archive";
import { StatutoryPrices } from "@/components/statutory-prices";
import { latestPrices, priceClasses, priceVariants, specialProfiles, displaySpecialProfiles } from "@/lib/price-display";
import { examLanguages, getExamLanguage } from "@/lib/exam-languages";
import {
  azavMeasures,
  type AzavMeasure,
  type AzavTransportType,
} from "@/lib/azav-measures";
import {
  tuevAdditionalFees,
  tuevClassFeeRows,
  tuevFeeEffectiveFrom,
  tuevFeeSource,
} from "@/lib/tuev-fees";
import InvoiceRequestPanel from "@/components/invoice-request-panel";
import InvoiceDispatchPanel, { InvoiceDispatchSettingsCard } from "@/components/invoice-dispatch";

import TimeCalendar, { type CalendarEntry } from "@/components/time-calendar";
import RideAlongPanel, { fetchApi } from "@/components/ride-along-panel";
import { installmentTermsText } from "@/lib/installment-terms";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpDown,
  Banknote,
  BarChart3,
  Bell,
  BookOpenCheck,
  BriefcaseBusiness,
  BusFront,
  Calculator,
  CalendarDays,
  CalendarCheck2,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleHelp,
  ClipboardCheck,
  Clock3,
  CreditCard,
  Database,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Gauge,
  Globe2,
  History,
  Landmark,
  LayoutDashboard,
  MapPin,
  Mail,
  MoreHorizontal,
  MessagesSquare,
  Plus,
  Phone,
  Printer,
  ReceiptText,
  RefreshCw,
  Route,
  Search,
  Settings,
  Smartphone,
  Trash2,
  Upload,
  UserPlus,
  UserMinus,
  UsersRound,
  Wrench,
  Paperclip,
  HandCoins,
  Undo2,
  Ban,
  FileX,
  ShieldCheck, FileWarning, HardDriveDownload } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem,DropdownMenuLabel,DropdownMenuSeparator} from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import FeatureSwitchCard, { FeatureSwitchGrid } from "@/components/feature-switch-card";
import {
  InstallmentAndReminderCenter,
  PaymentCenter,
} from "./finance-payments";
import { AccountingJournal, FinanceOverview, DatevReadiness } from "./finance-journal";
import { ExamPlanner } from "./exam-planner";
import DeviceManagement from "./device-management";
import OfficeDeviceConnect, { OfficeMyAccess } from "@/components/office-device-connect";
import OfficeUsersAdmin from "@/components/office-users-admin";
import VehicleCalendar from "@/components/vehicle-calendar";
import StaffSyncCard from "@/components/staff-sync-card";
import BackupStatusPanel, { BackupWarning } from "@/components/backup-status";

async function officeVehicleApi<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, { method, cache: "no-store", headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(json.error || "Aktion fehlgeschlagen.");
  return json;
}
import ReceiptAccessSettings from "./receipt-access-settings";
import ReceiptScanningSettings from "@/components/receipt-scanning-settings";

type View =
  | "dashboard"
  | "students"
  | "registrations"
  | "schedule"
  | "vehicleCalendar"
  | "examPlanning"
  | "team"
  | "fleet"
  | "resources"
  | "logbook"
  | "billing"
  | "reports"
  | "outputs"
  | "help"
  | "settings";
type OwnerFollowUp = {id:string;type:"rate"|"invoice"|"inactive"|"training"|"vehicle";title:string;detail:string;href:string;severity:"red"|"amber"|"blue";dueDate:string;daysOverdue?:number;amountCents?:number};
type OwnerDashboard = { weekStart:string; newStudents:number; completedAppointments:number; exams:number; passedExams:number; invoicedCents:number; receivedCents:number; unbilledCents:number; followUps:number; attention:OwnerFollowUp[] };
type Student = {
  id: string;
  studentNo: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  email: string;
  phone: string;
  branch: string;
  licenseClass: string;
  status: string;
  source: string;
  data: Record<string, unknown>;
  assignedInstructorIds: string[];
  createdAt: string;
  paidCents?: number;
  openCents?: number;
  updatedAt: string;
};
type Registration = {
  id: string;
  referenceNo: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  email: string;
  phone: string;
  branch: string;
  licenseClass: string;
  status: string;
  source: string;
  duplicateStudentId?: string | null;
  data: Record<string, unknown>;
  createdAt: string;
};
type InvoiceItem = {
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number;
};
type Invoice = {
  pdfExport?: {status:string;package_no:string;created_at:string;confirmed_at:string} | null;
  creditAppliedCents?: number;
  projectedCreditCents?: number;
  paidCents?: number;
  openCents?: number;
  id: string;
  invoiceNo: string;
  studentId: string;
  recipient: string;
  recipientAddress: string;
  issueDate: string;
  serviceDate: string;
  items: InvoiceItem[];
  netAmountCents: number;
  taxAmountCents: number;
  grossAmountCents: number;
  dueDate: string;
  status: string;
  datevStatus: string;
  documentType?: string;
  relatedInvoiceId?: string;
  notes: string;
  paidAt: string;
  createdAt: string;
};
type CashEntry = {
  id: string;
  entryNo: number;
  entryDate: string;
  kind: "einnahme" | "ausgabe";
  amountCents: number;
  taxRate: number;
  account: string;
  contraAccount: string;
  receiptNo: string;
  description: string;
  note: string;
  status: string;
  datevStatus: string;
  lockedAt: string;
};
type BankEntry = {
  id: string;
  bookingDate: string;
  valueDate: string;
  amountCents: number;
  counterparty: string;
  purpose: string;
  iban: string;
  bankReference: string;
  invoiceId?: string | null;
  status: string;
  datevStatus: string;
};
type AccountingTransfer = {
  id: string;
  bookingDate: string;
  amountCents: number;
  fromAccount: string;
  toAccount: string;
  receiptNo: string;
  description: string;
  datevStatus: string;
  createdAt: string;
};
type InvoiceRunSettings = {
  periodEnabled: boolean;
  periodDays: number;
  amountEnabled: boolean;
  minimumGrossCents: number;
  serviceAgeEnabled: boolean;
  serviceAgeDays: number;
  minimumItemsEnabled: boolean;
  minimumItems: number;
  ruleMode: string;
  activeOnly: boolean;
  branch: string;
  payerTypes: string[];
  dueDays: number;
};
type InvoiceRunCandidate = {
  studentId: string;
  studentNo: string;
  name: string;
  branch: string;
  payerType: string;
  recipient: string;
  serviceCount: number;
  openGrossCents: number;
  creditCents: number;
  remainingCents: number;
  oldestOpenDate: string;
  lastInvoiceDate: string;
  reasons: string[];
  blockedReason: string;
};
type DatevSettings = {
  consultantNo: string;
  clientNo: string;
  accountLength: number;
  chart: string;
  taxationType: string;
  fiscalYearStart: string;
  defaultDebtor: string;
  debtorStart: number;
  debtorEnd: number;
  revenueAccount19: string;
  revenueAccount7: string;
  revenueAccount0: string;
  advanceAccount19: string;
  advanceAccount7: string;
  advanceAccount0: string;
  cashAccount: string;
  bankAccount: string;
  transferAccount: string;
};
type DatevExportRun = {
  id: string;
  exportType: string;
  periodFrom: string;
  periodTo: string;
  recordCount: number;
  fileName: string;
  status: string;
  createdAt: string;
};
type Appointment = {
  pickupType?:string;pickupAddress?:string;
  id: string;
  type: string;
  title: string;
  studentId?: string | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  instructor: string;
  vehicle: string;
  branch: string;
  status: string;
  lessonKind: string;
  licenseClass: string;
  theoryKind: string;
  coursePart: string;
  examKind: string;
  examResult: string;
  startOdometer: number;
  endOdometer: number;
  note: string;
};
type StaffMember = {
  logbookEnabled?: boolean;
  /** Stammdaten kommen aus der Fahrschulverwaltung (Mitarbeiter-Abgleich) und sind hier schreibgeschützt. */
  synced?: boolean;
  id: string;
  employeeNo: string;
  firstName: string;
  lastName: string;
  role: string;
  email: string;
  phone: string;
  branches: string[];
  licenseClasses: string[];
  qualifications: string[];
  status: string;
  dailyTargetMinutes: number;
  note: string;
};
type StaffActivity = {
  id: string;
  staffId: string;
  type: string;
  title: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  branch: string;
  vehicle: string;
  startOdometer: number;
  endOdometer: number;
  status: string;
  isPaid: boolean;
  requiresProof: boolean;
  isPrivate: boolean;
  note: string;
};
type ActivityTemplate = {
  id: string;
  name: string;
  type: string;
  defaultStartTime: string;
  defaultEndTime: string;
  allDay: boolean;
  active: boolean;
  isPaid: boolean;
  requiresProof: boolean;
  isPrivate: boolean;
  sortOrder: number;
};
type Vehicle = {
  id: string;
  plate: string;
  brand: string;
  model: string;
  vehicleType: string;
  licenseClasses: string[];
  transmission: string;
  branch: string;
  status: string;
  odometer: number;
  fleetSince: string;
  plannedFleetEnd: string;
  nextHu: string;
  nextSp: string;
  nextMaintenance: string;
  note: string;
};
type VehicleTrip = {
  id: string;
  appointmentId?: string | null;
  vehicle: string;
  driver: string;
  tripDate: string;
  startTime: string;
  endTime: string;
  startOdometer: number;
  endOdometer: number;
  category: string;
  purpose: string;
  destination: string;
  source: string;
  note: string;
  lockedAt: string;
};
type PriceItem = {
  quantityUnit?: string;
  referenceQuantity?: number;
  id: string;
  profile: string;
  category: string;
  description: string;
  grossAmountCents: number;
  taxRate: number;
  source: string;
  effectiveFrom: string;
  active: boolean;
  bookOnEnrollment: boolean;
  sortOrder: number;
  updatedAt: string;
};
type StartChargeDraft = {
  key: string;
  description: string;
  grossAmountCents: number;
  taxRate: number;
  selected: boolean;
};
type StaffDraft = Omit<
  StaffMember,
  "id" | "branches" | "licenseClasses" | "qualifications" | "dailyTargetMinutes"
> & {
  id?: string;
  branches: string;
  licenseClasses: string;
  qualifications: string;
  dailyTargetMinutes: string;
};
type VehicleDraft = Omit<Vehicle, "id" | "licenseClasses" | "odometer"> & {
  id?: string;
  licenseClasses: string;
  odometer: string;
};
type StudentDraft = {
  id?: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  birthPlace: string;
  nationality: string;
  language: string;
  examLanguage: string;
  email: string;
  phone: string;
  landline: string;
  street: string;
  houseNo: string;
  postalCode: string;
  city: string;
  branch: string;
  licenseClass: string;
  licenseClasses: string[];
  status: string;
  source: string;
  existingLicense: string;
  transmission: string;
  preferredInstructor: string;
  assignedInstructorIds: string[];
  guardianName: string;
  guardianName2: string;
  guardianEmail: string;
  guardianPhone: string;
  bf17Companion1: string;
  bf17Companion2: string;
  bf17Companion3: string;
  applicationNo: string;
  payerType: string;
  paymentModel: string;
  payerName: string;
  invoiceDelivery: string;
  billingEmail: string;
  billingStreet: string;
  billingPostalCode: string;
  billingCity: string;
  datevDebtorNo: string;
  voucherNo: string;
  costApprovalUntil: string;
  costLimit: string;
  azavTransportType: AzavTransportType;
  azavMeasureId: string;
  azavMeasureCode: string;
  azavMeasureTitle: string;
  rideAlongTarget?: string;
  azavTotalCostCents: number;
  azavHourlyRateCents: number;
  azavInstructionHours: number;
  azavPracticalHours: number;
  privacyConsent: boolean;
  contactConsent: boolean;
  note: string;
};

const branches = [
  "Darme · Hauptstelle",
  "Bramsche (Lingen)",
  "Emsbüren",
  "Dalum",
  "Lingen-City",
];
const invoiceRunPayerCategories = [
  "selbstzahler",
  "Ratenzahler",
  "Eltern/Familie",
  "Arbeitgeber",
  "Agentur für Arbeit",
  "Jobcenter",
  "Rentenversicherung",
  "Berufsgenossenschaft",
  "sonstiger Kostenträger",
];
const classes = [
  "B",
  "B197",
  "B196",
  "BE",
  "B96",
  "AM",
  "A1",
  "A2",
  "A",
  "C1",
  "C1E",
  "C",
  "CE",
  "D1",
  "D1E",
  "D",
  "DE",
  "L",
  "T",
];
const emptyDraft: StudentDraft = {
  firstName: "",
  lastName: "",
  birthDate: "",
  birthPlace: "",
  nationality: "",
  language: "Deutsch",
  examLanguage: "Deutsch",
  email: "",
  phone: "",
  landline: "",
  street: "",
  houseNo: "",
  postalCode: "",
  city: "",
  branch: branches[0],
  licenseClass: "B",
  licenseClasses: ["B"],
  status: "aktiv",
  source: "Büro",
  existingLicense: "",
  transmission: "offen",
  preferredInstructor: "",
  assignedInstructorIds: [],
  guardianName: "",
  guardianName2: "",
  guardianEmail: "",
  guardianPhone: "",
  bf17Companion1: "",
  bf17Companion2: "",
  bf17Companion3: "",
  applicationNo: "",
  payerType: "selbstzahler",
  paymentModel: "einzelabrechnung",
  payerName: "",
  invoiceDelivery: "",
  billingEmail: "",
  billingStreet: "",
  billingPostalCode: "",
  billingCity: "",
  datevDebtorNo: "",
  voucherNo: "",
  costApprovalUntil: "",
  costLimit: "",
  azavTransportType: "gueterverkehr",
  azavMeasureId: "",
  azavMeasureCode: "",
  azavMeasureTitle: "",
  azavTotalCostCents: 0,
  azavHourlyRateCents: 0,
  azavInstructionHours: 0,
  azavPracticalHours: 0,
  privacyConsent: false,
  contactConsent: false,
  note: "",
};
const emptyStaff: StaffDraft = {
  employeeNo: "",
  firstName: "",
  lastName: "",
  role: "Fahrlehrer",
  email: "",
  phone: "",
  branches: branches[0],
  licenseClasses: "B",
  qualifications: "",
  status: "aktiv",
  dailyTargetMinutes: "450",
  note: "",
};
const emptyVehicle: VehicleDraft = {
  plate: "",
  brand: "",
  model: "",
  vehicleType: "Pkw",
  licenseClasses: "B",
  transmission: "Schaltung",
  branch: branches[0],
  status: "aktiv",
  odometer: "",
  fleetSince: "",
  plannedFleetEnd: "",
  nextHu: "",
  nextSp: "",
  nextMaintenance: "",
  note: "",
};
const emptyActivity = {
  id: "",
  templateId: "",
  staffId: "",
  type: "sonstiges",
  title: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  startTime: "",
  endTime: "",
  branch: "",
  vehicle: "",
  startOdometer: "",
  endOdometer: "",
  status: "geplant",
  isPaid: true,
  requiresProof: false,
  isPrivate: false,
  note: "",
};

function studentToDraft(student: Student): StudentDraft {
  const savedClasses = Array.isArray(student.data.licenseClasses)
    ? student.data.licenseClasses.filter(
        (value): value is string =>
          typeof value === "string" && Boolean(value.trim()),
      )
    : [];
  return {
    ...emptyDraft,
    ...student.data,
    examLanguage:
      getExamLanguage(student.data.examLanguage)?.label || "Deutsch",
    id: student.id,
    firstName: student.firstName,
    lastName: student.lastName,
    birthDate: student.birthDate,
    email: student.email,
    phone: student.phone,
    branch: student.branch,
    licenseClass: student.licenseClass,
    licenseClasses: savedClasses.length ? savedClasses : [student.licenseClass],
    status: student.status,
    source: student.source,
    assignedInstructorIds: student.assignedInstructorIds ?? [],
  } as StudentDraft;
}

export default function Home() {
  const [view, setView] = useState<View>("dashboard");
  // Vor/Zurück in der installierten App: jeder Bereichswechsel wird ein Verlaufseintrag.
  const navIdx = useRef(0), navMax = useRef(0), navFromPop = useRef(false), navReady = useRef(false);
  const [navCan, setNavCan] = useState({ back: false, forward: false });
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const state = event.state as { ftgView?: View; ftgIdx?: number } | null;
      if (!state?.ftgView) return;
      navFromPop.current = true; navIdx.current = state.ftgIdx || 0;
      setNavCan({ back: navIdx.current > 0 || window.history.length > 1, forward: navIdx.current < navMax.current });
      setView(state.ftgView);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (navFromPop.current) { navFromPop.current = false; return; }
    const current = window.history.state as { ftgView?: View; ftgIdx?: number } | null;
    if (!navReady.current) {
      navReady.current = true;
      navIdx.current = typeof current?.ftgIdx === "number" ? current.ftgIdx : 0;
      navMax.current = Math.max(navMax.current, navIdx.current);
      window.history.replaceState({ ...(current || {}), ftgView: view, ftgIdx: navIdx.current }, "");
    } else if (current?.ftgView !== view) {
      navIdx.current += 1; navMax.current = navIdx.current;
      window.history.pushState({ ftgView: view, ftgIdx: navIdx.current }, "");
    }
    setNavCan({ back: navIdx.current > 0 || window.history.length > 1, forward: navIdx.current < navMax.current });
  }, [view]);
  useEffect(()=>{if(new URLSearchParams(window.location.search).get('bereich')==='kalender')setView('schedule');if(new URLSearchParams(window.location.search).get('bereich')==='kasse'||new URLSearchParams(window.location.search).get('bereich')==='finanzen')setView('billing');if(new URLSearchParams(window.location.search).get('bereich')==='auswertungen'||new URLSearchParams(window.location.search).get('bereich')==='einstellungen')setView('settings');},[]);
  const [students, setStudents] = useState<Student[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffActivities, setStaffActivities] = useState<StaffActivity[]>([]);
  const [activityTemplates, setActivityTemplates] = useState<
    ActivityTemplate[]
  >([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleTrips, setVehicleTrips] = useState<VehicleTrip[]>([]);
  const [prices, setPrices] = useState<PriceItem[]>([]);
  const [counts, setCounts] = useState({
    students: 0,
    newRegistrations: 0,
    openRegistrations: 0,
    draftInvoices: 0,
    unmatchedPayments: 0,
    overdueRates: 0,
    reminderDrafts: 0,
    owner: { weekStart:"", newStudents:0, completedAppointments:0, exams:0, passedExams:0, invoicedCents:0, receivedCents:0, unbilledCents:0, followUps:0, attention:[] } as OwnerDashboard,
  });
  const [logbookEnabled, setLogbookEnabled] = useState(true);
  const [priceError, setPriceError] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [dashboardReady,setDashboardReady] = useState(false);
  const [message, setMessage] = useState("");
  const [studentDraft, setStudentDraft] = useState<StudentDraft | null>(null);
  const [studentSaveError, setStudentSaveError] = useState("");
  const studentSaveAttempt = useRef("");
  const studentSaveInFlight = useRef(false);
  const studentEditReturn = useRef<{id:string;tab:string;fromMobile:boolean}|null>(null);
  useEffect(() => { studentSaveAttempt.current = ""; setStudentSaveError(""); }, [Boolean(studentDraft)]);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [saving, setSaving] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invoiceEdit, setInvoiceEdit] = useState<Invoice | null>(null);
  const [appointmentSeed,setAppointmentSeed]=useState<{appointmentDate:string;startTime:string;type?:string;studentId?:string;licenseClass?:string;branch?:string}|null>(null);
  const [activitySeed,setActivitySeed]=useState<{type:string;title:string;startDate:string;endDate:string;startTime:string;endTime:string;staffId:string;branch:string}|null>(null);
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [appointmentEdit, setAppointmentEdit] = useState<Appointment | null>(
    null,
  );
  const [activityEdit, setActivityEdit] = useState<StaffActivity | null>(null);
  const [staffDraft, setStaffDraft] = useState<StaffDraft | null>(null);
  const [vehicleDraft, setVehicleDraft] = useState<VehicleDraft | null>(null);

  async function reload(options?: { silent?: boolean }) {
    if (!options?.silent) setLoading(true);
    try {
      async function read<T>(url:string):Promise<T> {
        const response=await fetch(url);
        if(!response.ok)throw new Error('Daten konnten nicht geladen werden: '+url);
        return response.json() as Promise<T>;
      }
      // Publish the dashboard as soon as its own data is ready. Other sections
      // remain gated by loading until their full data has arrived.
      const primary=Promise.all([
        read<{students?:Student[];unavailable?:boolean}>('/api/students'),
        read<{registrations?:Registration[]}>('/api/registrations'),
        read<typeof counts>('/api/dashboard'),
        read<{appointments?:Appointment[]}>('/api/appointments'),
      ]).then(([sj,rj,dj,aj])=>{
        if(sj.unavailable)throw new Error('Die Fahrschülerliste konnte nicht geladen werden.');
        const loadedStudents=sj.students??[];
        setStudents(loadedStudents);setRegistrations(rj.registrations??[]);
        setCounts(dj);setAppointments(aj.appointments??[]);setDashboardReady(true);
        return loadedStudents;
      });
      const secondary=Promise.all([
        read<{invoices?:Invoice[]}>('/api/invoices').then(j=>setInvoices(j.invoices??[])),
        read<{staff?:StaffMember[]}>('/api/staff').then(j=>setStaff(j.staff??[])),
        read<{activities?:StaffActivity[]}>('/api/staff-activities').then(j=>setStaffActivities(j.activities??[])),
        read<{templates?:ActivityTemplate[]}>('/api/activity-templates').then(j=>setActivityTemplates(j.templates??[])),
        read<{vehicles?:Vehicle[]}>('/api/vehicles').then(j=>setVehicles(j.vehicles??[])),
        read<{trips?:VehicleTrip[]}>('/api/vehicle-trips').then(j=>setVehicleTrips(j.trips??[])),
        read<{logbookEnabled?:boolean}>('/api/settings').then(j=>setLogbookEnabled(j.logbookEnabled!==false)),
      ]);
      const [loadedStudents]=await Promise.all([primary,secondary]);
      const editId = new URLSearchParams(window.location.search).get("edit");
      const editStudent = loadedStudents.find((item) => item.id === editId);
      if (editStudent) {
        setView("students");
        setStudentDraft(studentToDraft(editStudent));
        const editQuery = new URLSearchParams(window.location.search);
        const returnTab = editQuery.get("editTab") || "overview";
        studentEditReturn.current = { id: editStudent.id, tab: ["overview","contact","training","theory","practice","payments","invoices","services","exams","history","documents","transition"].includes(returnTab) ? returnTab : "overview", fromMobile: editQuery.get("editFrom") === "mobile" };
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.delete("edit");
        currentUrl.searchParams.delete("editTab");
        currentUrl.searchParams.delete("editFrom");
        window.history.replaceState(
          window.history.state,
          "",
          `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`,
        );
      }
    } finally {
      setLoading(false);
    }
    try {
      const response = await fetch("/api/prices", {
        signal: AbortSignal.timeout(8000),
      });
      const result = (await response.json()) as {
        prices?: PriceItem[];
        error?: string;
      };
      setPrices(result.prices ?? []);
      setPriceError(
        response.ok
          ? ""
          : (result.error ?? "Die Preisliste konnte nicht geladen werden."),
      );
    } catch {
      setPriceError(
        "Die Preisliste lädt noch nicht. Die übrige Verwaltung ist vollständig nutzbar.",
      );
    }
  }
  useEffect(() => {
    void reload();
  }, []);
  useEffect(() => {
    if (
      view === "team" ||
      view === "fleet" ||
      view === "reports" ||
      view === "resources"
    )
      setView("settings");
  }, [view]);

  const filteredStudents = students.filter((student) =>
    `${student.firstName} ${student.lastName} ${student.studentNo} ${studentLicenseClasses(student).join(" ")} ${student.branch}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const activeRegistrations = registrations.filter(
    (item) => item.status !== "übernommen" && item.status !== "abgelehnt",
  );

  async function saveStudent(startCharges?: StartChargeDraft[]) {
    if (!studentDraft || studentSaveInFlight.current) return;
    studentSaveInFlight.current = true;
    setStudentSaveError("");
    if (!studentSaveAttempt.current) studentSaveAttempt.current = crypto.randomUUID();
    setSaving(true);
    try {
    setMessage("");
    const {
      id,
      firstName,
      lastName,
      birthDate,
      email,
      phone,
      branch,
      licenseClass,
      licenseClasses,
      assignedInstructorIds,
      status,
      source,
      ...data
    } = studentDraft;
    const response = await fetch(id ? `/api/students/${id}` : "/api/students", {
      method: id ? "PUT" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        creationRequestId: studentSaveAttempt.current,
        firstName,
        lastName,
        birthDate,
        email,
        phone,
        branch,
        licenseClass: licenseClasses[0] || licenseClass || "B",
        status,
        source,
        assignedInstructorIds,
        data: {
          ...data,
          licenseClasses,
          ...(!id && startCharges ? { startCharges } : {}),
        },
      }),
    });
    const result = (await response.json()) as {
      error?: string;
      bookedCharges?: number;
      id?: string;
    };
    if (!response.ok) setStudentSaveError(result.error ?? "Speichern nicht möglich.");
    else {
      setStudentDraft(null);
      if (!id && result.id) {
        setSaving(false);
        window.location.assign(
          `/fahrschueler/${result.id}?tab=documents&printFunnel=1`,
        );
        return;
      }
      if (id) {
        const origin = studentEditReturn.current?.id === id ? studentEditReturn.current : null;
        const query = new URLSearchParams({ tab: origin?.tab || "overview" });
        if (origin?.fromMobile) query.set("from", "mobile");
        window.location.assign(`/fahrschueler/${encodeURIComponent(id)}?${query}`);
        return;
      }
      await reload();
      setMessage(
        id
          ? "Fahrschülerakte wurde aktualisiert."
          : `Fahrschüler wurde angelegt. ${result.bookedCharges ?? 0} Startkostenpositionen wurden in die Leistungsübersicht übernommen.`,
      );
    }
    } catch {
      setStudentSaveError("Die Verbindung wurde unterbrochen. Bitte erneut versuchen. Bereits gespeicherte Startleistungen werden nicht doppelt gebucht.");
    } finally { studentSaveInFlight.current = false; setSaving(false); }
  }

  async function acceptRegistration(
    item: Registration,
    charges: StartChargeDraft[],
    confirmDuplicate: boolean,
  ) {
    setSaving(true);
    setMessage("");
    try {
    const response = await fetch(`/api/registrations/${item.id}/accept`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ charges, confirmDuplicate }),
    });
    const result = (await response.json()) as {
      error?: string;
      studentId?: string;
      studentNo?: string;
      bookedCharges?: number;
    };
    if (!response.ok) setMessage(result.error ?? "Übernahme nicht möglich.");
    else {
      setRegistration(null);
      if (result.studentId) {
        setSaving(false);
        window.location.assign(
          `/fahrschueler/${result.studentId}?tab=documents&printFunnel=1`,
        );
        return;
      }
      await reload();
      setView("registrations");
      setMessage(
        `Anmeldung wurde als ${result.studentNo} übernommen und der Fahrschüler auf Aktiv gesetzt. ${result.bookedCharges ?? 0} Startkostenpositionen wurden gebucht.`,
      );
    }
    } catch { setMessage("Die Verbindung wurde unterbrochen. Bitte erneut übernehmen; eine bereits erfolgreiche Übernahme öffnet dieselbe Schülerakte."); }
    finally { setSaving(false); }
  }

  async function saveRegistrationCharges(
    item: Registration,
    charges: StartChargeDraft[],
  ) {
    setSaving(true);
    setMessage("");
    const response = await fetch(`/api/registrations/${item.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ charges }),
    });
    const result = (await response.json()) as {
      error?: string;
      locked?: number;
    };
    if (!response.ok)
      setMessage(
        result.error ?? "Startkosten konnten nicht gespeichert werden.",
      );
    else {
      setRegistration(null);
      await reload();
      setView("registrations");
      setMessage(
        result.locked
          ? `Startkosten wurden gespeichert. ${result.locked} bereits abgerechnete Positionen blieben unverändert.`
          : "Startkosten wurden gespeichert.",
      );
    }
    setSaving(false);
  }

  return (
    <main className="core-app" data-workspace={view}>
      <aside className="core-sidebar">
        <div className="core-brand core-brand-logo core-brand-home" role="button" tabIndex={0} title="Zum Dashboard" aria-label="Zum Dashboard" onClick={() => setView("dashboard")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setView("dashboard"); } }}>
          <img src="/ftg-logo.jpg" alt="Fahrschulteam" />
          <p>Verwaltung</p>
        </div>
        <nav className="core-nav" aria-label="Hauptnavigation"><span className="workspace-nav-label">Arbeitsbereiche</span>
          <NavButton
            active={view === "dashboard"}
            icon={<LayoutDashboard />}
            label="Dashboard"
            shortLabel="Start"
            onClick={() => setView("dashboard")}
          />
          <NavButton
            active={view === "students"}
            icon={<UsersRound />}
            label="Fahrschüler"
            shortLabel="Schüler"
            onClick={() => setView("students")}
          />
          <NavButton
            active={view === "schedule"}
            icon={<CalendarDays />}
            label="Kalender"
            shortLabel="Kalender"
            onClick={() => setView("schedule")}
          />
          <NavButton
            active={view === "vehicleCalendar"}
            icon={<Car />}
            label="Fahrzeugkalender"
            shortLabel="Fahrzeuge"
            onClick={() => setView("vehicleCalendar")}
          />
          <NavButton
            active={view === "examPlanning"}
            icon={<CalendarCheck2 />}
            label="Prüfungsplanung"
            shortLabel="Prüfungen"
            onClick={() => setView("examPlanning")}
          />
          <NavButton
            active={view === "billing"}
            icon={<Calculator />}
            label="Abrechnung & DATEV"
            shortLabel="Finanzen"
            onClick={() => window.location.assign("/?bereich=finanzen")}
          />
        </nav>
        <div className="core-project-links"><span className="workspace-nav-label">Apps & Entwicklung</span>
          <a href="/app-vorschau?typ=fahrlehrer"><Smartphone size={17} /> Fahrlehrer-App ansehen</a>
          <a href="/app-vorschau?typ=schueler"><Smartphone size={17} /> Schüler-App ansehen</a>
          {/* Pflichtenheft (/pflichtenheft) und Praxistests (/pruefungen) bleiben per Adresse erreichbar, stehen aber nicht mehr im Menü. */}
        </div>
      </aside>
      <section className="core-main">
        <header className="core-topbar">
          <div>

            <h1>
              {view === "dashboard"
                ? "Dashboard"
                : view === "students"
                  ? "Fahrschüler"
                  : view === "registrations"
                    ? "Anmeldungen"
                    : view === "schedule"
                      ? "Termin- und Ausbildungskalender"
                      : view === "vehicleCalendar"
                      ? "Fahrzeugkalender"
                      : view === "examPlanning"
                        ? "Prüfungsplanung"
                        : view === "team"
                          ? "Team"
                          : view === "fleet"
                            ? "Fuhrpark"
                            : view === "resources"
                              ? "Team & Fuhrpark"
                              : view === "logbook"
                                ? "Fahrtenbuch"
                                : view === "reports"
                                  ? "Auswertungen"
                                  : view === "help"
                                    ? "Hilfe & Lösungen"
                                    : view === "settings"
                                      ? "Einstellungen"
                                      : "Abrechnung & DATEV"}
            </h1>
          </div>
          <div className="core-top-actions">
            <div className="core-history-buttons">
              <button type="button" className="icon-button" aria-label="Zurück" title="Zurück" disabled={!navCan.back} onClick={() => window.history.back()}><ChevronLeft size={20} /></button>
              <button type="button" className="icon-button" aria-label="Vor" title="Vor" disabled={!navCan.forward} onClick={() => window.history.forward()}><ChevronRight size={20} /></button>
            </div>
            <FullscreenButton />
            <button type="button" className="icon-button core-header-link" aria-label="Hilfe & Lösungen" title="Hilfe & Lösungen" aria-pressed={view === "help"} onClick={() => setView("help")}><CircleHelp size={20} /></button>
            <button type="button" className="icon-button core-header-link" aria-label="Einstellungen" title="Einstellungen" aria-pressed={view === "settings"} onClick={() => setView("settings")}><Settings size={20} /></button>
            <button
              className="icon-button"
              aria-label="Aktualisieren"
              onClick={() => void reload()}
            >
              <RefreshCw size={18} />
            </button>
            <div className="notification-button">
              <Bell size={18} />
              {counts.newRegistrations > 0 && (
                <span>{counts.newRegistrations}</span>
              )}
            </div>
            <div className="user-chip">TG</div>
          </div>
        </header>
        {message && (
          <div
            className={`core-message ${message.includes("nicht") || message.includes("Dublette") ? "core-message-error" : ""}`}
          >
            {message}
            <button onClick={() => setMessage("")}>×</button>
          </div>
        )}
        {loading && !(view === "dashboard" && dashboardReady) ? (
          <div className="core-loading">Daten werden geladen …</div>
        ) : (
          <>
            {view === "dashboard" && (
              <Dashboard
                onNewStudent={() => setStudentDraft({ ...emptyDraft })}
                openAppointment={(item)=>{setAppointmentEdit(item);setAppointmentOpen(true);}}
                counts={counts}
                registrations={activeRegistrations}
                students={students}
                appointments={appointments}
                vehicles={vehicles}
                setView={setView}
                openRegistration={setRegistration}
              />
            )}
            {view === "students" && (
              <StudentsView
                students={filteredStudents}
                staff={staff}
                query={query}
                setQuery={setQuery}
                onNew={() => setStudentDraft({ ...emptyDraft })}
                onAppointment={(student) => { setAppointmentSeed({ appointmentDate: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }), startTime: "08:00", type: "fahrstunde", studentId: student.id, licenseClass: student.licenseClass, branch: student.branch }); setAppointmentEdit(null); setAppointmentOpen(true); }}
                onArchive={async (student) => { const response = await fetch(`/api/students/${student.id}/archive`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error || "Archivieren fehlgeschlagen."); await reload(); setMessage(`${student.firstName} ${student.lastName} wurde archiviert.`); }}
                onOpen={(student) => {
                  window.location.href = `/fahrschueler/${student.id}`;
                }}
              />
            )}
            {view === "registrations" && (
              <RegistrationsView
                registrations={registrations}
                prices={prices}
                open={setRegistration}
              />
            )}
            {view === "schedule" && (
              <ScheduleView
                students={students}
                appointments={appointments}
                staff={staff}
                activities={staffActivities}
                vehicles={vehicles}
                onNew={(date,time) => {
                  setAppointmentSeed(date?{appointmentDate:date,startTime:time||"08:00"}:null);
                  setAppointmentEdit(null);
                  setAppointmentOpen(true);
                }}
                onEditAppointment={(item) => {
                  setAppointmentEdit(item);
                  setAppointmentOpen(true);
                }}
                onEditActivity={(item) => {
                  if (item.isPrivate) { setMessage("Private Einträge der Fahrlehrer werden nur als „Privat“ angezeigt und können hier nicht geöffnet werden."); return; }
                  setActivitySeed(null);
                  setActivityEdit(item);
                  setActivityOpen(true);
                }}
                reload={reload}
                setMessage={setMessage}
              />
            )}
            {view === "vehicleCalendar" && (
              <div className="core-content">
                <VehicleCalendar
                  api={officeVehicleApi}
                  mode="office"
                  staff={staff.filter((p) => p.status === "aktiv" && p.role === "Fahrlehrer").map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}` }))}
                  documentUrl={(id) => `/api/vehicle-calendar/documents?id=${encodeURIComponent(id)}`}
                />
              </div>
            )}
            {view === "examPlanning" && (
              <ExamPlanner
                students={students}
                staff={staff}
                vehicles={vehicles}
                afterChange={async () => {
                  // Im Hintergrund aktualisieren: die Prüfungsplanung bleibt
                  // stehen, nichts springt um. Meldungen zeigt die Planung selbst.
                  await reload({ silent: true });
                }}
              />
            )}
            {view === "billing" && (
              <BillingView
                students={students}
                invoices={invoices}
                onNew={() => {
                  setInvoiceEdit(null);
                  setInvoiceOpen(true);
                }}
                onOpen={(invoice) => {
                  setInvoiceEdit(invoice);
                  setInvoiceOpen(true);
                }}
                afterChange={async (text) => {
                  setMessage(text);
                  await reload();
                }}
                refreshQuietly={() => reload({ silent: true })}
              />
            )}
            {view === "help" && <HelpView setView={setView} />}
            {view === "settings" && (
              <SettingsView
                staff={staff}
                students={students}
                appointments={appointments}
                activities={staffActivities}
                vehicles={vehicles}
                trips={vehicleTrips}
                templates={activityTemplates}
                prices={prices}
                priceError={priceError}
                logbookEnabled={logbookEnabled}
                setLogbookEnabled={setLogbookEnabled}
                onNewStaff={() => setStaffDraft({ ...emptyStaff })}
                onEditStaff={(item) =>
                  setStaffDraft({
                    ...item,
                    branches: item.branches.join(", "),
                    licenseClasses: item.licenseClasses.join(", "),
                    qualifications: item.qualifications.join(", "),
                    dailyTargetMinutes: String(item.dailyTargetMinutes || 450),
                  })
                }
                onNewVehicle={() => setVehicleDraft({ ...emptyVehicle })}
                onEditVehicle={(item) =>
                  setVehicleDraft({
                    ...item,
                    licenseClasses: item.licenseClasses.join(", "),
                    odometer: String(item.odometer || ""),
                  })
                }
                afterSave={async (text) => {
                  setMessage(text);
                  await reload();
                }}
              />
            )}
          </>
        )}
        {!loading && view === "logbook" && (
          <LogbookPanel api={logbookApi} vehicles={vehicles} />
        )}
      </section>
      <StudentSheet
        draft={studentDraft}
        error={studentSaveError}
        setDraft={setStudentDraft}
        saving={saving}
        prices={prices}
        staff={staff}
        onSave={saveStudent}
      />
      <RegistrationSheet
        item={registration}
        close={() => setRegistration(null)}
        saving={saving}
        prices={prices}
        onAccept={acceptRegistration}
        onSaveCharges={saveRegistrationCharges}
      />
      <InvoiceSheet
        open={invoiceOpen}
        item={invoiceEdit}
        close={() => {
          setInvoiceOpen(false);
          setInvoiceEdit(null);
        }}
        students={students}
        afterSave={async (text) => {
          setInvoiceOpen(false);
          setInvoiceEdit(null);
          setMessage(text);
          await reload();
        }}
      />
      <AppointmentSheet
        onPersonalActivity={(value)=>{setActivitySeed(value);setActivityEdit(null);setAppointmentOpen(false);setActivityOpen(true);}}
        seed={appointmentSeed}
        open={appointmentOpen}
        item={appointmentEdit}
        close={() => {
          setAppointmentOpen(false);
          setAppointmentEdit(null);
        }}
        students={students}
        staff={staff}
        vehicles={vehicles}
        logbookEnabled={logbookEnabled}
        afterSave={async (text) => {
          setAppointmentOpen(false);
          setAppointmentEdit(null);
          setMessage(text);
          await reload();
        }}
      />
      <ActivitySheet
        seed={activitySeed}
        onBack={(date,time)=>{setActivityOpen(false);setAppointmentEdit(null);setAppointmentSeed({appointmentDate:date,startTime:time||"08:00",type:"sonstiges"});setAppointmentOpen(true);}}
        open={activityOpen}
        item={activityEdit}
        close={() => {
          setActivityOpen(false);
          setActivityEdit(null);
        }}
        staff={staff}
        vehicles={vehicles}
        templates={activityTemplates}
        afterSave={async (text) => {
          setActivityOpen(false);
          setActivityEdit(null);
          setMessage(text);
          await reload();
        }}
      />
      <StaffSheet
        draft={staffDraft}
        close={() => setStaffDraft(null)}
        afterSave={async (text) => {
          setStaffDraft(null);
          setMessage(text);
          await reload();
        }}
      />
      <VehicleSheet
        draft={vehicleDraft}
        close={() => setVehicleDraft(null)}
        afterSave={async (text) => {
          setVehicleDraft(null);
          setMessage(text);
          await reload();
        }}
      />
    </main>
  );
}

async function logbookApi<T>(path:string):Promise<T> { const response=await fetch(path); const data=await response.json() as T & {unavailable?:boolean;error?:string}; if(!response.ok||data.unavailable) throw Error(data.error||"Fahrtenbuch nicht verfügbar.");return data; }

const helpArticles: Array<{
  category: string;
  title: string;
  summary: string;
  steps: string[];
  target?: View;
  targetLabel?: string;
}> = [
  ...logbookHelp.map(a=>({...a,target:"settings" as View,targetLabel:"Zu den Einstellungen"})),
  {
    category: "Finanzen",
    title: "Rechnungsablauf im Überblick (bis DATEV)",
    summary: "Leistung → Entwurf → Freigabe → Versand → Zahlung → ggf. Mahnung; DATEV erhält monatlich ein Paket.",
    steps: [
      "Leistungen (Fahrstunden, Prüfungen, Startkosten, verkaufte Leistungen) stehen in der Schülerakte mit dem Status „Offen“.",
      "Aus offenen Leistungen wird ein Rechnungsentwurf erstellt. Kunde und DATEV sehen ihn erst nach der Freigabe.",
      "Mit „Rechnung freigeben“ wird die Rechnung „Offen“ und DATEV-bereit; danach per E-Mail oder Post versenden.",
      "Zahlungen der richtigen Rechnung zuordnen: vollständig → „Bezahlt“, teilweise → „Teilbezahlt“ mit Restbetrag.",
      "Nach Fälligkeit ohne (vollständige) Zahlung: Mahnwesen mit Zahlungserinnerung, 1. Mahnung, letzter Zahlungsaufforderung.",
      "Einmal im Monat gehen alle freigegebenen Rechnungen und Zahlungen eines Buchungsmonats als Paket an DATEV.",
      "Ratenzahlungen haben eigene Hilfethemen (Ratenverwaltung).",
    ],
    target: "billing",
    targetLabel: "Zu Abrechnung & DATEV",
  },
  {
    category: "Finanzen",
    title: "Rechnung erstellen und freigeben",
    summary: "Einzeln aus der Schülerakte, gesammelt per Rechnungslauf oder frei – immer zuerst als Entwurf.",
    steps: [
      "Einzelner Fahrschüler: Schülerakte → Leistungen, offene Leistungen anhaken und „Rechnung aus Auswahl“ klicken. Rechnungsdatum = heute, Zahlungsziel 14 Tage.",
      "Geht „Rechnung aus Auswahl“ nicht, fehlt bei einer ausgewählten Leistung der Preis – zuerst den Preis hinterlegen.",
      "Mehrere Fahrschüler: Abrechnung & DATEV → Rechnungen → Rechnungslauf. Vorschläge nach den hinterlegten Regeln prüfen und den Lauf erstellen.",
      "Freie Rechnung ohne Leistung aus der Akte: Rechnungen → Rechnungsjournal → „Neue Rechnung“, Positionen eintragen, „Rechnungsentwurf anlegen“.",
      "Den Entwurf öffnen, das PDF (mit Hinweis „Entwurf“) ansehen und Empfänger, Positionen, Beträge und Steuersatz prüfen.",
      "„Rechnung freigeben“ klicken. Die Rechnung ist jetzt „Offen“ und DATEV-bereit. Ein Zurück zum Entwurf gibt es nicht mehr – Fehler nur per Storno korrigieren.",
      "Versand per E-Mail direkt aus der App (an die Rechnungs-E-Mail) oder über „PDF / Drucken“ in der Akte.",
    ],
    target: "billing",
    targetLabel: "Zu den Rechnungen",
  },
  {
    category: "Finanzen",
    title: "Zahlungen und Teilzahlungen zuordnen",
    summary: "Kontoauszug importieren, Zahlungen der Rechnung zuordnen – der Status wird automatisch berechnet.",
    steps: [
      "Überweisungen: Abrechnung & DATEV → Zahlungen → Zahlungseingänge & Bank → „Kontoauszug importieren“ und eindeutige Treffer automatisch zuordnen lassen.",
      "Nicht erkannte Umsätze mit „Zahlung zuordnen“ von Hand der richtigen Rechnung zuweisen. Einzelne Überweisungen über „Einzelnen Bankumsatz erfassen“.",
      "Bargeld: Abrechnung & DATEV → Buchhaltung → Kassenbuch, Art „Einnahme“, Kunde und Rechnung wählen, „Barzahlung buchen & Quittung“.",
      "Betrag kleiner als die Rechnung: Teilzahlung, Status „Teilbezahlt“, der Rest bleibt offen. Weitere Zahlungen derselben Rechnung zuordnen.",
      "Betrag größer als der offene Rest: Nur der Rest wird verrechnet, der Überschuss bleibt als Kundenguthaben stehen.",
      "Zahlung ohne Rechnungszuordnung = komplett Kundenguthaben. Bitte immer prüfen, ob es eine passende Rechnung gibt.",
      "Ist alles bezahlt, steht die Rechnung auf „Bezahlt“ und die Leistungen in der Akte ebenfalls.",
    ],
    target: "billing",
    targetLabel: "Zu den Zahlungen",
  },
  {
    category: "Finanzen",
    title: "Mahnverfahren durchführen",
    summary: "Drei Stufen, nur der offene Betrag, keine Gebühren – vorher immer den Zahlungsstand abgleichen.",
    steps: [
      "Stufen: Zahlungserinnerung (nach Ablauf des Zahlungsziels) → 1. Mahnung → Letzte Zahlungsaufforderung. Die nächste Stufe ist erst nach Ablauf der Antwortfrist möglich.",
      "Zuerst den aktuellen Kontoauszug importieren und zuordnen – sonst wird evtl. jemand gemahnt, der schon bezahlt hat.",
      "Abrechnung & DATEV → Zahlungen → Mahnwesen, Ansicht „Alle überfälligen“, Vorgang mit „Jetzt bearbeiten“ öffnen.",
      "„Heutigen Zahlungsstand bestätigen“, Antwortfrist (Vorschlag 7 Tage) und Empfänger prüfen, „Schreiben vorbereiten“. Es entsteht nur ein Entwurf.",
      "Versand: „Vorschau / Drucken / PDF“ und danach „Erfolgten Versand dokumentieren“ – oder „E-Mail jetzt senden“ nach dem Bestätigungshaken.",
      "Teilzahlungen einfach zuordnen; das nächste Schreiben fordert automatisch nur den Restbetrag. Mahngebühren und Zinsen: 0,00 €.",
      "Absprache oder bestrittene Rechnung: „Zahlungspause oder strittige Forderung dokumentieren“ mit Grund; mit „Pause / Klärung aufheben“ geht es weiter.",
      "Nach der letzten Zahlungsaufforderung entscheidet die Geschäftsleitung über weitere Schritte (Inkasso, Mahnbescheid).",
    ],
    target: "billing",
    targetLabel: "Zum Mahnwesen",
  },
  {
    category: "Finanzen",
    title: "Belege aus dem Belegbüro an DATEV übergeben",
    summary: "Bestätigte Belege, die nicht bar aus der Kasse bezahlt wurden, als Eingangsbelege nach DATEV Belege online.",
    steps: [
      "Zuerst im Belegbüro jeden Beleg prüfen und bestätigen (Händler, Datum, Betrag, Zahlungsart). Nur bestätigte Belege können übergeben werden.",
      "Ging Geld aus der Bürokasse (bar bezahlt oder bar erstattet), den Beleg im Belegbüro ins Kassenbuch buchen. Er geht dann mit der Kassenübergabe an DATEV und erscheint hier nicht mehr. Bei Kartenzahlung oder Erstattung per Überweisung bleibt er ein Eingangsbeleg.",
      "Abrechnung & DATEV → DATEV → „Eingangsbelege“ öffnen und den Zeitraum (Belegdatum) wählen.",
      "Belege anhaken (höchstens 100 je Paket) und „Belegpaket erstellen“ klicken. Übergeben wird die bereinigte Ansicht ohne Hintergrund.",
      "„Belegpaket herunterladen“ und die ZIP-Datei unverändert über DATEV Belegtransfer in das Verzeichnis für Rechnungseingang senden. Bei „Nur Bilder“: ZIP entpacken und die Bilder in Belege online hochladen.",
      "In DATEV Anzahl und Beträge mit der Kontrollliste aus dem Paket vergleichen.",
      "Zurück in der App: „DATEV-Übernahme bestätigen“, Prüfnotiz eintragen, Haken setzen und speichern. Die Belege sind dann im Belegbüro als übernommen markiert.",
      "Falsches Paket (noch nicht bestätigt): „Paket verwerfen“ – die Belege sind wieder frei. Die Papierfreigabe bleibt ein eigener Schritt im Belegbüro.",
    ],
    target: "billing",
    targetLabel: "Zu Abrechnung & DATEV",
  },
  {
    category: "Finanzen",
    title: "Monatliche DATEV-Übergabe",
    summary: "Immer genau einen Buchungsmonat verpacken, herunterladen, in DATEV prüfen und den Import bestätigen.",
    steps: [
      "Vorher prüfen: Alle Entwürfe des Monats freigegeben und alle Zahlungen zugeordnet?",
      "Abrechnung & DATEV → DATEV: im Reiter „Rechnungsbelege“ die Ausgangsrechnungen, im Reiter „Kassenübergabe“ alle Kassenbewegungen und im Reiter „Eingangsbelege“ die übrigen Belege des Monats verpacken.",
      "Bestätigen, dass Berater, Mandant, Kontenrahmen, Debitorenbereich und Kontenzuordnung geprüft sind, dann „DATEV-Paket vorbereiten“. Die enthaltenen Rechnungen sind jetzt gesperrt.",
      "„Paket herunterladen“ und in DATEV hochladen bzw. auf dem mit der Kanzlei vereinbarten Weg übergeben.",
      "In DATEV Buchungsanzahl und Gesamtbetrag kontrollieren. Dann in der App „Import bestätigen“, Haken setzen, kurze DATEV-Prüfnotiz schreiben und „Bestätigung speichern“.",
      "Ist das Paket falsch und noch nicht bestätigt: „Paket verwerfen“ – die Rechnungen sind wieder frei.",
      "Grundeinstellungen (Berater-/Mandantennummer, Konten, Steuerschlüssel) nur nach Absprache mit der Kanzlei ändern.",
    ],
    target: "billing",
    targetLabel: "Zu Abrechnung & DATEV",
  },
  {
    category: "Finanzen",
    title: "Bareinnahme im Kassenbuch erfassen",
    summary:
      "Kundenzahlungen, Teilzahlungen und Guthaben richtig buchen und quittieren.",
    steps: [
      "Abrechnung & DATEV → Buchhaltung → Kassenbuch öffnen und bei Art der Kassenbewegung „Schüler-Barzahlung“ wählen.",
      "Den Kunden auswählen. Eine offene Rechnung kann optional zugeordnet werden.",
      "Betrag und Zahlungsdatum eintragen. Ist der Betrag kleiner als die Rechnung, wird eine Teilzahlung gebucht; die Rechnung bleibt mit dem Restbetrag offen.",
      "Ist der Betrag höher als der offene Rechnungsbetrag, wird nur der offene Betrag verrechnet. Der Überschuss bleibt als Kundenguthaben stehen.",
      "Ohne Rechnungszuordnung wird die gesamte Zahlung zunächst als Kundenguthaben geführt.",
      "Den automatisch gebildeten Buchungstext kontrollieren und „Barzahlung buchen & Quittung“ wählen.",
      "Die Quittung drucken oder als PDF speichern. Die Bareinnahme erscheint im führenden FTG-Kassenbuch und geht mit der monatlichen Kassenübergabe an DATEV.",
    ],
    target: "billing",
    targetLabel: "Zum Kassenbuch",
  },
  {
    category: "Finanzen",
    title: "Barausgaben und weitere Kassenbewegungen erfassen",
    summary: "Das FTG-Kassenbuch ist führend: jede Bargeldbewegung wird hier gebucht und monatlich an DATEV übergeben.",
    steps: [
      "Einmalig zur Umstellung: Kasse zählen und unter Art „Anfangsbestand (einmalig)“ den gezählten Betrag mit Datum vor allen anderen Buchungen eintragen. In DATEV denselben Betrag als Anfangsbestand der Zielkasse eintragen.",
      "Tank- und Kleinbelege: im Belegbüro prüfen und bestätigen, dann „Ging dafür Geld aus der Bürokasse?“ ausfüllen – direkt bar bezahlt oder einem Fahrlehrer bar erstattet – und ins Kassenbuch buchen.",
      "Andere Barausgaben (z. B. Briefmarken): Abrechnung & DATEV → Buchhaltung → Kassenbuch, Art „Barausgabe mit Beleg“, Belegnummer, Buchungstext und Foto des Belegs.",
      "Bargeld zur Bank gebracht: „Geldtransit: Einzahlung auf die Bank“; Geld von der Bank geholt: „Geldtransit: Abhebung von der Bank“. Einzahlungsbeleg als Beleg verwenden.",
      "Privat entnommen oder eingelegt: „Privatentnahme“ bzw. „Privateinlage“ mit Eigenbeleg (eigene fortlaufende Nummer).",
      "Die App verhindert Buchungen, durch die der Kassenbestand negativ würde. Fehler nie löschen, sondern mit „Storno“ als Gegenbuchung korrigieren.",
      "Einmal im Monat alle Bewegungen über DATEV → Kassenübergabe nach Kassenbuch online übergeben (siehe „Monatliche DATEV-Übergabe“).",
    ],
    target: "billing",
    targetLabel: "Zum Kassenbuch",
  },
  {
    category: "Finanzen",
    title: "Ratenzahlung vor, während oder am Ende vereinbaren",
    summary: "Vorauszahlungen oder offene Rechnungen mit Monatsrate und Fälligkeit am 10. vereinbaren.",
    steps: [
      "Abrechnung & DATEV → Ratenzahlung → Vereinbarungen öffnen und „Neue Vereinbarung“ wählen. Alternativ in der Schülerakte im Bereich Zahlungen.",
      "Fahrschüler und Zeitpunkt wählen: vor Ausbildungsbeginn (meist Vorauszahlung ohne Rechnung), während der Ausbildung oder am Ausbildungsende (offene Rechnungen).",
      "Bei Vorauszahlung ist „Gegenstand / vereinbarte Leistungen“ Pflicht. Die Vereinbarung erstellt keine zusätzliche Rechnung.",
      "Monatsrate, ggf. Anzahlung und ersten Ratenmonat eintragen. Fällig ist immer der 10.; die Schlussrate rechnet die App selbst aus.",
      "Unter „Wer ist zahlungspflichtig?“ Zahler, Name und Anschrift eintragen und „Vereinbarung & Ratenplan erstellen“ klicken.",
      "„Gespeicherte Vereinbarung öffnen / drucken“, unterschreiben lassen und dem Zahler den festen Verwendungszweck (Seite 2) nennen.",
      "Danach unter „Bestätigung & Erinnerungen“ das Datum „Vereinbarung bestätigt am“ eintragen, E-Mail und Mobilnummer prüfen und „E-Mail und SMS ab fünf Tagen Säumigkeit freigeben“ einschalten.",
    ],
    target: "billing",
    targetLabel: "Zu Abrechnung & DATEV",
  },
  {
    category: "Finanzen",
    title: "Ratenzahlungen zum Stichtag kontrollieren",
    summary: "Soll, Zahlungseingänge und Rückstand je Rate prüfen – am besten zwischen dem 11. und 14. jedes Monats.",
    steps: [
      "Zuerst unter Zahlungen → Zahlungseingänge & Bank den Kontoauszug importieren. Mit vollständigem Verwendungszweck wird der Ratenplan erkannt.",
      "Ratenplan mit Rechnungen: Zahlung der passenden Rechnung bzw. Ratenvereinbarung zuordnen.",
      "Vorauszahlung ohne Rechnung: den importierten Bankeingang der Ratenvereinbarung zuordnen – nicht zusätzlich von Hand erfassen. Nur Zahlungen außerhalb des Kontoauszugs (z. B. bar) über „Zahlungseingang dokumentieren“ erfassen.",
      "Abrechnung & DATEV → Ratenzahlung → Zahlungskontrolle: Kontrollstichtag wählen und „Mit Rückstand“ filtern.",
      "Eine Vereinbarung aufklappen: Je Rate stehen Fälligkeit, Soll, eingegangen, offen und Status. Teilzahlungen decken zuerst die älteste Rate.",
      "Erst nach dem Abgleich den Zahlungsstand bestätigen. Ein automatischer DATEV-Zahlungsrücklauf besteht nicht.",
      "Ratenzahler sind im Rechnungslauf ausgeschlossen, solange der Schalter „Ratenzahler“ dort aus ist.",
    ],
    target: "billing",
    targetLabel: "Zur Ratenkontrolle",
  },
  {
    category: "Finanzen",
    title: "Eine Rate bleibt aus oder darf aussetzen",
    summary: "Zahlungseingang prüfen und zwischen Säumnis, verschobener Rate und Planpause unterscheiden.",
    steps: [
      "Zuerst den Kontoauszug importieren und Zahlungen zuordnen. Ohne neue Absprache bleibt die Rate fällig.",
      "Keine Absprache: Zahlungsstand bestätigen; die freigegebene E-Mail-/SMS-Erinnerung geht frühestens 5 Tage nach Fälligkeit (ab dem 15.) raus.",
      "Nur eine Rate später zahlen: Ratenzahlung → Vereinbarungen, Vereinbarung öffnen, bei der unbezahlten Rate „Rate verschieben“, neuen Monat (immer der 10.), Datum der Absprache und Grund eintragen, „Terminänderung speichern“.",
      "Achtung: Im neuen Monat sind dann zwei Raten fällig. Soll die Rate ans Ende, den Monat nach der letzten Rate wählen.",
      "Bereits teilweise bezahlte Raten können nicht verschoben werden – dann unter Ratenzahlung → „Büro muss handeln“ eine Klärung mit Wiedervorlage speichern.",
      "Längere Pause: die ganze Vereinbarung „Pausieren“. Das stoppt alle Erinnerungen, verschiebt aber keine Fälligkeiten. Beim „Aktivieren“ lösen alte Rückstände sofort wieder Erinnerungen aus.",
      "Ohne tatsächlichen Eingang niemals eine Zahlung erfassen. Eine ausgebliebene Rate beendet die Vereinbarung nicht automatisch.",
    ],
    target: "billing", targetLabel: "Zur Ratenkontrolle",
  },
  {
    category: "Finanzen",
    title: "Raten-Erinnerung per E-Mail und SMS",
    summary: "Fällig am 10., Erinnerung frühestens am 15. – nur nach bestätigtem Zahlungsabgleich.",
    steps: [
      "In der Vereinbarung „Bestätigung & Erinnerungen“ öffnen und Bestätigungsdatum, E-Mail und Mobilnummer des Zahlungspflichtigen prüfen.",
      "„E-Mail und SMS ab fünf Tagen Säumigkeit freigeben“ einschalten und speichern.",
      "Unter Ratenzahlung → „Rückstände & Erinnerungen“ den Zahlungsstand prüfen. Ohne für heute bestätigten Zahlungsstand bleibt der Versand gesperrt.",
      "„Zahlungsstand bestätigen & fällige Erinnerungen senden“ prüft sofort und verschickt freigegebene Nachrichten. „Erinnerungsprüfung ohne Versand“ zeigt nur an, was passieren würde.",
      "Im „Versandverlauf“ steht, ob eine Nachricht angenommen, fehlgeschlagen oder unklar ist. „Versendet“ ist noch kein Zustellnachweis; Unklares erst beim Versanddienst prüfen.",
      "Für Prüfungen bei geschlossener App ist ein eingerichteter und verbundener Tageslauf erforderlich.",
      "Bei einer Absprache die einzelne Rate verschieben oder den Plan pausieren (siehe „Eine Rate bleibt aus oder darf aussetzen“).",
    ],
    target: "billing",
    targetLabel: "Zur Ratenkontrolle",
  },
  {
    category: "Finanzen",
    title: "Säumige Rate: Ratenmahnung durch das Büro",
    summary: "7 Tage nach der automatischen Erinnerung wird eine offene Rate zur Büroaufgabe.",
    steps: [
      "Ablauf: fällig am 10. → E-Mail/SMS-Erinnerung ab dem 15. → 7 Tage später Büroaufgabe „Büro muss handeln“ → Ratenmahnung → Frist → Klärung oder rechtliche Prüfung.",
      "Abrechnung & DATEV → Ratenzahlung → „Büro muss handeln“ öffnen und den Vorgang anklicken. Angezeigt werden Rückstand dieser Rate, gesamter Rückstand und Restbetrag.",
      "Mit „Zahlungen und Vereinbarung prüfen“ den Zahlungsstand kontrollieren und den Haken „Zahlungseingänge und Zuordnung geprüft; Rückstand besteht weiter“ setzen.",
      "„Zahlungsfrist für Mahnung“ prüfen (Vorschlag 14 Tage) und „Mahnung vorbereiten“ klicken.",
      "Unter „Mahnung ansehen“ den Text prüfen, „Druckansicht öffnen“ und drucken oder als PDF versenden.",
      "Versanddatum, Versandweg (Brief, E-Mail, persönlich) und einen Nachweis eintragen, dann „Versand dokumentieren“. Bis Fristende steht der Vorgang auf „Zahlungsfrist läuft“.",
      "Geht eine Zahlung ein und wird sie zugeordnet, ist der Vorgang automatisch erledigt.",
    ],
    target: "billing", targetLabel: "Zur Ratenkontrolle",
  },
  {
    category: "Finanzen",
    title: "Ratenmahnung: Frist abgelaufen – was nun?",
    summary: "Klärung mit Wiedervorlage festhalten oder die Übergabe zur rechtlichen Prüfung dokumentieren.",
    steps: [
      "Nach Fristablauf steht der Vorgang unter „Büro muss handeln“ auf „Frist abgelaufen“. Zuerst erneut Zahlungen prüfen und den Haken setzen.",
      "Gespräch oder neue Absprache: unter „Kontakt und weitere Schritte“ Ansprechpartner und Ergebnis eintragen, Wiedervorlagedatum wählen, „Klärung mit Wiedervorlage speichern“.",
      "Am Wiedervorlagetag erscheint der Vorgang wieder als „Wiedervorlage fällig“.",
      "Entscheidet die Geschäftsleitung, die Forderung abzugeben (Inkasso, Mahnbescheid, Anwalt): „Übergabe zur rechtlichen Prüfung dokumentieren“. Diese Entscheidung trifft nur die Geschäftsleitung.",
      "Alle Schritte stehen mit Datum und Name im „Bearbeitungsverlauf“ des Vorgangs.",
      "Rechnungen mit Ratenvereinbarung sind im normalen Mahnwesen gesperrt – säumige Raten laufen nur über diesen Weg.",
    ],
    target: "billing", targetLabel: "Zur Ratenkontrolle",
  },
  {
    category: "Finanzen",
    title: "Ratenzahler: Zahler oder Adresse ändern, Ausbildungsabbruch",
    summary: "Änderungen an der Vereinbarung nachvollziehbar erfassen und neu unterschreiben lassen.",
    steps: [
      "Anderer Zahler (z. B. Eltern → Arbeitgeber) oder neue Anschrift: Vereinbarung aufklappen, „Zahlungspflichtigen bearbeiten“.",
      "Danach sind Bestätigungsdatum, Erinnerungsfreigabe und Erinnerungskontakte zurückgesetzt: neu drucken, unterschreiben lassen, „Vereinbarung bestätigt am“ und unter „Bestätigung & Erinnerungen“ die Kontakte neu eintragen und freigeben.",
      "Beträge, Raten, Zahlungen und Rechnungen bleiben dabei unverändert.",
      "Dem Zahler den festen Verwendungszweck (Ratenzahlung + Name + vierstellige Zahl, Seite 2 des Ausdrucks) nennen – nur so erkennt der Kontoauszug-Import die Zahlung.",
      "Ausbildungsabbruch: Die Vereinbarung endet nicht von selbst. Offene Leistungen abrechnen, Rückstand prüfen und der Geschäftsleitung zur Entscheidung vorlegen.",
    ],
    target: "billing", targetLabel: "Zur Ratenverwaltung",
  },
  {
    category: "Anmeldung",
    title: "Online-Anmeldung übernehmen",
    summary: "Neue Online-Anmeldungen prüfen, Startkosten bestätigen und als Fahrschüler übernehmen.",
    steps: [
      "Im Menü „Anmeldungen“ öffnen (oder im Dashboard auf die Kachel „Neue Anmeldungen“ klicken).",
      "Die Anmeldung öffnen, Angaben prüfen und fehlende Daten ergänzen. Auf den Hinweis „Mögliche Dublette“ achten.",
      "Die Startkosten prüfen, bei Bedarf Positionen ergänzen oder entfernen.",
      "„Kosten bestätigen und übernehmen“ bzw. „Geprüft und übernehmen“ klicken. Der Fahrschüler wird angelegt und die Startkosten werden gebucht.",
      "Anschließend die Anmeldeunterlagen drucken (siehe „Anmeldeunterlagen drucken“).",
    ],
    target: "registrations",
    targetLabel: "Zu den Anmeldungen",
  },
  {
    category: "Fahrschülerakte",
    title: "Leistung ändern, löschen oder stornieren",
    summary: "Offene Leistungen korrigieren und bereits berechnete Leistungen nachvollziehbar berichtigen.",
    steps: [
      "Die Fahrschülerakte öffnen und zum Reiter Leistungen wechseln.",
      "Bei einer offenen, noch nicht berechneten Leistung auf Bearbeiten klicken. Bezeichnung, Datum, Menge, Bruttopreis oder Umsatzsteuersatz anpassen und die Änderungen speichern.",
      "Eine offene Leistung kann über Löschen vollständig entfernt werden. Stammt sie aus einem fest verbundenen Termin, muss stattdessen der zugehörige Termin bearbeitet oder storniert werden.",
      "Bei einer bereits berechneten Leistung Rechnung stornieren wählen und einen nachvollziehbaren Stornogrund eingeben.",
      "Achtung: Dabei wird immer die gesamte zugehörige Rechnung storniert. Einzelne Positionen dürfen nicht nachträglich aus einer bestehenden Rechnung verschwinden.",
      "Nach der Stornierung sind die enthaltenen Leistungen wieder offen. Die betroffene Leistung kann nun geändert oder gelöscht werden; anschließend bei Bedarf eine neue Rechnung erstellen.",
      "Wurde die Rechnung bereits an DATEV übertragen, legt die App zusätzlich eine Stornorechnung an. Originalrechnung und Stornogrund bleiben in der Historie erhalten.",
    ],
  },
  {
    category: "Anmeldung",
    title: "Anmeldeunterlagen drucken",
    summary: "Nach der Übernahme alle Unterlagen nacheinander oder mit einem Druckbefehl ausgeben.",
    steps: [
      "Nach der Übernahme zeigt die Schülerakte oben den Kasten „Aufnahme · Unterlagen“ mit allen nötigen Dokumenten.",
      "Am schnellsten: „Alle … Unterlagen mit einem Druckbefehl drucken“. Die App fügt alle Dokumente zu einer Druckmappe zusammen.",
      "Einzeln: „Druckablauf starten“. Jedes Dokument öffnet sich in der App; nach dem Drucken mit „Weiter“ zum nächsten, mit „Zurück“ zum vorherigen.",
      "Fehlen Pflichtangaben in einem Formular, wird die Stelle markiert und der Druck gestoppt. Angaben ergänzen und erneut drucken.",
      "Gedruckte Dokumente werden als „Gedruckt / bestätigt“ abgehakt. Mit „Später fortsetzen“ kann man unterbrechen; beim nächsten Öffnen geht es beim nächsten offenen Dokument weiter.",
      "Zum Schluss „Aufnahme abschließen“ klicken.",
    ],
    target: "students",
    targetLabel: "Zu den Fahrschülern",
  },
  {
    category: "Schüler",
    title: "Termin fehlt in der Schüler-App",
    summary: "Die häufigsten Ursachen prüfen, wenn eine Fahrstunde nicht sichtbar ist.",
    steps: [
      "In der Schülerakte prüfen, ob der Schülerzugang freigeschaltet ist. Steht dort „Schülerzugang ist noch nicht freigeschaltet“, sieht der Schüler keine Termine.",
      "Im Kalender kontrollieren, ob beim Termin der richtige Fahrschüler gewählt wurde.",
      "Datum, Uhrzeit und Terminstatus prüfen.",
      "Sicherstellen, dass es sich um einen Schülertermin und nicht um eine interne Tätigkeit handelt.",
      "Termin erneut speichern und die Schüler-App neu laden.",
    ],
    target: "schedule",
    targetLabel: "Zum Kalender",
  },
  {
    category: "Preise",
    title: "Neue Preise ab einem Stichtag",
    summary: "Neue Preisstände gelten nur für spätere Anmeldungen; frühere Stände bleiben erhalten.",
    steps: [
      "Einstellungen → Gemeinsame Stammdaten → „Preislisten öffnen“.",
      "Klasse bzw. Bereich wählen und die Leistung suchen.",
      "Neuen Preis und die Gültigkeit (ab wann) eintragen und „Neuen Preisstand speichern“ klicken.",
      "Frühere Preisstände bleiben sichtbar. Bestehende Fahrschüler behalten ihre Preise; für sie gilt „Preise bei Bestandskunden ändern“.",
    ],
    target: "settings",
    targetLabel: "Zu den Einstellungen",
  },
  {
    category: "Preise",
    title: "Preise bei Bestandskunden ändern",
    summary:
      "Angebot, Unterschrift und Stichtag für die weitere Ausbildung dokumentieren.",
    steps: [
      "In der Schülerakte das tatsächliche Datum des unterschriebenen Ausbildungsvertrags eintragen. Der Ausbildungsbeginn allein genügt dafür nicht.",
      "Unter Fahrschüler den Filter „Vertrag seit über 12 Monaten unterschrieben“ einschalten, Betroffene auswählen und die Angebote gesammelt ausdrucken. Ein einzelnes Angebot ist auch über die Schülerakte verfügbar.",
      "Neue Preisliste und Stichtag im Angebot wählen. Der Stichtag darf nicht vor Ende der individuellen zwölfmonatigen Preisgarantie liegen. Das Angebot mit den konkreten Preisen aushändigen und von Fahrschüler und gegebenenfalls gesetzlicher Vertretung unterschreiben lassen.",
      "Die unterschriebene Ausfertigung in der Akte ablegen. In der Schülerakte über „Preisänderung vereinbaren“ die neue Preisliste, den Stichtag und das Unterschriftsdatum eintragen und das Vorliegen der Unterschrift bestätigen.",
      "Erst dann wird die neue Preisliste für Leistungen ab dem Stichtag verwendet. Bereits erbrachte und berechnete Leistungen behalten ihren Preis. Ohne Zustimmung gelten die bisherigen Preise weiter.",
      "In der Fahrlehrer-App erscheint der Vertragsstatus. Ohne erfasstes Vertrags-Unterschriftsdatum darf keine Fahrstunde begonnen oder abgeschlossen werden.",
    ],
    target: "students",
    targetLabel: "Zu den Fahrschülern",
  },
  {
    category: "Kostenträger",
    title: "Agentur für Arbeit / AZAV auswählen",
    summary: "Für Maßnahmen die passende Personen- oder Güterverkehrsmaßnahme zuordnen.",
    steps: [
      "Fahrschüler anlegen oder in der Akte die Stammdaten bearbeiten und als Kostenträger „Agentur für Arbeit“ wählen.",
      "Im Bereich „Abrechnung Agentur für Arbeit“ den Verkehrsbereich (Personen- oder Güterverkehr) wählen.",
      "Unter „AZAV-Maßnahme auswählen“ die passende Maßnahme mit Kostenstelle übernehmen. Stunden, Kostensatz und Gesamtkosten werden angezeigt.",
      "Bildungsgutschein/Kostenzusage, „Kostenübernahme gültig bis“ und ggf. das Kostenlimit eintragen und speichern.",
    ],
    target: "students",
    targetLabel: "Zu den Fahrschülern",
  },
  {
    category: "Finanzen",
    title: "TÜV-Kosten für einen Fahrschüler buchen",
    summary: "TÜV-Gebühren nur buchen, wenn die Fahrschule sie tatsächlich übernommen oder verauslagt hat.",
    steps: [
      "Die Schülerakte öffnen und im Bereich Leistungen „TÜV-Gebühr buchen“ klicken.",
      "Fahrerlaubnisklasse und Leistungsdatum wählen, dann die TÜV-Position (Klasse oder Zusatzgebühr) auswählen.",
      "Optional die TÜV-Rechnungsnummer eintragen und die steuerliche Behandlung prüfen (meist 0 % als durchlaufender Posten).",
      "Speichern. Die Gebühr steht als offene Leistung in der Akte; anschließend die Rechnung wie gewohnt erstellen.",
    ],
    target: "students",
    targetLabel: "Zu den Fahrschülern",
  },
  {
    category: "Dokumente",
    title: "Dokumente dauerhaft sortieren",
    summary: "Die Druckreihenfolge der Dokumente per Ziehen festlegen – sie gilt für alle Akten.",
    steps: [
      "Eine Schülerakte öffnen und zum Bereich Dokumente wechseln.",
      "Ein Dokument am Griff anfassen und an die gewünschte Stelle ziehen.",
      "Die Reihenfolge wird sofort gespeichert („Reihenfolge gespeichert“). Bei „Speichern nicht möglich“ einfach erneut verschieben.",
      "Die Reihenfolge gilt beim nächsten Öffnen in allen Akten.",
    ],
    target: "students",
    targetLabel: "Zu den Fahrschülern",
  },
  {
    category: "Technik",
    title: "Verwaltung am Handy öffnen",
    summary:
      "Schnelle Prüfung bei Darstellungs- oder Ladeproblemen auf dem Smartphone.",
    steps: [
      "Die aktuelle Webadresse im Browser öffnen und die Seite neu laden.",
      "Bei einer alten Ansicht Browserdaten für die Seite löschen.",
      "Das Gerät im Hochformat verwenden und JavaScript zulassen.",
      "Besteht das Problem weiter, Gerät, Browser und Uhrzeit für die Fehlersuche notieren.",
    ],
  },
];

function HelpView({ setView }: { setView: (view: View) => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Alle");
  const categories = [
    "Alle",
    ...Array.from(new Set(helpArticles.map((article) => article.category))),
  ];
  const needle = search.trim().toLocaleLowerCase("de-DE");
  const visible = helpArticles.filter(
    (article) =>
      (category === "Alle" || article.category === category) &&
      (!needle ||
        [article.title, article.summary, ...article.steps]
          .join(" ")
          .toLocaleLowerCase("de-DE")
          .includes(needle)),
  );
  return (
    <div className="core-content help-portal">
      <section className="core-card help-hero">
        <div>
          <span className="help-kicker">
            <CircleHelp size={17} /> Interne Soforthilfe
          </span>
          <h2>Wie können wir helfen?</h2>
          <p>
            Arbeitsabläufe, Lösungen und die nächsten Klicks – verständlich für
            den Büroalltag erklärt.
          </p>
        </div>
        <label className="help-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="z. B. Ratenzahlung, Preisliste oder Termin …"
          />
        </label>
      </section>
      <section className="core-card help-toolbar">
        <div className="help-categories" aria-label="Hilfethemen">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              className={category === item ? "is-active" : ""}
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item}
              <span className="help-category-count">
                {item === "Alle"
                  ? helpArticles.length
                  : helpArticles.filter((article) => article.category === item).length}
              </span>
            </button>
          ))}
        </div>
        <div className="help-results-head">
          <div>
            <BookOpenCheck size={18} />
            <strong>{visible.length} {visible.length === 1 ? "Lösung" : "Lösungen"}</strong>
          </div>
          <span>Zum Aufklappen auf eine Lösung klicken – Schritt für Schritt erklärt</span>
        </div>
      </section>
      <div className="help-grid">
        {visible.map((article) => (
          <details className="core-card help-article" key={article.title}>
            <summary>
              <div>
                <span>{article.category}</span>
                <strong>{article.title}</strong>
                <p>{article.summary}</p>
              </div>
              <ChevronRight size={20} />
            </summary>
            <div className="help-article-body">
              <ol>
                {article.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {article.target && (
                <button
                  className="secondary-button"
                  onClick={() => setView(article.target!)}
                >
                  <ArrowRight size={16} /> {article.targetLabel}
                </button>
              )}
            </div>
          </details>
        ))}
      </div>
      {!visible.length && (
        <div className="core-card help-empty">
          <Search size={28} />
          <strong>Keine passende Lösung gefunden</strong>
          <span>
            Versuchen Sie einen kürzeren Suchbegriff oder wählen Sie „Alle“.
          </span>
        </div>
      )}
    </div>
  );
}

function NavButton({
  active,
  icon,
  label,
  shortLabel,
  badge,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  /** Kurzer Name für die Navigationsleiste am Handy. */
  shortLabel?: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      className={`core-nav-button ${active ? "core-nav-active" : ""}`}
      aria-label={label}
      aria-current={active?"page":undefined}
      title={label}
      onClick={onClick}
    >
      {icon}
      <span className="nav-label-full">{label}</span>
      <span className="nav-label-short" aria-hidden="true">{shortLabel || label}</span>
      {Boolean(badge) && <b>{badge}</b>}
    </button>
  );
}

function DeleteConfirm({
  title,
  description,
  label,
  compact,
  onDelete,
}: {
  title: string;
  description: string;
  label: string;
  compact?: boolean;
  onDelete: () => Promise<void>;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          className={compact ? "calendar-delete-button" : "delete-button"}
          aria-label={label}
          onClick={(event) => event.stopPropagation()}
        >
          {compact ? (
            <Trash2 size={14} />
          ) : (
            <>
              <Trash2 size={16} /> {label}
            </>
          )}
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent
        size="sm"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => void onDelete()}
          >
            Endgültig löschen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function OwnerFollowUps({ items }: { items: OwnerFollowUp[] }) {
  const [filter, setFilter] = useState("finance"); const [expanded, setExpanded] = useState(false);
  const categories = [{ id: "finance", label: "Rechnungen & Raten", types: ["invoice", "rate"] }, { id: "all", label: "Alle", types: [] }, { id: "students", label: "Schüler", types: ["inactive", "training"] }, { id: "vehicles", label: "Fahrzeuge", types: ["vehicle"] }];
  const category = categories.find(item => item.id === filter) || categories[0]; const selected = category.types.length ? items.filter(item => category.types.includes(item.type)) : items;
  const visible = expanded ? selected : selected.slice(0, 8);
  return <div className="owner-followups"><header><div><Bell size={18}/><strong>Automatische Wiedervorlagen</strong></div><span>{items.length} offen</span></header><div className="followup-filters">{categories.map(item => <button type="button" key={item.id} className={filter === item.id ? "is-active" : ""} onClick={() => { setFilter(item.id); setExpanded(false); }}>{item.label} <b>{item.types.length ? items.filter(row => item.types.includes(row.type)).length : items.length}</b></button>)}</div>{visible.map(item => <a key={item.id} href={item.href} className={`followup-${item.severity}`}><i/><span><strong>{item.title}</strong><small>{item.detail}</small></span><ChevronRight size={16}/></a>)}{!selected.length && <p>Für diese Auswahl sind keine Wiedervorlagen offen.</p>}{selected.length > 8 && <button type="button" className="secondary-button followup-more" onClick={() => setExpanded(!expanded)}>{expanded ? "Weniger anzeigen" : `Alle ${selected.length} anzeigen`}</button>}</div>;
}

function Dashboard({
  onNewStudent,
  openAppointment,
  counts,
  registrations,
  students,
  appointments,
  vehicles,
  setView,
  openRegistration,
}: {
  onNewStudent:()=>void;
  openAppointment:(item:Appointment)=>void;
  counts: {
    students: number;
    newRegistrations: number;
    openRegistrations: number;
    draftInvoices: number;
    unmatchedPayments: number;
    overdueRates: number;
    reminderDrafts: number;
    owner: OwnerDashboard;
  };
  registrations: Registration[];
  students: Student[];
  appointments: Appointment[];
  vehicles: Vehicle[];
  setView: (view: View) => void;
  openRegistration: (item: Registration) => void;
}) {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const upcoming = appointments
    .filter(
      (item) => item.appointmentDate >= today && item.status !== "abgesagt",
    )
    .sort((a, b) => `${a.appointmentDate}${a.startTime}`.localeCompare(`${b.appointmentDate}${b.startTime}`))
    .slice(0, 5);
  const vehicleWarnings = vehicles
    .flatMap((vehicle) => {
      const technical = [
        ["HU", vehicle.nextHu],
        ["SP", vehicle.nextSp],
        ["Wartung", vehicle.nextMaintenance],
      ]
        .filter((entry) => dueState(entry[1]) !== "ok" && entry[1])
        .map((entry) => ({
          vehicle,
          label: entry[0],
          date: entry[1],
          state: dueState(entry[1]),
        }));
      const replacement = replacementState(vehicle.plannedFleetEnd);
      return replacement === "ok"
        ? technical
        : [
            ...technical,
            {
              vehicle,
              label: "Neubestellung vorbereiten",
              date: vehicle.plannedFleetEnd,
              state: replacement,
            },
          ];
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 8);
  return (
    <div className="core-content dashboard-workspace">
      <BackupWarning />
      <div className="dashboard-command"><div><h2>Heute im Blick</h2><p>{new Date().toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long",timeZone:"Europe/Berlin"})}</p></div><div className="dashboard-actions">
        <button className="primary-button" onClick={onNewStudent}>
          <UserPlus size={17} /> Fahrschüler erfassen
        </button>
        <a className="secondary-button" href="/anmeldung">
          <Globe2 size={17} /> Online-Anmeldung testen
        </a>
      </div>
      </div><div className="dashboard-focus" aria-label="Heute wichtig"><button type="button" onClick={() => setView("schedule")}><CalendarDays size={20}/><span><small>Nächster Termin</small><strong>{upcoming[0] ? `${new Date(`${upcoming[0].appointmentDate}T12:00:00`).toLocaleDateString("de-DE")} · ${upcoming[0].startTime || "Uhrzeit offen"}` : "Kein Termin geplant"}</strong></span></button><button type="button" onClick={() => setView("registrations")}><Bell size={20}/><span><small>Neue Anmeldungen</small><strong>{counts.newRegistrations}</strong></span></button><button type="button" onClick={() => setView("billing")}><CreditCard size={20}/><span><small>Finanzen prüfen</small><strong>{counts.unmatchedPayments + counts.overdueRates + counts.reminderDrafts} Vorgänge</strong><small>{counts.overdueRates} Raten überfällig · {counts.unmatchedPayments} unzugeordnet · {counts.reminderDrafts} Erinnerungen</small></span></button></div>
      <div className="core-stats three">
        <Stat
          icon={<UsersRound />}
          value={counts.students}
          label="Aktive Fahrschüler"
          tone="slate"
          onClick={() => setView("students")}
        />
        <Stat
          icon={<FileCheck2 />}
          value={counts.openRegistrations}
          label="Noch zu prüfen"
          tone="amber"
          onClick={() => setView("registrations")}
        />
        <Stat
          icon={<CreditCard />}
          value={counts.draftInvoices}
          label="Rechnungsentwürfe"
          tone="green"
          onClick={() => setView("billing")}
        />
      </div>
      {counts.owner && <section className="core-card owner-weekly-dashboard">
        <CardHead title="Inhaber-Wochenübersicht" subtitle={`Seit ${counts.owner.weekStart ? new Date(`${counts.owner.weekStart}T12:00:00Z`).toLocaleDateString("de-DE") : "Montag"}`} />
        <div className="owner-weekly-metrics">{([
          ["Neue Schüler", String(counts.owner.newStudents), "students", "", "Zur Fahrschülerliste"],
          ["Erledigte Termine", String(counts.owner.completedAppointments), "schedule", "", "Zum Terminkalender"],
          ["Prüfungen bestanden", `${counts.owner.passedExams} / ${counts.owner.exams}`, "examPlanning", "", "Zur Prüfungsplanung"],
          ["Rechnungen", (counts.owner.invoicedCents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"}), "billing", "invoices", "Zum Rechnungsjournal"],
          ["Zahlungseingänge", (counts.owner.receivedCents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"}), "billing", "payments", "Zu Zahlungseingänge & Bank"],
          ["Neue Leistungen, noch nicht abgerechnet", (counts.owner.unbilledCents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"}), "billing", "run", "Zum Rechnungslauf"],
        ] as [string, string, View, string, string][]).map(([label, value, target, financeTab, hint]) => {
          const open = () => { if (financeTab) { try { window.sessionStorage.setItem("ftgFinanceTab", financeTab); } catch {} } setView(target); };
          return <div key={label} role="button" tabIndex={0} className="owner-metric-link" title={hint} aria-label={`${label}: ${value} – ${hint}`} onClick={open} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } }}><span>{label}</span><strong>{value}</strong></div>;
        })}</div>
        <OwnerFollowUps items={counts.owner.attention} />
      </section>}
      <section className="core-card">
          <CardHead
            title="Zuletzt bearbeitet"
            subtitle=""
            action="Alle anzeigen"
            onClick={() => setView("students")}
          />
          <div className="compact-list">
            {students.slice(0, 5).map((student) => (
              <a
                className="compact-static"
                href={`/fahrschueler/${student.id}`}
                key={student.id}
              >
                <div className="avatar-box">
                  {student.firstName[0]}
                  {student.lastName[0]}
                </div>
                <div>
                  <strong>
                    {student.firstName} {student.lastName}
                  </strong>
                  <span>
                    {student.studentNo} · Klassen{" "}
                    {studentLicenseClasses(student).join(", ")}
                  </span>
                </div>
                <Status value={student.status} />
              </a>
            ))}
            {!students.length && (
              <Empty
                icon={<UsersRound />}
                text="Noch keine Fahrschüler erfasst"
              />
            )}
          </div>
      </section>
      <section className="core-card">
        <CardHead
          title="Nächste Termine"
          subtitle=""
          action="Kalender öffnen"
          onClick={() => setView("schedule")}
        />
        <div className="dashboard-appointments">
          {upcoming.map((item) => {
            const student = students.find(
              (entry) => entry.id === item.studentId,
            );
            return (
              <div key={item.id} role="button" tabIndex={0} aria-label={`${appointmentTitle(item)} am ${item.appointmentDate} öffnen`} onClick={()=>openAppointment(item)} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();openAppointment(item);}}}>
                <div className={`appointment-type appointment-${item.type}`}>
                  <CalendarDays size={17} />
                </div>
                <div>
                  <strong>{appointmentTitle(item)}</strong>
                  <span>
                    {student
                      ? `${student.firstName} ${student.lastName} · `
                      : ""}
                    {item.instructor || item.branch}
                  </span>
                </div>
                <p>
                  <strong>
                    {new Date(item.appointmentDate).toLocaleDateString(
                      "de-DE",
                      { weekday: "short", day: "2-digit", month: "2-digit" },
                    )}
                  </strong>
                  <span>
                    {item.startTime && item.endTime
                      ? `${item.startTime}–${item.endTime}`
                      : "Ohne Zeitvorgabe"}
                  </span>
                </p>
              </div>
            );
          })}
          {!upcoming.length && (
            <Empty
              icon={<CalendarDays />}
              text="Noch keine zukünftigen Termine geplant"
            />
          )}
        </div>
      </section>
      {vehicleWarnings.length > 0 && (
        <section className="core-card">
          <CardHead
            title="Fuhrpark-Warnungen"
            subtitle=""
            action="Fuhrpark öffnen"
            onClick={() => setView("fleet")}
          />
          <div className="vehicle-warning-list">
            {vehicleWarnings.map((item) => (
              <div key={`${item.vehicle.id}-${item.label}`}>
                <div className={`warning-icon warning-${item.state}`}>
                  <Wrench size={16} />
                </div>
                <div>
                  <strong>
                    {item.vehicle.plate} · {item.label}
                  </strong>
                  <span>
                    {item.vehicle.brand} {item.vehicle.model} ·{" "}
                    {item.vehicle.branch}
                  </span>
                </div>
                <Status
                  value={
                    item.state === "expired" ? "überfällig" : "bald_fällig"
                  }
                />
                <time>{formatDate(item.date)}</time>
              </div>
            ))}
          </div>
        </section>
      )}

    </div>
  );
}

function StudentsView({
  students,
  staff,
  query,
  setQuery,
  onNew,
  onOpen,
  onAppointment,
  onArchive,
}: {
  students: Student[];
  staff: StaffMember[];
  query: string;
  setQuery: (v: string) => void;
  onNew: () => void;
  onOpen: (s: Student) => void;
  onAppointment: (s: Student) => void;
  onArchive: (s: Student) => Promise<void>;
}) {
  const [filters,setFilters]=useState<Record<string,string>>({status:'aktiv'});
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [pageSize,setPageSize]=useState(100),[page,setPage]=useState(0);
  const [priceOfferMode,setPriceOfferMode]=useState(false),[selectedPriceOffers,setSelectedPriceOffers]=useState<string[]>([]);
  const [emailStudent,setEmailStudent]=useState<Student|null>(null);
  const [archiveCandidate,setArchiveCandidate]=useState<Student|null>(null); const [archiveError,setArchiveError]=useState(""); const [archiving,setArchiving]=useState(false);
  function filterValue(student:Student,key:string):string[]{
    const d=student.data||{};
    if(key==='branch')return [student.branch];
    if(key==='class')return studentLicenseClasses(student);
    if(key==='instructor')return student.assignedInstructorIds?.length?student.assignedInstructorIds:['Nicht zugeordnet'];
    if(key==='status')return [student.status];
    if(key==='source'){
      const source=student.source||'Nicht hinterlegt';
      return [/website|online/i.test(source)?'Online':source];
    }
    if(key==='group'){const g=d.group||d.groupName||d.trainingGroup;return Array.isArray(g)?g.map(String):[String(g||'Nicht hinterlegt')];}
    if(key==='application')return [String(d.trainingType||'Nicht hinterlegt')];
    const text=[...studentLicenseClasses(student),d.transmission,d.trainingType,d.keyNumber].join(' ').toUpperCase();
    const keys=['78','96','196','197'].filter(k=>new RegExp('(?:B|\\b)'+k+'\\b').test(text)).map(k=>'B'+k);
    return keys.length?keys:['Keine'];
  }
  const filterFields=[['branch','Standort'],['class','Fahrerlaubnisklasse'],['group','Gruppe'],['instructor','Fahrlehrer'],['status','Ausbildungsstatus'],['source','Anmeldeart'],['application','Antragstyp'],['key','Schlüsselzahl']];
  const fixedFilterOptions:Record<string,string[]>={source:['Online'],application:['umschreibung'],key:['B78','B96','B197']};
  useEffect(()=>setPage(0),[filters,query,pageSize]);
  const eligible=students.filter(s=>s.status!=="archiviert" && isPriceChangeEligible(s.data || {}, new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Berlin"})));
  const matched=students.filter(s=>(!priceOfferMode || eligible.some(e=>e.id===s.id)) && Object.entries(filters).every(([k,val])=>!val||filterValue(s,k).includes(val)));
  const [sortKey, setSortKey] = useState<
    "name" | "training" | "branch" | "status"
  >("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const staffNames = new Map(
    staff.map((person) => [
      person.id,
      `${person.firstName} ${person.lastName}`,
    ]),
  );
  function changeSort(key: typeof sortKey) {
    if (key === sortKey)
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setSortDirection("asc");
    }
  }
  const sortedStudents = [...matched].sort((left, right) => {
    if (sortKey === "name") {
      const lastNameResult = left.lastName.localeCompare(right.lastName, "de", {
        numeric: true,
        sensitivity: "base",
      });
      const firstNameResult = left.firstName.localeCompare(right.firstName, "de", {
        numeric: true,
        sensitivity: "base",
      });
      const result = lastNameResult || firstNameResult;
      return sortDirection === "asc" ? result : -result;
    }
    const leftValue =
      sortKey === "training"
          ? studentLicenseClasses(left).join(" ")
          : sortKey === "branch"
            ? left.branch
            : left.status;
    const rightValue =
      sortKey === "training"
          ? studentLicenseClasses(right).join(" ")
          : sortKey === "branch"
            ? right.branch
            : right.status;
    const result = leftValue.localeCompare(rightValue, "de", {
      numeric: true,
      sensitivity: "base",
    });
    return sortDirection === "asc" ? result : -result;
  });
  return (
    <div className="core-content student-directory-view">
      <section className="core-card student-directory-controls">
      <div className="view-toolbar">
        <label className="core-search">
          <Search size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Fahrschüler durchsuchen"
            placeholder="Name, Nummer, Klasse oder Standort suchen"
          />
        </label>
        <button className="primary-button" onClick={onNew}>
          <Plus size={17} /> Neuer Fahrschüler
        </button>
        <label className="student-sort-mobile">
          <span>Sortierung</span>
          <SearchableSelect
            className="form-control"
            value={`${sortKey}-${sortDirection}`}
            onChange={(event) => {
              const [key, direction] = event.target.value.split("-") as [
                typeof sortKey,
                typeof sortDirection,
              ];
              setSortKey(key);
              setSortDirection(direction);
            }}
          >
            <option value="name-asc">Nachname, Vorname A–Z</option>
            <option value="name-desc">Nachname, Vorname Z–A</option>
            <option value="training-asc">Ausbildung aufsteigend</option>
            <option value="training-desc">Ausbildung absteigend</option>
            <option value="branch-asc">Standort A–Z</option>
            <option value="branch-desc">Standort Z–A</option>
            <option value="status-asc">Status aufsteigend</option>
            <option value="status-desc">Status absteigend</option>
          </SearchableSelect>
        </label>
      </div>
      <section className={`core-card price-offer-bulk ${priceOfferMode ? "is-active" : ""}`}><label className="check-label price-offer-filter"><input type="checkbox" checked={priceOfferMode} onChange={e=>{setPriceOfferMode(e.target.checked);setSelectedPriceOffers([]);setPage(0)}}/><span>Vertrag seit über 12 Monaten unterschrieben</span><strong className="price-offer-count">{eligible.length}</strong></label>{priceOfferMode&&<div className="price-offer-actions"><button className="secondary-button" onClick={()=>setSelectedPriceOffers(matched.map(s=>s.id))}>Alle gefilterten auswählen</button> <button className="secondary-button" onClick={()=>setSelectedPriceOffers([])}>Auswahl löschen</button> <button className="primary-button" disabled={!selectedPriceOffers.length} onClick={()=>{localStorage.setItem("ftg-price-offer-ids",JSON.stringify(selectedPriceOffers));window.open("/preisvereinbarung?bulk=1","_blank","noopener,noreferrer")}}>Angebote für {selectedPriceOffers.length} Schüler drucken</button></div>}</section>
      <section className={`core-card student-filter-panel ${filtersOpen ? "is-open" : ""}`}><div className="student-filter-bar"><strong>{matched.length.toLocaleString("de-DE")} <span>Fahrschüler</span></strong><button className="secondary-button student-filter-toggle" onClick={()=>setFiltersOpen(value=>!value)} aria-expanded={filtersOpen}><Settings size={16}/>{filtersOpen ? "Filter ausblenden" : `Filter anzeigen (${Object.values(filters).filter(Boolean).length})`}</button>{Object.values(filters).some(Boolean)&&<button className="student-filter-reset" onClick={()=>setFilters({})}>Zurücksetzen</button>}<label>Pro Seite <SearchableSelect value={pageSize} onChange={e=>setPageSize(Number(e.target.value))}>{[25,50,100,200].map(n=><option key={n} value={n}>{n}</option>)}</SearchableSelect></label></div>{filtersOpen&&<div className="student-filter-grid">{filterFields.map(([key,label])=><label className="field-label" key={key}>{label}<SearchableSelect className="form-control" value={filters[key]||''} onChange={e=>setFilters({...filters,[key]:e.target.value})}><option value="">Alle</option>{[...new Set([...(fixedFilterOptions[key]||[]),...students.flatMap(s=>filterValue(s,key))])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'de')).map(val=><option key={val} value={val}>{key==='instructor'?staffNames.get(val)||val:displayLabel(val)}</option>)}</SearchableSelect></label>)}</div>}</section>
      </section>
      <section className="core-card student-directory-card">
        <div className="table-head">
          {[
            { key: "name", label: "Nachname, Vorname" },
            { key: "training", label: "Ausbildung" },
            { key: "branch", label: "Standort" },
            { key: "status", label: "Status" },
          ].map((entry) => (
            <button
              key={entry.key}
              className={`table-sort ${sortKey === entry.key ? "is-active" : ""}`}
              onClick={() => changeSort(entry.key as typeof sortKey)}
              aria-label={`${entry.label} ${sortKey === entry.key && sortDirection === "asc" ? "absteigend" : "aufsteigend"} sortieren`}
            >
              <span>{entry.label}</span>
              <ArrowUpDown
                size={14}
                className={
                  sortKey === entry.key && sortDirection === "desc"
                    ? "is-desc"
                    : ""
                }
              />
            </button>
          ))}
          <span>Aktionen</span>
        </div>
        <div className="data-list">
          {sortedStudents.slice(page*pageSize,(page+1)*pageSize).map((student) => (
            <div className="data-row student-quick-row" key={student.id}>{priceOfferMode&&<label className="price-offer-select"><input type="checkbox" aria-label={`Preisangebot für ${student.firstName} ${student.lastName} auswählen`} checked={selectedPriceOffers.includes(student.id)} onChange={e=>setSelectedPriceOffers(ids=>e.target.checked?[...ids,student.id]:ids.filter(id=>id!==student.id))}/></label>}
            <button type="button" className="student-row-main" onClick={() => onOpen(student)} aria-label={`Akte von ${student.firstName} ${student.lastName} öffnen`}>
              <div className="person-cell">
                <div className="avatar-box">
                  {student.firstName[0]}
                  {student.lastName[0]}
                </div>
                <div>
                  <strong>
                    {student.lastName}, {student.firstName}
                  </strong>
                  <span>
                    {student.studentNo} ·{" "}
                    {student.phone || "Keine Telefonnummer"}
                  </span>
                </div>
              </div>
              <div>
                <strong>
                  Klassen {studentLicenseClasses(student).join(", ")}
                </strong>
                <span>
                  {student.assignedInstructorIds?.length
                    ? student.assignedInstructorIds
                        .map((id) => staffNames.get(id))
                        .filter(Boolean)
                        .join(", ")
                    : "Noch keinem Fahrlehrer zugeordnet"}
                </span>
              </div>
              <div className="student-directory-branch">
                <strong>{student.branch||"Kein Standort"}</strong>
              </div>
              <Status value={student.status} />
            </button>
            <div className="student-quick-actions" aria-label={`Schnellaktionen für ${student.firstName} ${student.lastName}`}>
              {student.phone ? <a href={`tel:${student.phone}`} title="Anrufen" aria-label={`${student.firstName} ${student.lastName} anrufen`}><Phone size={17}/></a> : <span title="Keine Telefonnummer hinterlegt"><Phone size={17}/></span>}
              <button type="button" title="Termin anlegen" aria-label={`Termin für ${student.firstName} ${student.lastName} anlegen`} onClick={() => onAppointment(student)}><CalendarDays size={17}/></button>
              <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="student-more-trigger" title="Weitere Aktionen" aria-label={`Weitere Aktionen für ${student.firstName} ${student.lastName}`}><MoreHorizontal size={20}/></button></DropdownMenuTrigger><DropdownMenuContent align="end" className="student-action-menu"><DropdownMenuLabel>{student.firstName} {student.lastName}</DropdownMenuLabel><DropdownMenuSeparator/>
              <DropdownMenuItem onSelect={()=>onOpen(student)}><FileText size={16}/>Schülerakte öffnen</DropdownMenuItem>
              <DropdownMenuItem onSelect={()=>setEmailStudent(student)}><Mail size={16}/>E-Mail senden</DropdownMenuItem>
              <DropdownMenuItem asChild disabled={!student.phone}><a href={student.phone?`https://wa.me/${student.phone.replace(/\D/g,"").replace(/^00/,"").replace(/^0/,"49")}`:undefined} target="_blank" rel="noreferrer"><MessagesSquare size={16}/>WhatsApp</a></DropdownMenuItem>
              <DropdownMenuItem asChild><a href={`/?bereich=finanzen&ansicht=cash&student=${encodeURIComponent(student.id)}`}><Banknote size={16}/>Barzahlung erfassen</a></DropdownMenuItem>
              <DropdownMenuItem asChild><a href={`/fahrschueler/${student.id}?tab=services&sell=1`}><Plus size={16}/>Leistung buchen</a></DropdownMenuItem>
              <DropdownMenuItem asChild><a href={`/fahrschueler/${student.id}?tab=documents`}><Printer size={16}/>Unterlagen drucken</a></DropdownMenuItem>
              <DropdownMenuItem asChild><a href={`/fahrschueler-app/${student.id}`} target="_blank" rel="noreferrer"><Smartphone size={16}/>Schüler-App öffnen</a></DropdownMenuItem>
              {student.status !== "archiviert" && <><DropdownMenuSeparator/><DropdownMenuItem variant="destructive" onSelect={()=>{setArchiveError("");setArchiveCandidate(student);}}><UserMinus size={16}/>Akte archivieren</DropdownMenuItem></>}
              </DropdownMenuContent></DropdownMenu>
            </div>
            </div>
          ))}
          {!matched.length && (
            <Empty
              icon={<UsersRound />}
              text="Keine passenden Fahrschüler gefunden"
            />
          )}
        </div>
      </section>
      <div className="student-filter-footer"><button className="secondary-button" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Zurück</button><span>Seite {page+1} von {Math.max(1,Math.ceil(matched.length/pageSize))}</span><button className="secondary-button" disabled={(page+1)*pageSize>=matched.length} onClick={()=>setPage(p=>p+1)}>Weiter</button></div>
      {emailStudent&&<StudentEmailDialog key={emailStudent.id} student={emailStudent} onClose={()=>setEmailStudent(null)}/>}
      <AlertDialog open={Boolean(archiveCandidate)} onOpenChange={(open) => { if(!open&&!archiving)setArchiveCandidate(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Schülerakte archivieren?</AlertDialogTitle><AlertDialogDescription>{archiveCandidate ? `${archiveCandidate.firstName} ${archiveCandidate.lastName} wird archiviert. Aktive Portalzugänge und Fahrlehrerzuordnungen werden entfernt.` : ""}</AlertDialogDescription></AlertDialogHeader>{archiveError && <p role="alert" className="core-message core-message-error">{archiveError}</p>}<AlertDialogFooter><AlertDialogCancel disabled={archiving}>Abbrechen</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={archiving} onClick={(event) => { event.preventDefault(); if(!archiveCandidate)return; setArchiving(true); void onArchive(archiveCandidate).then(()=>setArchiveCandidate(null)).catch(error=>setArchiveError(error instanceof Error?error.message:"Archivieren fehlgeschlagen.")).finally(()=>setArchiving(false)); }}>Akte archivieren</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}

function registrationPriceProfile(licenseClass: string) {
  return (
    (
      {
        A: "A2 / A",
        A2: "A2 / A",
        A1: "A1",
        B196: "B196",
        B197: "B",
        AM: "AM",
        B: "B",
        BE: "BE",
        B96: "B96",
        C1: "C1",
        C1E: "C1E",
        C: "C",
        CE: "CE",
        D1: "D1",
        D1E: "D1E",
        D: "D",
        DE: "DE",
        L: "L",
        T: "T",
      } as Record<string, string>
    )[licenseClass] ?? licenseClass
  );
}

function normalizedLicenseClasses(value: unknown, fallback: string) {
  const values = Array.isArray(value)
    ? value
        .filter(
          (entry): entry is string =>
            typeof entry === "string" && Boolean(entry.trim()),
        )
        .map((entry) => entry.trim())
    : [];
  return Array.from(
    new Set(values.length ? values : [fallback].filter(Boolean)),
  );
}

function registrationLicenseClasses(item: Registration) {
  return normalizedLicenseClasses(item.data.licenseClasses, item.licenseClass);
}

function studentLicenseClasses(student: Student) {
  return normalizedLicenseClasses(
    student.data.licenseClasses,
    student.licenseClass,
  );
}

function startChargesForClasses(
  licenseClasses: string[],
  prices: PriceItem[],
): StartChargeDraft[] {
  const classSpecific = new Set(["grundbetrag"]);
  const unique = new Map<string, StartChargeDraft>();
  licenseClasses.forEach((licenseClass) => {
    const profile = licenseClass;
    latestPrices(prices,profile,new Date().toISOString().slice(0,10))
      .filter(
        (price) =>
          price.profile === profile && price.active && price.bookOnEnrollment,
      )
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          a.description.localeCompare(b.description, "de"),
      )
      .forEach((price) => {
        const key = classSpecific.has(price.category)
          ? `${licenseClass}:${price.category}`
          : price.category;
        if (unique.has(key)) return;
        unique.set(key, {
          key,
          description: `${price.description}${classSpecific.has(price.category) ? ` Klasse ${licenseClass}` : ""}`,
          grossAmountCents:
            price.category === "unfallversicherung" &&
            price.grossAmountCents === 0
              ? 500
              : price.grossAmountCents,
          taxRate: price.taxRate,
          selected: true,
        });
      });
  });
  return Array.from(unique.values());
}

function registrationStartCharges(
  item: Registration,
  prices: PriceItem[],
): StartChargeDraft[] {
  const saved = Array.isArray(item.data.startCharges)
    ? item.data.startCharges
    : [];
  const normalized = saved.flatMap((value, index) => {
    if (!value || typeof value !== "object") return [];
    const row = value as Record<string, unknown>;
    const description =
      typeof row.description === "string" ? row.description : "";
    if (!description) return [];
    return [
      {
        key:
          typeof row.key === "string" && row.key
            ? row.key
            : `aufnahme_individuell_${index + 1}`,
        description,
        grossAmountCents: Math.max(
          0,
          Math.round(Number(row.grossAmountCents) || 0),
        ),
        taxRate: [0, 7, 19].includes(Number(row.taxRate))
          ? Number(row.taxRate)
          : 19,
        selected: row.selected !== false,
      },
    ];
  });
  if (normalized.length) return normalized;
  return startChargesForClasses(registrationLicenseClasses(item), prices);
}

function RegistrationsView({
  registrations,
  prices,
  open,
}: {
  registrations: Registration[];
  prices: PriceItem[];
  open: (r: Registration) => void;
}) {
  return (
    <div className="core-content">
      <div className="view-toolbar">

        <a className="primary-button" href="/anmeldung">
          <Plus size={17} /> Testanmeldung
        </a>
      </div>
      <section className="core-card">
        <div className="table-head registration-head">
          <span>Anmeldung</span>
          <span>Wunsch</span>
          <span>Eingang</span>
          <span>Status</span>
          <span />
        </div>
        <div className="data-list">
          {registrations.map((item) => {
            const charges = registrationStartCharges(item, prices).filter(
              (charge) => charge.selected,
            );
            const startTotal = charges.reduce(
              (sum, charge) => sum + charge.grossAmountCents,
              0,
            );
            return (
              <button
                className="data-row registration-row"
                key={item.id}
                onClick={() => open(item)}
              >
                <div className="person-cell">
                  <div className="avatar-box">
                    {item.firstName[0]}
                    {item.lastName[0]}
                  </div>
                  <div>
                    <strong>
                      {item.firstName} {item.lastName}
                    </strong>
                    <span>
                      {item.referenceNo} · {item.phone || item.email}
                    </span>
                  </div>
                </div>
                <div>
                  <strong>
                    Klassen {registrationLicenseClasses(item).join(", ")}
                  </strong>
                  <span>{item.branch}</span>
                  <span>
                    {charges.length} Startkosten ·{" "}
                    {(startTotal / 100).toLocaleString("de-DE", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </span>
                </div>
                <div>
                  <strong>
                    {new Date(item.createdAt).toLocaleDateString("de-DE")}
                  </strong>
                  <span>{item.source}</span>
                </div>
                <Status value={item.status} />
                <ChevronRight size={18} />
              </button>
            );
          })}
          {!registrations.length && (
            <Empty
              icon={<Globe2 />}
              text="Noch keine Online-Anmeldungen eingegangen"
            />
          )}
        </div>
      </section>
    </div>
  );
}

function calendarTransmission(vehicles: Vehicle[], plate: string) {
  if (!plate) return "";
  const transmission = vehicles.find(
    (item) => item.plate === plate,
  )?.transmission;
  return transmission === "Schaltung" || transmission === "Automatik"
    ? transmission
    : "Getriebe offen";
}

function calendarStudentName(
  students: Student[],
  id: string | null | undefined,
) {
  const student = students.find((item) => item.id === id);
  return student ? `${student.firstName} ${student.lastName}`.trim() : "";
}

function RegistrationSettings() {
  const [terms, setTerms] = useState<{ enabled: boolean; minRateEur: number } | null>(null);
  const [rate, setRate] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => { fetch("/api/settings", { cache: "no-store" }).then((r) => r.json() as Promise<{ installmentTerms?: { enabled: boolean; minRateEur: number } }>).then((r) => { const t = r.installmentTerms || { enabled: true, minRateEur: 300 }; setTerms(t); setRate(String(t.minRateEur)); }).catch(() => setNotice("Einstellungen konnten nicht geladen werden.")); }, []);
  async function save(next: { enabled: boolean; minRateEur: number }) {
    setSaving(true); setNotice("");
    const response = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ installmentTerms: next }) });
    const result = await response.json().catch(() => ({})) as { installmentTerms?: { enabled: boolean; minRateEur: number } };
    setSaving(false);
    if (response.ok && result.installmentTerms) { setTerms(result.installmentTerms); setRate(String(result.installmentTerms.minRateEur)); setNotice("Gespeichert."); } else setNotice("Einstellung konnte nicht gespeichert werden.");
  }
  const min = Number(rate.replace(",", "."));
  return <div className="core-content output-settings">
    <SettingsSectionHead icon={<Globe2 size={20} />} eyebrow="Online-Anmeldung" title="Online-Anmeldung" description="Hinweise, die Bewerber im Anmeldeformular sehen." />
    {notice && <p className="record-note" role="status">{notice}</p>}
    <FeatureSwitchGrid title="Ratenzahlung" subtitle="Erscheint, sobald im Anmeldeformular „Ratenzahlung“ gewählt wird">
      <FeatureSwitchCard icon={<FileText size={20} />} title="Bedingungen anzeigen" where="Online-Anmeldung · Rechnung und Zahlung" on={terms ? terms.enabled : null} disabled={saving} onChange={(enabled) => terms && void save({ ...terms, enabled })} text="Bewerber bzw. Eltern sehen die Bedingungen zur Ratenzahlung und müssen sie mit einem Häkchen bestätigen." points={["Ohne Häkchen kein Absenden", "Bestätigung wird mit der Anmeldung gespeichert", "Rate unter der Mindestrate wird abgelehnt"]} />
      <FeatureSwitchCard icon={<ReceiptText size={20} />} title="Mindestrate pro Monat" where="Gilt für neue Online-Anmeldungen" text="Betrag in Euro. 0 = keine Mindestrate. Der Text im Formular passt sich automatisch an.">
        <div className="feature-switch-input"><input className="form-control" inputMode="numeric" value={rate} disabled={!terms || saving || !terms.enabled} onChange={(e) => setRate(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))} aria-label="Mindestrate pro Monat in Euro" /><span>€</span><button type="button" className="primary-button" disabled={!terms || saving || !terms.enabled || !Number.isFinite(min) || min === terms.minRateEur} onClick={() => terms && void save({ ...terms, minRateEur: min })}>Speichern</button></div>
        {terms && !terms.enabled && <small className="feature-switch-muted">Erst „Bedingungen anzeigen“ einschalten.</small>}
      </FeatureSwitchCard>
      <FeatureSwitchCard icon={<Globe2 size={20} />} title="So sieht es der Bewerber" where="Vorschau des Hinweises im Formular">
        <div className={`feature-switch-preview${terms?.enabled ? "" : " is-off"}`}><strong>Bedingungen zur Ratenzahlung</strong><ul>{installmentTermsText(terms || { enabled: true, minRateEur: 300 }).map((line) => <li key={line}>{line}</li>)}</ul></div>
        {terms && !terms.enabled && <small className="feature-switch-muted">Zurzeit ausgeschaltet – der Hinweis erscheint nicht.</small>}
      </FeatureSwitchCard>
    </FeatureSwitchGrid>
  </div>;
}

function CalendarSettings() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { fetch("/api/settings", { cache: "no-store" }).then((r) => r.json() as Promise<{ calendarDragEnabled?: boolean }>).then((r) => setEnabled(r.calendarDragEnabled !== false)).catch(() => setError("Einstellungen konnten nicht geladen werden.")); }, []);
  const [arrearAlerts, setArrearAlerts] = useState<boolean | null>(null);
  useEffect(() => { fetch("/api/settings", { cache: "no-store" }).then((r) => r.json() as Promise<{ installmentAlertsEnabled?: boolean }>).then((r) => setArrearAlerts(r.installmentAlertsEnabled !== false)).catch(() => undefined); }, []);
  async function changeArrearAlerts(value: boolean) {
    setSaving(true); setError("");
    const response = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ installmentAlertsEnabled: value }) });
    setSaving(false);
    if (response.ok) setArrearAlerts(value); else setError("Einstellung konnte nicht gespeichert werden.");
  }
  const [contractWarn, setContractWarn] = useState<boolean | null>(null);
  useEffect(() => { fetch("/api/settings", { cache: "no-store" }).then((r) => r.json() as Promise<{ contractWarningEnabled?: boolean }>).then((r) => setContractWarn(r.contractWarningEnabled !== false)).catch(() => undefined); }, []);
  async function changeContractWarn(value: boolean) {
    setSaving(true); setError("");
    const response = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ contractWarningEnabled: value }) });
    setSaving(false);
    if (response.ok) setContractWarn(value); else setError("Einstellung konnte nicht gespeichert werden.");
  }
  const [rideAlongs, setRideAlongs] = useState<boolean | null>(null);
  useEffect(() => { fetch("/api/ride-alongs?settings=1", { cache: "no-store" }).then((r) => r.json() as Promise<{ enabled?: boolean }>).then((r) => setRideAlongs(r.enabled !== false)).catch(() => undefined); }, []);
  async function changeRideAlongs(value: boolean) {
    setSaving(true); setError("");
    const response = await fetch("/api/ride-alongs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ enabled: value }) });
    setSaving(false);
    if (response.ok) setRideAlongs(value); else setError("Einstellung konnte nicht gespeichert werden.");
  }
  async function change(value: boolean) {
    setSaving(true); setError("");
    const response = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ calendarDragEnabled: value }) });
    setSaving(false);
    if (response.ok) setEnabled(value); else setError("Einstellung konnte nicht gespeichert werden.");
  }
  const cards: Array<{ key: string; icon: React.ReactNode; title: string; where: string; on: boolean | null; set: (value: boolean) => void; text: string; points: string[] }> = [
    { key: "drag", icon: <CalendarDays size={20} />, title: "Termine verschieben", where: "Wochenkalender · Verwaltung und Fahrlehrer-App", on: enabled, set: (v) => void change(v), text: "Termin 2 Sekunden gedrückt halten, an den neuen Tag bzw. die neue Uhrzeit ziehen und loslassen.", points: ["Vor dem Speichern wird nachgefragt", "Abgesagte und erledigte Termine bleiben fest", "Fahrlehrer: App → Einstellungen → Wochenansicht"] },
    { key: "ride", icon: <UsersRound size={20} />, title: "Beifahrten in Bildungsmaßnahmen", where: "Fahrstunden · Verwaltung und Fahrlehrer-App", on: rideAlongs, set: (v) => void changeRideAlongs(v), text: "Teilnehmer einer AZAV-Maßnahme als Beifahrer bei Fahrstunden eintragen; die Mitfahrt wird unterschrieben.", points: ["Soll je Teilnehmer: Stammdaten → AZAV-Maßnahme", "Zähler und Nachweis: Schülerakte → Praxis", "Nur Teilnehmer mit Maßnahme auswählbar"] },
    { key: "rates", icon: <CircleAlert size={20} />, title: "Ausgebliebene Raten", where: "Hinweis in der Fahrlehrer-App", on: arrearAlerts, set: (v) => void changeArrearAlerts(v), text: "Fahrstunden von Ratenzahlern mit offener Rate werden im Wochenplan markiert, im Termin steht ein roter Hinweis.", points: ["Ab dem 5. Tag nach Fälligkeit", "Nur bei geprüftem Zahlungsstand im Büro", "Ohne Beträge · je Fahrlehrer abschaltbar"] },
    { key: "contract", icon: <FileWarning size={20} />, title: "Ausbildungsvertrag fehlt", where: "Hinweis beim Planen in der Fahrlehrer-App", on: contractWarn, set: (v) => void changeContractWarn(v), text: "Plant ein Fahrlehrer eine Fahrstunde für einen Schüler ohne gültiges Vertragsdatum, erscheint ein gelber Hinweis und vor dem Speichern eine Rückfrage.", points: ["Nur Warnung – die Fahrstunde kann trotzdem gespeichert werden", "Unterschreiben geht nur, wenn der Vertrag spätestens am Tag der Fahrstunde unterschrieben war", "In der Verwaltung bleibt der Hinweis immer sichtbar"] },
  ];
  return <div className="core-content output-settings">
    <SettingsSectionHead icon={<CalendarDays size={20} />} eyebrow="Kalender" title="Kalender und Fahrstunden" description="Bedienung des Wochenkalenders, Beifahrten in Bildungsmaßnahmen und Hinweise für Fahrlehrer." />
    {error && <p className="record-note" role="alert">{error}</p>}
    <FeatureSwitchGrid>{cards.map((card) => <FeatureSwitchCard key={card.key} icon={card.icon} title={card.title} where={card.where} on={card.on} disabled={saving} onChange={card.set} text={card.text} points={card.points} />)}</FeatureSwitchGrid>
  </div>;
}

function ScheduleView({
  students,
  appointments,
  staff,
  activities,
  vehicles,
  onNew,
  onEditAppointment,
  onEditActivity,
  reload,
  setMessage,
}: {
  students: Student[];
  appointments: Appointment[];
  staff: StaffMember[];
  activities: StaffActivity[];
  vehicles: Vehicle[];
  onNew: (date?:string,time?:string) => void;
  onEditAppointment: (item: Appointment) => void;
  onEditActivity: (item: StaffActivity) => void;
  reload: () => Promise<void>;
  setMessage: (text: string) => void;
}) {
  const [attendanceId,setAttendanceId]=useState<string|null>(null);
  const [calendarDrag, setCalendarDrag] = useState(true);
  useEffect(() => { fetch("/api/settings", { cache: "no-store" }).then((r) => r.json() as Promise<{ calendarDragEnabled?: boolean }>).then((r) => setCalendarDrag(r.calendarDragEnabled !== false)).catch(() => undefined); }, []);
  async function moveAppointment(item: Appointment, date: string, startTime: string, endTime: string) {
    const version = (item as Appointment & { updatedAt?: string }).updatedAt;
    const response = await fetch(`/api/appointments/${item.id}`, { method: "PUT", headers: { "content-type": "application/json", ...(version ? { "x-ftg-expected-version": version } : {}) }, body: JSON.stringify({ ...item, appointmentDate: date, startTime, endTime }) });
    const result = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) throw new Error(result.error || "Der Termin konnte nicht verschoben werden.");
    await reload();
    setMessage(`Termin verschoben auf ${new Date(date + "T12:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" })}, ${startTime}–${endTime} Uhr.`);
  }
  const canMove = (item: Appointment) => calendarDrag && !["abgesagt", "durchgeführt", "nicht_erschienen"].includes(item.status) && !(item.type === "pruefung" && item.examKind === "theoretisch");
  const [calendarVehicle, setCalendarVehicle] = useState("");
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [branch, setBranch] = useState("Alle Standorte");
  const [instructor, setInstructor] = useState("Alle Fahrlehrer");
  const [calendarMode, setCalendarMode] = useState<
    "week" | "vehicles" | "staff"
  >("week");
  const days = Array.from({ length: 7 }, (_, index) =>
    addDays(weekStart, index),
  );
  const from = isoDate(days[0]);
  const to = isoDate(days[6]);
  const instructors = Array.from(
    new Set([
      ...staff
        .filter((item) => item.status === "aktiv")
        .map((item) => `${item.firstName} ${item.lastName}`),
      ...appointments.map((item) => item.instructor).filter(Boolean),
    ]),
  ).sort();
  const visible = appointments.filter(
    (item) =>
      item.appointmentDate >= from &&
      item.appointmentDate <= to &&
      (branch === "Alle Standorte" || item.branch === branch) &&
      (instructor === "Alle Fahrlehrer" || item.instructor === instructor),
  );
  const selectedStaff =
    instructor === "Alle Fahrlehrer"
      ? undefined
      : staff.find(
          (item) => `${item.firstName} ${item.lastName}` === instructor,
        );
  const visibleActivities = selectedStaff
    ? activities.filter(
        (item) =>
          item.staffId === selectedStaff.id &&
          item.startDate <= to &&
          item.endDate >= from &&
          item.status !== "abgesagt" &&
          (branch === "Alle Standorte" ||
            !item.branch ||
            item.branch === branch),
      )
    : [];
  const visibleVehicles = vehicles
    .filter(
      (item) =>
        item.status !== "inaktiv" &&
        (branch === "Alle Standorte" || item.branch === branch),
    )
    .sort((a, b) =>
      `${a.vehicleType}-${a.plate}`.localeCompare(
        `${b.vehicleType}-${b.plate}`,
        "de",
      ),
    );
  async function changeStatus(item: Appointment, status: string) {
    if(status === "durchgeführt" && ["fahrstunde","sonstiges"].includes(item.type)){onEditAppointment({...item,status});return;}
    if(status === "durchgeführt" && ["theorie","kurs"].includes(item.type)){setAttendanceId(item.id);return;}
    const response = await fetch(`/api/appointments/${item.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const result = (await response.json()) as { error?: string };
    await reload();
    if (!response.ok) {
      setMessage(result.error ?? "Terminstatus konnte nicht geändert werden.");
      if (status === "durchgeführt") onEditAppointment(item);
    } else setMessage(`Termin wurde auf „${displayLabel(status)}“ gesetzt.`);
  }
  function remove(item: Appointment) {
    onEditAppointment(item);
  }
  return (
    <div className="core-content">
      {attendanceId&&<LessonParticipants appointmentId={attendanceId} students={students} onClose={()=>setAttendanceId(null)} onSaved={async()=>{setAttendanceId(null);await reload();setMessage("Unterricht und Teilnahmen wurden gespeichert.")}}/>}
      <div className="calendar-mode-bar">
        <div className="calendar-mode-switch" role="tablist" aria-label="Ansicht">
          <button
            role="tab"
            aria-selected={calendarMode === "week"}
            className={calendarMode === "week" ? "active" : ""}
            onClick={() => setCalendarMode("week")}
          >
            <CalendarDays size={16} /> Wochenkalender
          </button>
          <button
            role="tab"
            aria-selected={calendarMode === "vehicles"}
            className={calendarMode === "vehicles" ? "active" : ""}
            onClick={() => setCalendarMode("vehicles")}
          >
            <Car size={16} /> Fahrzeugbelegung
          </button>
          <button
            role="tab"
            aria-selected={calendarMode === "staff"}
            className={calendarMode === "staff" ? "active" : ""}
            onClick={() => setCalendarMode("staff")}
          >
            <UsersRound size={16} /> Mitarbeiterplanung
          </button>
        </div>
        <button className="primary-button calendar-new-button" onClick={()=>onNew()}>
          <Plus size={17} /> Neuer Termin
        </button>
      </div>
      <div className="schedule-toolbar">
        <div className="week-navigation">
          <div className="week-stepper">
            <button
              className="week-step"
              aria-label="Vorherige Woche"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
            >
              <ChevronLeft size={18} />
            </button>
            <div className="week-label">
              <strong>
                {days[0].toLocaleDateString("de-DE", { day: "2-digit", month: "short" })} –{" "}
                {days[6].toLocaleDateString("de-DE", { day: "2-digit", month: "short", year: "numeric" })}
              </strong>
              <small>KW {calendarWeek(days[0])}</small>
            </div>
            <button
              className="week-step"
              aria-label="Nächste Woche"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          {weekStart.toDateString() === startOfWeek(new Date()).toDateString() ? (
            <span className="week-current">Aktuelle Woche</span>
          ) : (
            <button className="week-today" onClick={() => setWeekStart(startOfWeek(new Date()))}>
              Zur aktuellen Woche
            </button>
          )}
        </div>
        <div className="schedule-filters">
          <SearchableSelect
            aria-label="Standort"
            value={branch}
            onChange={(event) => setBranch(event.target.value)}
          >
            {["Alle Standorte", ...branches].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </SearchableSelect>
          <SearchableSelect
            aria-label="Fahrlehrer"
            value={instructor}
            onChange={(event) => setInstructor(event.target.value)}
          >
            {["Alle Fahrlehrer", ...instructors].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </SearchableSelect>
        </div>
      </div>
      {calendarMode === "staff" ? (
        <StaffCalendar
          onNew={onNew}
          vehicles={vehicles}
          days={days}
          staff={staff}
          activities={activities}
          appointments={visible}
          students={students}
          branch={branch}
          instructor={instructor}
          onEditAppointment={onEditAppointment}
          onEditActivity={onEditActivity}
          afterDelete={reload}
        />
      ) : (
        <>
          {calendarMode === "vehicles" && (
            <label className="time-resource-filter">
              Fahrzeug
              <SearchableSelect
                value={calendarVehicle}
                onChange={(event) => setCalendarVehicle(event.target.value)}
              >
                <option value="">Alle Fahrzeuge</option>
                {visibleVehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.plate}>
                    {vehicle.plate} · {vehicle.brand} {vehicle.model}
                  </option>
                ))}
              </SearchableSelect>
            </label>
          )}
          <TimeCalendar
            onSlotSelect={(date,time)=>onNew(date,time)}
            label={
              calendarMode === "vehicles"
                ? "Fahrzeugbelegung"
                : "Wochenkalender"
            }
            days={days.map((day) => {
              const date = isoDate(day);
              return {
                date,
                label: day.toLocaleDateString("de-DE", {
                  weekday: "short",
                  day: "2-digit",
                  month: "2-digit",
                }),
                note: lowerSaxonyHoliday(day) || undefined,
                entries: [
                  ...visible
                    .filter(
                      (item) =>
                        item.appointmentDate === date &&
                        (calendarMode !== "vehicles" ||
                          (visibleVehicles.some(
                            (v) => v.plate === item.vehicle,
                          ) &&
                            (!calendarVehicle ||
                              item.vehicle === calendarVehicle) &&
                            item.status !== "abgesagt")),
                    )
                    .map((item) => ({
                      id: item.id,
                      startTime: item.startTime,
                      endTime: item.endTime,
                      title:
                        calendarStudentName(students, item.studentId) ||
                        item.title ||
                        appointmentTypeLabel(item.type),
                      detail: [
                        item.vehicle,
                        item.type==="fahrstunde"?`Abholung: ${item.pickupAddress||({zuhause:"Zu Hause",schule:"Schule",arbeit:"Arbeit",anderer:"Anderer Ort"}[item.pickupType||"zuhause"])}`:item.branch,
                        calendarTransmission(vehicles, item.vehicle),
                      ]
                        .filter(Boolean)
                        .join(" · "),
                      type: item.type,
                      cancelled: item.status === "abgesagt",
                      onOpen: () => onEditAppointment(item),
                      onMove: canMove(item) ? (date: string, startTime: string, endTime: string) => moveAppointment(item, date, startTime, endTime) : undefined,
                    })),
                  ...(calendarMode === "vehicles"
                    ? activities.filter(
                        (item) =>
                          item.startDate <= date &&
                          item.endDate >= date &&
                          item.status !== "abgesagt" &&
                          visibleVehicles.some(
                            (v) => v.plate === item.vehicle,
                          ) &&
                          (!calendarVehicle ||
                            item.vehicle === calendarVehicle),
                      )
                    : visibleActivities.filter(
                        (item) =>
                          item.startDate <= date && item.endDate >= date,
                      )
                  ).map((item) => ({
                    id: "activity-" + item.id,
                    startTime: item.startTime,
                    endTime: item.endTime,
                    title: item.isPrivate ? "Privat" : item.title || activityTypeLabel(item.type),
                    detail: item.isPrivate ? "" : item.vehicle || item.branch,
                    onOpen: () => onEditActivity(item),
                  })),
                ],
              };
            })}
          />
        </>
      )}
      <section className="schedule-legend">
        <span>
          <i className="legend-drive" /> Fahrstunde
        </span>
        <span>
          <i className="legend-theory" /> Theorie
        </span>
        <span>
          <i className="legend-exam" /> Prüfung
        </span>
        <span>
          <i className="legend-course" /> Kurs/Beratung
        </span>
        <span>
          <i className="legend-activity" /> Tätigkeit/Abwesenheit
        </span>
        <span>
          <i className="legend-holiday" /> Feiertag Niedersachsen
        </span>
        <p>
          {visible.length} Termine
          {selectedStaff ? ` · ${visibleActivities.length} Tätigkeiten` : ""} in
          dieser Woche
        </p>
      </section>
    </div>
  );
}

function StaffCalendar({
  onNew,
  vehicles,
  days,
  staff,
  activities,
  appointments,
  students,
  branch,
  instructor,
  onEditAppointment,
  onEditActivity,
  afterDelete,
}: {
  onNew:(date?:string,time?:string)=>void;
  vehicles: Vehicle[];
  days: Date[];
  staff: StaffMember[];
  activities: StaffActivity[];
  appointments: Appointment[];
  students: Student[];
  branch: string;
  instructor: string;
  onEditAppointment: (item: Appointment) => void;
  onEditActivity: (item: StaffActivity) => void;
  afterDelete: () => Promise<void>;
}) {
  const visibleStaff = staff
    .filter(
      (person) =>
        person.status !== "inaktiv" &&
        (branch === "Alle Standorte" || person.branches.includes(branch)) &&
        (instructor === "Alle Fahrlehrer" ||
          `${person.firstName} ${person.lastName}` === instructor),
    )
    .sort((a, b) => a.lastName.localeCompare(b.lastName, "de"));
  const [personId, setPersonId] = useState("");
  const selected = visibleStaff.filter(
    (person) => !personId || person.id === personId,
  );
  return (
    <>
      <label className="time-resource-filter">
        Mitarbeiter
        <SearchableSelect
          value={personId}
          onChange={(event) => setPersonId(event.target.value)}
        >
          <option value="">Alle Mitarbeiter</option>
          {visibleStaff.map((person) => (
            <option key={person.id} value={person.id}>
              {person.firstName} {person.lastName}
            </option>
          ))}
        </SearchableSelect>
      </label>
      <TimeCalendar
        onSlotSelect={(date,time)=>onNew(date,time)}
        label="Mitarbeiterplanung"
        days={days.map((day) => {
          const date = isoDate(day);
          const entries: CalendarEntry[] = [];
          for (const person of selected) {
            const name = person.firstName + " " + person.lastName;
            entries.push(
              ...appointments
                .filter(
                  (item) =>
                    item.instructor === name &&
                    item.appointmentDate === date &&
                    item.status !== "abgesagt",
                )
                .map((item) => ({
                  id: item.id,
                  startTime: item.startTime,
                  endTime: item.endTime,
                  title:
                    calendarStudentName(students, item.studentId) ||
                    item.title ||
                    appointmentTypeLabel(item.type),
                  detail: [
                    item.branch || "Abholort nicht hinterlegt",
                    calendarTransmission(vehicles, item.vehicle),
                  ]
                    .filter(Boolean)
                    .join(" · "),
                  type: item.type,
                  onOpen: () => onEditAppointment(item),
                })),
            );
            entries.push(
              ...activities
                .filter(
                  (item) =>
                    item.staffId === person.id &&
                    item.startDate <= date &&
                    item.endDate >= date &&
                    item.status !== "abgesagt" &&
                    (branch === "Alle Standorte" ||
                      !item.branch ||
                      item.branch === branch),
                )
                .map((item) => ({
                  id: "activity-" + item.id,
                  startTime: item.startTime,
                  endTime: item.endTime,
                  title: item.title || activityTypeLabel(item.type),
                  detail: name,
                  onOpen: () => onEditActivity(item),
                })),
            );
          }
          return {
            date,
            label: day.toLocaleDateString("de-DE", {
              weekday: "short",
              day: "2-digit",
              month: "2-digit",
            }),
            note: lowerSaxonyHoliday(day) || undefined,
            entries,
          };
        })}
      />
    </>
  );
}

function TeamView({
  staff,
  students,
  appointments,
  activities,
  onNew,
  onEdit,
  afterSave,
}: {
  staff: StaffMember[];
  students: Student[];
  appointments: Appointment[];
  activities: StaffActivity[];
  onNew: () => void;
  onEdit: (item: StaffMember) => void;
  afterSave: (text: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState<StaffMember | null>(null);
  const [staffFilter, setStaffFilter] = useState<
    "all" | "active" | "instructors" | "absent"
  >("all");
  if (selected)
    return (
      <InstructorFile
        person={selected}
        students={students}
        appointments={appointments}
        activities={activities}
        onBack={() => setSelected(null)}
        onEdit={() => onEdit(selected)}
        afterSave={afterSave}
      />
    );
  const active = staff.filter((item) => item.status === "aktiv").length;
  const absent = staff.filter((item) => item.status === "abwesend").length;
  const instructors = staff.filter((item) => item.role === "Fahrlehrer").length;
  const visibleStaff = staff.filter(
    (item) =>
      staffFilter === "all" ||
      (staffFilter === "active" && item.status === "aktiv") ||
      (staffFilter === "instructors" && item.role === "Fahrlehrer") ||
      (staffFilter === "absent" && item.status === "abwesend"),
  );
  return (
    <div className="core-content">
      <SettingsSectionHead
        icon={<UsersRound size={20} />}
        eyebrow="Team"
        title="Mitarbeiter und Berechtigungen"
        description="Fahrlehrer, Dozenten und Verwaltung zentral pflegen."
        action={
          <button className="primary-button" onClick={onNew}>
            <Plus size={16} /> Mitarbeiter anlegen
          </button>
        }
      />
      <div className="core-stats three">
        <Stat
          icon={<UsersRound />}
          value={active}
          label="Aktive Mitarbeiter"
          tone="green"
          onClick={() => setStaffFilter("active")}
        />
        <Stat
          icon={<Car />}
          value={instructors}
          label="Fahrlehrer"
          tone="slate"
          onClick={() => setStaffFilter("instructors")}
        />
        <Stat
          icon={<Clock3 />}
          value={absent}
          label="Derzeit abwesend"
          tone="amber"
          onClick={() => setStaffFilter("absent")}
        />
      </div>
      <section className="core-card">
        <CardHead
          title="Mitarbeiterstammdaten"
          subtitle={
            staffFilter === "all"
              ? "Alle angelegten Personen"
              : `${visibleStaff.length} passende Einträge · Filter zurücksetzen über „Alle anzeigen“`
          }
          action={staffFilter === "all" ? undefined : "Alle anzeigen"}
          onClick={
            staffFilter === "all" ? undefined : () => setStaffFilter("all")
          }
        />
        <div className="resource-actions">
          <p>{staff.length} Personen in den Stammdaten</p>
        </div>
        <div className="resource-list">
          {visibleStaff.map((item) => (
            <div className="resource-person-row" key={item.id}>
              <button
                className="resource-person-open"
                onClick={() => setSelected(item)}
              >
                <div className="resource-avatar">
                  {item.firstName[0]}
                  {item.lastName[0]}
                </div>
                <div className="resource-main">
                  <strong>
                    {item.firstName} {item.lastName}
                  </strong>
                  <span>
                    {item.employeeNo} · {item.role}
                  </span>
                  <div className="resource-tags">
                    {item.licenseClasses.slice(0, 5).map((value) => (
                      <i key={value}>{value}</i>
                    ))}
                    {item.branches.slice(0, 2).map((value) => (
                      <i key={value}>{value}</i>
                    ))}
                  </div>
                </div>
                <Status value={item.status} />
                <ChevronRight size={17} />
              </button>
              <button
                className="resource-person-edit"
                aria-label={`${item.firstName} ${item.lastName} bearbeiten`}
                title="Stammdaten bearbeiten"
                onClick={() => onEdit(item)}
              >
                <Settings size={17} />
              </button>
            </div>
          ))}
          {!visibleStaff.length && (
            <Empty
              icon={<BriefcaseBusiness />}
              text="Noch keine Mitarbeiter angelegt"
            />
          )}
        </div>
      </section>
      <LegacyStaffArchive />
    </div>
  );
}

function InstructorFile({
  person,
  students,
  appointments,
  activities,
  onBack,
  onEdit,
  afterSave,
}: {
  person: StaffMember;
  students: Student[];
  appointments: Appointment[];
  activities: StaffActivity[];
  onBack: () => void;
  onEdit: () => void;
  afterSave: (text: string) => Promise<void>;
}) {
  const [instructorTab, setInstructorTab] = useState("theory");
  const [studentQuery, setStudentQuery] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [assigningStudents, setAssigningStudents] = useState(false);
  const instructor = `${person.firstName} ${person.lastName}`;
  const assigned = appointments
    .filter(
      (item) => item.instructor === instructor && item.status !== "abgesagt",
    )
    .toSorted(
      (a, b) =>
        b.appointmentDate.localeCompare(a.appointmentDate) ||
        b.startTime.localeCompare(a.startTime),
    );
  const theory = assigned.filter((item) => item.type === "theorie");
  const practice = assigned.filter((item) => item.type === "fahrstunde");
  const exams = assigned.filter((item) => item.type === "pruefung");
  const courses = assigned.filter((item) => item.type === "kurs");
  const personActivities = activities
    .filter((item) => item.staffId === person.id)
    .toSorted((a, b) => b.startDate.localeCompare(a.startDate));
  const assignedStudents = students.filter((student) =>
    (student.assignedInstructorIds ?? []).includes(person.id),
  );
  const availableStudents = students
    .filter(
      (student) =>
        student.status !== "archiviert" &&
        !(student.assignedInstructorIds ?? []).includes(person.id) &&
        `${student.firstName} ${student.lastName} ${student.studentNo} ${student.phone}`
          .toLocaleLowerCase("de-DE")
          .includes(studentQuery.trim().toLocaleLowerCase("de-DE")),
    )
    .slice(0, 50);
  async function assignSelected() {
    if (!selectedStudentIds.length) return;
    setAssigningStudents(true);
    const response = await fetch("/api/student-instructors", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        studentIds: selectedStudentIds,
        staffId: person.id,
      }),
    });
    const result = (await response.json()) as {
      error?: string;
      assigned?: number;
    };
    setAssigningStudents(false);
    if (response.ok) {
      const count = result.assigned ?? selectedStudentIds.length;
      setSelectedStudentIds([]);
      setStudentQuery("");
      await afterSave(
        `${count} Fahrschüler wurden ${person.firstName} ${person.lastName} zugeordnet.`,
      );
    } else
      await afterSave(
        result.error ?? "Zuordnungen konnten nicht gespeichert werden.",
      );
  }
  async function unassign(student: Student) {
    const response = await fetch("/api/student-instructors", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ studentId: student.id, staffId: person.id }),
    });
    const result = (await response.json()) as { error?: string };
    await afterSave(
      response.ok
        ? `${student.firstName} ${student.lastName} wurde von ${person.firstName} ${person.lastName} gelöst.`
        : (result.error ?? "Zuordnung konnte nicht gelöst werden."),
    );
  }
  return (
    <div className="core-content instructor-file">
      <div className="instructor-file-head">
        <button className="secondary-button" onClick={onBack}>
          <ChevronLeft size={17} /> Team
        </button>
        <div className="instructor-file-person">
          <div className="resource-avatar">
            {person.firstName[0]}
            {person.lastName[0]}
          </div>
          <div>
            <span>Fahrlehrerkartei · {person.employeeNo}</span>
            <h2>
              {person.firstName} {person.lastName}
            </h2>
            <p>
              {person.role} · {person.branches.join(", ") || "Kein Standort"}
            </p>
          </div>
        </div>
        <button className="secondary-button" onClick={onEdit}>
          <Settings size={17} /> Stammdaten
        </button>
      </div>
      <div className="instructor-file-stats">
        <button onClick={() => setInstructorTab("theory")}>
          <strong>{theory.length}</strong>
          <span>Theorieunterrichte</span>
        </button>
        <button onClick={() => setInstructorTab("practice")}>
          <strong>{practice.length}</strong>
          <span>Praxisstunden</span>
        </button>
        <button onClick={() => setInstructorTab("exams")}>
          <strong>{exams.length}</strong>
          <span>Prüfungen</span>
        </button>
        <button onClick={() => setInstructorTab("activities")}>
          <strong>{personActivities.length}</strong>
          <span>Tätigkeiten</span>
        </button>
      </div>
      <Tabs
        value={instructorTab}
        onValueChange={setInstructorTab}
        className="instructor-tabs"
      >
        <TabsList variant="line" className="instructor-tab-list">
          <TabsTrigger value="theory">Theorie</TabsTrigger>
          <TabsTrigger value="practice">Praxis</TabsTrigger>
          <TabsTrigger value="exams">Prüfungen</TabsTrigger>
          <TabsTrigger value="students">Schüler</TabsTrigger>
          <TabsTrigger value="courses">Kurse</TabsTrigger>
          <TabsTrigger value="activities">Tätigkeiten</TabsTrigger>
        </TabsList>
        <TabsContent value="theory">
          <InstructorAppointmentTable
            title="Theorieunterricht"
            rows={theory}
            students={students}
          />
        </TabsContent>
        <TabsContent value="practice">
          <InstructorAppointmentTable
            title="Praxisstunden"
            rows={practice}
            students={students}
          />
        </TabsContent>
        <TabsContent value="exams">
          <InstructorAppointmentTable
            title="Prüfungen"
            rows={exams}
            students={students}
          />
        </TabsContent>
        <TabsContent value="students">
          <section className="core-card instructor-section">
            <CardHead
              title="Zugeordnete Fahrschüler"
              subtitle={`${assignedStudents.length} fest zugeordnete Fahrschüler bei ${person.firstName} ${person.lastName}`}
            />
            <div className="instructor-bulk-assign">
              <div>
                <Search size={17} />
                <input
                  value={studentQuery}
                  onChange={(event) => {
                    setStudentQuery(event.target.value);
                    setSelectedStudentIds([]);
                  }}
                  placeholder="Fahrschüler suchen und mehrere auswählen"
                />
              </div>
              {studentQuery.trim().length >= 2 && (
                <div className="instructor-bulk-results">
                  {availableStudents.map((student) => (
                    <label key={student.id}>
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(student.id)}
                        onChange={(event) =>
                          setSelectedStudentIds(
                            event.target.checked
                              ? [...selectedStudentIds, student.id]
                              : selectedStudentIds.filter(
                                  (id) => id !== student.id,
                                ),
                          )
                        }
                      />
                      <span>
                        <strong>
                          {student.lastName}, {student.firstName}
                        </strong>
                        <small>
                          {student.studentNo} · Klassen{" "}
                          {studentLicenseClasses(student).join(", ")} ·{" "}
                          {student.branch}
                        </small>
                      </span>
                    </label>
                  ))}
                  {!availableStudents.length && (
                    <small>
                      Keine noch nicht zugeordneten Fahrschüler gefunden.
                    </small>
                  )}
                </div>
              )}
              <button
                className="primary-button"
                disabled={!selectedStudentIds.length || assigningStudents}
                onClick={() => void assignSelected()}
              >
                <UserPlus size={16} />{" "}
                {assigningStudents
                  ? "Wird zugeordnet …"
                  : `${selectedStudentIds.length || "Mehrere"} zuordnen`}
              </button>
            </div>
            <div className="resource-list">
              {assignedStudents.map((student) => (
                <div className="instructor-student-assignment" key={student.id}>
                  <a
                    className="instructor-student-row"
                    href={`/fahrschueler/${student.id}`}
                  >
                    <div className="resource-avatar">
                      {student.firstName[0]}
                      {student.lastName[0]}
                    </div>
                    <div className="resource-main">
                      <strong>
                        {student.lastName}, {student.firstName}
                      </strong>
                      <span>
                        {student.studentNo} · Klassen{" "}
                        {studentLicenseClasses(student).join(", ")} ·{" "}
                        {student.branch}
                      </span>
                    </div>
                    <Status value={student.status} />
                    <ChevronRight size={17} />
                  </a>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button
                        className="assignment-remove-button"
                        aria-label={`Zuordnung von ${student.firstName} ${student.lastName} lösen`}
                        title="Zuordnung lösen"
                      >
                        <UserMinus size={17} />
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent size="sm">
                      <AlertDialogHeader>
                        <AlertDialogTitle>Zuordnung lösen?</AlertDialogTitle>
                        <AlertDialogDescription>
                          {student.firstName} {student.lastName} bleibt als
                          Fahrschüler erhalten und wird nur von{" "}
                          {person.firstName} {person.lastName} gelöst.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                        <AlertDialogAction
                          variant="destructive"
                          onClick={() => void unassign(student)}
                        >
                          Zuordnung lösen
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ))}
              {!assignedStudents.length && (
                <Empty
                  icon={<UsersRound />}
                  text="Noch keine Fahrschüler zugeordnet"
                />
              )}
            </div>
          </section>
        </TabsContent>
        <TabsContent value="courses">
          <InstructorAppointmentTable
            title="Kurse"
            rows={courses}
            students={students}
          />
        </TabsContent>
        <TabsContent value="activities">
          <section className="core-card instructor-section">
            <CardHead
              title="Tätigkeiten und Abwesenheiten"
              subtitle=""
            />
            <div className="instructor-activity-list">
              {personActivities.map((item) => (
                <div key={item.id}>
                  <time>
                    {reportDate(item.startDate)}
                    {item.endDate !== item.startDate
                      ? ` bis ${reportDate(item.endDate)}`
                      : ""}
                  </time>
                  <strong>{item.title || displayLabel(item.type)}</strong>
                  <span>
                    {item.startTime && item.endTime
                      ? `${item.startTime}–${item.endTime} Uhr`
                      : "Ganztägig"}{" "}
                    · {item.branch || "Ohne Standort"}
                    {item.vehicle
                      ? ` · ${item.vehicle}${item.endOdometer > item.startOdometer ? ` · ${item.endOdometer - item.startOdometer} km` : ""}`
                      : ""}
                  </span>
                  <Status value={item.status} />
                </div>
              ))}
              {!personActivities.length && (
                <Empty
                  icon={<Clock3 />}
                  text="Noch keine Tätigkeiten erfasst"
                />
              )}
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InstructorAppointmentTable({
  title,
  rows,
  students,
}: {
  title: string;
  rows: Appointment[];
  students: Student[];
}) {
  const studentMap = new Map(students.map((student) => [student.id, student]));
  return (
    <section className="core-card instructor-section">
      <CardHead
        title={title}
        subtitle={`${rows.length} Einträge in der Fahrlehrerkartei`}
      />
      <div className="instructor-table-wrap">
        <table className="report-table instructor-table">
          <thead>
            <tr>
              <th>Datum</th>
              <th>Zeit</th>
              <th>Dauer</th>
              <th>Klasse</th>
              <th>Art / Thema</th>
              <th>Fahrschüler</th>
              <th>Standort</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const student = item.studentId
                ? studentMap.get(item.studentId)
                : undefined;
              const minutes = appointmentDuration(item.startTime, item.endTime);
              return (
                <tr key={item.id}>
                  <td>{reportDate(item.appointmentDate)}</td>
                  <td>
                    {item.startTime && item.endTime
                      ? `${item.startTime}–${item.endTime}`
                      : "Ohne Zeit"}
                  </td>
                  <td>{minutes ? `${minutes} Min.` : "–"}</td>
                  <td>{item.licenseClass || student?.licenseClass || "–"}</td>
                  <td>
                    <strong>
                      {item.title || appointmentTypeLabel(item.type)}
                    </strong>
                    <small>
                      {item.type === "theorie"
                        ? displayLabel(item.theoryKind)
                        : item.type === "fahrstunde"
                          ? displayLabel(item.lessonKind)
                          : item.type === "pruefung"
                            ? displayLabel(item.examKind)
                            : item.type === "kurs"
                              ? displayLabel(item.coursePart)
                              : ""}
                    </small>
                  </td>
                  <td>
                    {student
                      ? `${student.lastName}, ${student.firstName}`
                      : "Gruppentermin"}
                  </td>
                  <td>{item.branch || "–"}</td>
                  <td>
                    <Status value={item.status} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && (
          <Empty
            icon={<CalendarDays />}
            text={`Noch keine Einträge für ${title}`}
          />
        )}
      </div>
    </section>
  );
}

function appointmentDuration(start: string, end: string) {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return Math.max(0, eh * 60 + em - sh * 60 - sm);
}

function FleetView({
  vehicles,
  trips,
  staff,
  logbookEnabled,
  onNew,
  onEdit,
  afterSave,
}: {
  vehicles: Vehicle[];
  trips: VehicleTrip[];
  staff: StaffMember[];
  logbookEnabled: boolean;
  onNew: () => void;
  onEdit: (item: Vehicle) => void;
  afterSave: (text: string) => Promise<void>;
}) {
  const [fleetTab, setFleetTab] = useState("vehicles");
  const [vehicleFilter, setVehicleFilter] = useState<"all" | "active" | "due">(
    "all",
  );
  const active = vehicles.filter((item) => item.status === "aktiv").length;
  const due = vehicles.filter(
    (item) =>
      [item.nextHu, item.nextSp, item.nextMaintenance].some(
        (date) => date && dueState(date) !== "ok",
      ) || replacementState(item.plannedFleetEnd) !== "ok",
  ).length;
  const visibleVehicles = vehicles.filter(
    (item) =>
      vehicleFilter === "all" ||
      (vehicleFilter === "active" && item.status === "aktiv") ||
      (vehicleFilter === "due" &&
        ([item.nextHu, item.nextSp, item.nextMaintenance].some(
          (date) => date && dueState(date) !== "ok",
        ) ||
          replacementState(item.plannedFleetEnd) !== "ok")),
  );
  return (
    <div className="core-content">
      <SettingsSectionHead
        icon={<BusFront size={20} />}
        eyebrow="Fuhrpark"
        title="Fahrzeuge und Fahrtenbuch"
        description="Fahrzeugstammdaten, Fristen und fahrzeugbezogene Nachweise."
        className="fleet-section-heading"
      />
      <Tabs value={fleetTab} onValueChange={setFleetTab} className="fleet-tabs">
        {(
          <TabsList variant="line" className="student-tabs-list fleet-tabs-list">
            <TabsTrigger value="vehicles">
              <BusFront size={16} /> Fahrzeuge
            </TabsTrigger>
            <TabsTrigger value="logbook">
              <Route size={16} /> Fahrtenbuch
            </TabsTrigger>
          </TabsList>
        )}
        <TabsContent value="vehicles" className="student-tab-content">
          <div className="core-stats three">
            <Stat
              icon={<BusFront />}
              value={active}
              label="Einsatzbereite Fahrzeuge"
              tone="green"
              onClick={() => setVehicleFilter("active")}
            />
            <Stat
              icon={<Wrench />}
              value={due}
              label="Fahrzeuge mit Frist"
              tone="amber"
              onClick={() => setVehicleFilter("due")}
            />
            <Stat
              icon={<Gauge />}
              value={vehicles
                .reduce((sum, item) => sum + item.odometer, 0)
                .toLocaleString("de-DE")}
              label="Kilometerstände gesamt"
              tone="slate"
              onClick={() =>
                setFleetTab("logbook")
              }
            />
          </div>
          <section className="core-card">
            <CardHead
              title="Fuhrpark"
              subtitle={
                vehicleFilter === "all"
                  ? "Fahrzeuge, Standorte und Prüftermine"
                  : `${visibleVehicles.length} passende Fahrzeuge`
              }
              action={vehicleFilter === "all" ? undefined : "Alle anzeigen"}
              onClick={
                vehicleFilter === "all"
                  ? undefined
                  : () => setVehicleFilter("all")
              }
            />
            <div className="resource-actions">
              <p>{vehicles.length} Fahrzeuge in den Stammdaten</p>
              <button className="primary-button" onClick={onNew}>
                <Plus size={16} /> Fahrzeug anlegen
              </button>
            </div>
            <div className="resource-list vehicle-resource-list">
              {visibleVehicles.map((item) => {
                const dates = [
                  { label: "HU", date: item.nextHu },
                  { label: "SP", date: item.nextSp },
                  { label: "Wartung", date: item.nextMaintenance },
                ].filter((entry) => entry.date);
                const warning = dates.find(
                  (entry) => dueState(entry.date) !== "ok",
                );
                const replacement = replacementState(item.plannedFleetEnd);
                return (
                  <button key={item.id} onClick={() => onEdit(item)}>
                    <div className="resource-avatar vehicle-avatar">
                      <Car size={18} />
                    </div>
                    <div className="resource-main">
                      <strong>
                        {item.plate} ·{" "}
                        {[item.brand, item.model].filter(Boolean).join(" ") ||
                          item.vehicleType}
                      </strong>
                      <span>
                        {item.vehicleType} · {item.transmission} · {item.branch}
                      </span>
                      <div className="resource-tags">
                        {item.licenseClasses.map((value) => (
                          <i key={value}>Klasse {value}</i>
                        ))}
                        <i>
                          <Gauge size={11} />{" "}
                          {item.odometer.toLocaleString("de-DE")} km
                        </i>
                        {item.plannedFleetEnd && (
                          <i
                            className={
                              replacement === "ok"
                                ? ""
                                : `resource-warning-${replacement}`
                            }
                          >
                            Fuhrpark bis {formatDate(item.plannedFleetEnd)}
                          </i>
                        )}
                        {warning && (
                          <i
                            className={`resource-warning-${dueState(warning.date)}`}
                          >
                            {warning.label}: {formatDate(warning.date)}
                          </i>
                        )}
                      </div>
                    </div>
                    <Status value={item.status} />
                    <ChevronRight size={17} />
                  </button>
                );
              })}
              {!vehicles.length && (
                <Empty
                  icon={<BusFront />}
                  text="Noch keine Fahrzeuge angelegt"
                />
              )}
            </div>
          </section>
          <LegacyVehicleArchive />
        </TabsContent>
        {(
          <TabsContent value="logbook" className="student-tab-content">
            <LogbookPanel api={logbookApi} vehicles={vehicles} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function ResourcesView({
  staff,
  vehicles,
  onNewStaff,
  onEditStaff,
  onNewVehicle,
  onEditVehicle,
}: {
  staff: StaffMember[];
  vehicles: Vehicle[];
  onNewStaff: () => void;
  onEditStaff: (item: StaffMember) => void;
  onNewVehicle: () => void;
  onEditVehicle: (item: Vehicle) => void;
}) {
  const activeStaff = staff.filter((item) => item.status === "aktiv").length;
  const activeVehicles = vehicles.filter(
    (item) => item.status === "aktiv",
  ).length;
  const dueVehicles = vehicles.filter(
    (item) =>
      [item.nextHu, item.nextSp, item.nextMaintenance].some(
        (date) => date && dueState(date) !== "ok",
      ) || replacementState(item.plannedFleetEnd) !== "ok",
  ).length;
  return (
    <div className="core-content">
      <div className="core-stats three">
        <Stat
          icon={<UsersRound />}
          value={activeStaff}
          label="Aktive Mitarbeiter"
          tone="slate"
        />
        <Stat
          icon={<BusFront />}
          value={activeVehicles}
          label="Einsatzbereite Fahrzeuge"
          tone="green"
        />
        <Stat
          icon={<Wrench />}
          value={dueVehicles}
          label="Fahrzeuge mit Frist"
          tone="amber"
        />
      </div>
      <div className="resource-grid">
        <section className="core-card">
          <CardHead
            title="Team"
            subtitle=""
          />
          <div className="resource-actions">
            <p>{staff.length} Personen in den Stammdaten</p>
            <button className="primary-button" onClick={onNewStaff}>
              <Plus size={16} /> Mitarbeiter anlegen
            </button>
          </div>
          <div className="resource-list">
            {staff.map((item) => (
              <button key={item.id} onClick={() => onEditStaff(item)}>
                <div className="resource-avatar">
                  {item.firstName[0]}
                  {item.lastName[0]}
                </div>
                <div className="resource-main">
                  <strong>
                    {item.firstName} {item.lastName}
                  </strong>
                  <span>
                    {item.employeeNo} · {item.role}
                  </span>
                  <div className="resource-tags">
                    {item.licenseClasses.slice(0, 5).map((value) => (
                      <i key={value}>{value}</i>
                    ))}
                    {item.branches.slice(0, 2).map((value) => (
                      <i key={value}>{value}</i>
                    ))}
                  </div>
                </div>
                <Status value={item.status} />
                <ChevronRight size={17} />
              </button>
            ))}
            {!staff.length && (
              <Empty
                icon={<BriefcaseBusiness />}
                text="Noch keine Mitarbeiter angelegt"
              />
            )}
          </div>
        </section>
        <section className="core-card">
          <CardHead
            title="Fuhrpark"
            subtitle=""
          />
          <div className="resource-actions">
            <p>{vehicles.length} Fahrzeuge in den Stammdaten</p>
            <button className="primary-button" onClick={onNewVehicle}>
              <Plus size={16} /> Fahrzeug anlegen
            </button>
          </div>
          <div className="resource-list vehicle-resource-list">
            {vehicles.map((item) => {
              const dates = [
                { label: "HU", date: item.nextHu },
                { label: "SP", date: item.nextSp },
                { label: "Wartung", date: item.nextMaintenance },
              ].filter((entry) => entry.date);
              const warning = dates.find(
                (entry) => dueState(entry.date) !== "ok",
              );
              const replacement = replacementState(item.plannedFleetEnd);
              return (
                <button key={item.id} onClick={() => onEditVehicle(item)}>
                  <div className="resource-avatar vehicle-avatar">
                    <Car size={18} />
                  </div>
                  <div className="resource-main">
                    <strong>
                      {item.plate} ·{" "}
                      {[item.brand, item.model].filter(Boolean).join(" ") ||
                        item.vehicleType}
                    </strong>
                    <span>
                      {item.vehicleType} · {item.transmission} · {item.branch}
                    </span>
                    <div className="resource-tags">
                      {item.licenseClasses.map((value) => (
                        <i key={value}>Klasse {value}</i>
                      ))}
                      <i>
                        <Gauge size={11} />{" "}
                        {item.odometer.toLocaleString("de-DE")} km
                      </i>
                      {item.plannedFleetEnd && (
                        <i
                          className={
                            replacement === "ok"
                              ? ""
                              : `resource-warning-${replacement}`
                          }
                        >
                          Fuhrpark bis {formatDate(item.plannedFleetEnd)}
                        </i>
                      )}
                      {warning && (
                        <i
                          className={`resource-warning-${dueState(warning.date)}`}
                        >
                          {warning.label}: {formatDate(warning.date)}
                        </i>
                      )}
                    </div>
                  </div>
                  <Status value={item.status} />
                  <ChevronRight size={17} />
                </button>
              );
            })}
            {!vehicles.length && (
              <Empty icon={<BusFront />} text="Noch keine Fahrzeuge angelegt" />
            )}
          </div>
        </section>
      </div>
      <div className="future-module">
        <CalendarDays size={19} />
        <div>
          <strong>Direkt mit dem Kalender verbunden</strong>
          <span>
            Aktive Fahrlehrer und Fahrzeuge stehen bei neuen Terminen als
            Auswahl bereit. Doppelbelegungen werden weiterhin automatisch
            verhindert.
          </span>
        </div>
      </div>
    </div>
  );
}

type InstructorReport = {
  meta: {
    instructor: string;
    employeeNo: string;
    from: string;
    to: string;
    dailyTargetMinutes: number;
  };
  practice: Array<Record<string, number | string>>;
  theory: Array<Record<string, number | string>>;
  courses: Array<Record<string, number | string>>;
  activities: Array<Record<string, number | string>>;
  revenueSummary: Array<{
    type: string;
    licenseClass: string;
    count: number;
    minutes: number;
    grossCents: number;
  }>;
  revenueDetails: Array<{
    date: string;
    student: string;
    type: string;
    detail: string;
    licenseClass: string;
    minutes: number;
    grossCents: number;
    billingStatus: string;
  }>;
  exams: Array<{
    examKind: string;
    licenseClass: string;
    total: number;
    passed: number;
    failed: number;
    rate: number;
  }>;
  workDetails: Array<{
    date: string;
    title: string;
    category: string;
    minutes: number;
    paid: boolean;
    proof: boolean;
    private: boolean;
  }>;
  workTotals: { total: number; paid: number; proof: number; private: number };
};
function reportHours(minutes: number) {
  return `${(minutes / 60).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Std.`;
}
function reportDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00`).toLocaleDateString("de-DE")
    : value
        .split("–")
        .map((part) =>
          /^\d{4}-\d{2}-\d{2}$/.test(part)
            ? new Date(`${part}T12:00:00`).toLocaleDateString("de-DE")
            : part,
        )
        .join(" – ");
}
function ReportsView({ staff }: { staff: StaffMember[] }) {
  const [reportTab, setReportTab] = useState("hours");
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("auswertung");
    if (requested && ["hours", "revenue", "details", "exams", "work"].includes(requested)) {
      setReportTab(requested);
      document.getElementById("fahrlehrerauswertungen")?.scrollIntoView({ block: "start" });
    }
  }, []);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toISOString()
    .slice(0, 10);
  const instructors = staff.filter(
    (person) => person.role === "Fahrlehrer" || person.role === "Dozent",
  );
  const [staffId, setStaffId] = useState(instructors[0]?.id ?? "");
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(monthEnd);
  const [report, setReport] = useState<InstructorReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState("");
  async function loadReport() {
    if (!staffId || !from || !to) return;
    setLoadingReport(true);
    setError("");
    try {
      const response = await fetch(
        `/api/reports/instructors?staffId=${encodeURIComponent(staffId)}&from=${from}&to=${to}`,
      );
      const result = (await response.json()) as InstructorReport & {
        error?: string;
      };
      if (!response.ok)
        setError(result.error ?? "Auswertung konnte nicht erstellt werden.");
      else setReport(result);
    } catch {
      setError("Auswertung konnte nicht geladen werden.");
    } finally {
      setLoadingReport(false);
    }
  }
  useEffect(() => {
    if (staffId) void loadReport();
  }, [staffId]);
  const practiceColumns = [
    { key: "uebungsfahrt", label: "Üst" },
    { key: "grundfahraufgabe", label: "Gf" },
    { key: "ueberland", label: "ÜL" },
    { key: "autobahn", label: "AB" },
    { key: "dunkelheit", label: "NF" },
    { key: "unterweisung", label: "Uw" },
    { key: "pruefungsfahrt", label: "Pf" },
    { key: "testfahrt", label: "Tf" },
    { key: "perfektionsfahrt", label: "Perf" },
  ];
  return (
    <div className="core-content reports-view">
      <ReportCatalog /><LegacyReports /><LegacyPayroll /><div id="fahrlehrerauswertungen" className="report-catalog-divider print-no-print" />
      <SettingsSectionHead
        icon={<BarChart3 size={20} />}
        eyebrow="Auswertungen"
        title="Fahrlehrerauswertungen"
        description="Zeiten, Umsätze und Prüfungsquoten nach frei wählbarem Zeitraum."
        className="print-no-print"
      />
      <section className="core-card report-toolbar print-no-print">
        <div>
          <h2>Auswertung erstellen</h2>

        </div>
        <div className="report-filters">
          <label className="field-label">
            Fahrlehrer
            <SearchableSelect
              className="form-control"
              value={staffId}
              onChange={(event) => setStaffId(event.target.value)}
            >
              {instructors.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.lastName}, {person.firstName}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <Field label="Von" type="date" value={from} set={setFrom} />
          <Field label="Bis" type="date" value={to} set={setTo} />
          <button
            className="primary-button report-action-button"
            aria-label="Auswertung aktualisieren"
            title="Auswertung aktualisieren"
            disabled={loadingReport || !staffId || to < from}
            onClick={() => void loadReport()}
          >
            <RefreshCw size={17} />
            <span>{loadingReport ? "Wird erstellt …" : "Auswerten"}</span>
          </button>
          <button
            className="secondary-button report-action-button"
            aria-label="Auswertung drucken oder als PDF speichern"
            title="Drucken / PDF"
            disabled={!report}
            onClick={() => window.print()}
          >
            <Printer size={17} />
            <span>Drucken / PDF</span>
          </button>
        </div>
        {error && (
          <div className="core-message core-message-error">
            <CircleAlert size={17} />
            {error}
          </div>
        )}
      </section>
      {report && (
        <section className="report-print-sheet">
          <header className="report-brand">
            <img src="/ftg-logo.jpg" alt="Fahrschulteam" />
            <div>
              <span>Fahrschulteam Thorsten Gels</span>
              <h2>Fahrlehrerauswertung</h2>
              <p>
                {report.meta.instructor} · Personalnummer{" "}
                {report.meta.employeeNo || "nicht vergeben"}
              </p>
            </div>
            <strong>
              {reportDate(report.meta.from)} bis {reportDate(report.meta.to)}
            </strong>
          </header>
          <Tabs value={reportTab} onValueChange={setReportTab} className="report-tabs">
            <TabsList variant="line" className="print-no-print report-tab-list">
              <TabsTrigger
                value="hours"
                aria-label="Stundenaufstellung"
                title="Stundenaufstellung"
              >
                <Clock3 size={16} />
                <span>Stundenaufstellung</span>
              </TabsTrigger>
              <TabsTrigger
                value="revenue"
                aria-label="Fahrlehrerumsätze"
                title="Fahrlehrerumsätze"
              >
                <CreditCard size={16} />
                <span>Fahrlehrerumsätze</span>
              </TabsTrigger>
              <TabsTrigger
                value="details"
                aria-label="Umsätze detailliert"
                title="Umsätze detailliert"
              >
                <FileText size={16} />
                <span>Umsätze detailliert</span>
              </TabsTrigger>
              <TabsTrigger
                value="exams"
                aria-label="Prüfungsquote"
                title="Prüfungsquote"
              >
                <CheckCircle2 size={16} />
                <span>Prüfungsquote</span>
              </TabsTrigger>
              <TabsTrigger
                value="work"
                aria-label="Arbeitszeitanalyse"
                title="Arbeitszeitanalyse"
              >
                <BarChart3 size={16} />
                <span>Arbeitszeitanalyse</span>
              </TabsTrigger>
            </TabsList>
            <TabsContent
              value="hours"
              className="report-section report-print-all"
            >
              <h3>Stundenaufstellung</h3>
              <ReportMinutesTable
                title="Praxis"
                first="Klasse"
                rows={report.practice}
                columns={practiceColumns}
              />
              <ReportMinutesTable
                title="Theorie"
                first="Klasse"
                rows={report.theory}
                columns={[
                  { key: "grundstoff", label: "Grundstoff" },
                  { key: "spezialstoff", label: "Spezialstoff" },
                ]}
              />
              <ReportMinutesTable
                title="Kurse"
                first="Kurs / Klasse"
                rows={report.courses}
                columns={[
                  { key: "praxis", label: "Praxis" },
                  { key: "theorie", label: "Theorie" },
                ]}
              />
              <ReportMinutesTable
                title="Sonstige Tätigkeiten"
                first="Bezeichnung"
                rows={report.activities.map((row) => ({
                  ...row,
                  licenseClass: row.title,
                }))}
                columns={[
                  { key: "proofPaid", label: "Nachweispflichtig und vergütet" },
                  { key: "proof", label: "Nachweispflichtig" },
                  { key: "paid", label: "Vergütet" },
                  { key: "neither", label: "Weder noch" },
                ]}
              />
            </TabsContent>
            <TabsContent
              value="revenue"
              className="report-section report-print-all"
            >
              <h3>Fahrlehrerumsätze</h3>
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Bereich</th>
                    <th>Klasse</th>
                    <th>Leistungen</th>
                    <th>Zeit</th>
                    <th>Leistungsumsatz brutto</th>
                  </tr>
                </thead>
                <tbody>
                  {report.revenueSummary.map((row, index) => (
                    <tr key={index}>
                      <td>{row.type}</td>
                      <td>{row.licenseClass || "–"}</td>
                      <td>{row.count}</td>
                      <td>{reportHours(row.minutes)}</td>
                      <td>
                        {(row.grossCents / 100).toLocaleString("de-DE", {
                          style: "currency",
                          currency: "EUR",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th colSpan={4}>Gesamt</th>
                    <th>
                      {(
                        report.revenueSummary.reduce(
                          (sum, row) => sum + row.grossCents,
                          0,
                        ) / 100
                      ).toLocaleString("de-DE", {
                        style: "currency",
                        currency: "EUR",
                      })}
                    </th>
                  </tr>
                </tfoot>
              </table>
            </TabsContent>
            <TabsContent
              value="details"
              className="report-section report-print-all"
            >
              <h3>Fahrlehrerumsätze, detailliert</h3>
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Datum</th>
                    <th>Fahrschüler</th>
                    <th>Leistung</th>
                    <th>Klasse</th>
                    <th>Zeit</th>
                    <th>Status</th>
                    <th>Brutto</th>
                  </tr>
                </thead>
                <tbody>
                  {report.revenueDetails.map((row, index) => (
                    <tr key={index}>
                      <td>{reportDate(row.date)}</td>
                      <td>{row.student}</td>
                      <td>{row.detail}</td>
                      <td>{row.licenseClass || "–"}</td>
                      <td>{row.minutes} Min.</td>
                      <td>{displayLabel(row.billingStatus)}</td>
                      <td>
                        {(row.grossCents / 100).toLocaleString("de-DE", {
                          style: "currency",
                          currency: "EUR",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabsContent>
            <TabsContent
              value="exams"
              className="report-section report-print-all"
            >
              <h3>Prüfungsquote</h3>
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Prüfungsart</th>
                    <th>Klasse</th>
                    <th>Gesamt</th>
                    <th>Bestanden</th>
                    <th>Nicht bestanden</th>
                    <th>Quote</th>
                  </tr>
                </thead>
                <tbody>
                  {report.exams.map((row, index) => (
                    <tr key={index}>
                      <td>{row.examKind}</td>
                      <td>{row.licenseClass}</td>
                      <td>{row.total}</td>
                      <td>{row.passed}</td>
                      <td>{row.failed}</td>
                      <td>
                        <strong>{row.rate.toLocaleString("de-DE")} %</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabsContent>
            <TabsContent
              value="work"
              className="report-section report-print-all"
            >
              <h3>Arbeitszeitanalyse</h3>
              <div className="report-kpis">
                <div>
                  <span>Gesamtzeit</span>
                  <strong>{reportHours(report.workTotals.total)}</strong>
                </div>
                <div>
                  <span>Vergütet</span>
                  <strong>{reportHours(report.workTotals.paid)}</strong>
                </div>
                <div>
                  <span>Nachweispflichtig</span>
                  <strong>{reportHours(report.workTotals.proof)}</strong>
                </div>
                <div>
                  <span>Privat / unbezahlt</span>
                  <strong>{reportHours(report.workTotals.private)}</strong>
                </div>
              </div>
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Datum</th>
                    <th>Tätigkeit</th>
                    <th>Einordnung</th>
                    <th>Zeit</th>
                  </tr>
                </thead>
                <tbody>
                  {report.workDetails.map((row, index) => (
                    <tr key={index}>
                      <td>{reportDate(row.date)}</td>
                      <td>{row.title}</td>
                      <td>{row.category}</td>
                      <td>{reportHours(row.minutes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

            </TabsContent>
          </Tabs>
          <footer>
            Erstellt am {new Date().toLocaleDateString("de-DE")} · Fahrschulteam
            Thorsten Gels
          </footer>
        </section>
      )}
      {!report && !loadingReport && (
        <section className="core-card">
          <Empty
            icon={<BarChart3 />}
            text="Fahrlehrer und Zeitraum auswählen, um die Aufstellung zu erstellen"
          />
        </section>
      )}
    </div>
  );
}
function ReportMinutesTable({
  title,
  first,
  rows,
  columns,
}: {
  title: string;
  first: string;
  rows: Array<Record<string, number | string>>;
  columns: Array<{ key: string; label: string }>;
}) {
  const total = (key: string) =>
    rows.reduce((sum, row) => sum + Number(row[key] || 0), 0);
  return (
    <div className="report-block">
      <h4>{title}</h4>
      <table className="report-table report-minutes">
        <thead>
          <tr>
            <th>{first}</th>
            {columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
            <th>Summe</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td>{String(row.licenseClass || "–")}</td>
              {columns.map((column) => (
                <td key={column.key}>{Number(row[column.key] || 0)}</td>
              ))}
              <td>
                <strong>{Number(row.sum || 0)}</strong>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Stunden [45 Min.]</th>
            {columns.map((column) => (
              <th key={column.key}>
                {(total(column.key) / 45).toLocaleString("de-DE", {
                  maximumFractionDigits: 2,
                })}
              </th>
            ))}
            <th>
              {(total("sum") / 45).toLocaleString("de-DE", {
                maximumFractionDigits: 2,
              })}
            </th>
          </tr>
          <tr>
            <th>Stunden [60 Min.]</th>
            {columns.map((column) => (
              <th key={column.key}>
                {(total(column.key) / 60).toLocaleString("de-DE", {
                  maximumFractionDigits: 2,
                })}
              </th>
            ))}
            <th>
              {(total("sum") / 60).toLocaleString("de-DE", {
                maximumFractionDigits: 2,
              })}
            </th>
          </tr>
          <tr>
            <th>Gesamt [Min.]</th>
            {columns.map((column) => (
              <th key={column.key}>{total(column.key)}</th>
            ))}
            <th>{total("sum")}</th>
          </tr>
        </tfoot>
      </table>
      {!rows.length && (
        <p className="report-empty">
          Für diesen Zeitraum liegen keine Einträge vor.
        </p>
      )}
    </div>
  );
}

type SettingsSection =
  | "masterdata"
  | "datev"
  | "overview"
  | "team"
  | "fleet"
  | "reports"
  | "prices"
  | "import"
  | "logbook"
  | "devices"
  | "access"
  | "activities"
  | "calendar"
  | "registration"
  | "outputs"
  | "automessages"
  | "backup"
  | "audit";

function AuditLogSettings() {
  type Entry={id:string;entityType:string;entityId:string;action:string;summary:string;actor:string;createdAt:string;details:Record<string,unknown>};
  const [logs,setLogs]=useState<Entry[]>([]); const [loading,setLoading]=useState(true); const [hasMore,setHasMore]=useState(false); const [filter,setFilter]=useState("alle");
  async function loadMore(offset:number){setLoading(true);try{const r=await fetch(`/api/audit-log?offset=${offset}`,{cache:"no-store"});const j=await r.json() as {logs?:Entry[];hasMore?:boolean};if(!r.ok)throw Error();setLogs(previous=>offset?[...previous,...(j.logs||[])]:j.logs||[]);setHasMore(Boolean(j.hasMore));}finally{setLoading(false)}}
  useEffect(()=>{void loadMore(0).catch(()=>setLoading(false));},[]);
  const visible=filter==="alle"?logs:logs.filter(log=>log.entityType===filter);
  return <div className="core-content"><SettingsSectionHead icon={<ClipboardCheck size={20}/>} eyebrow="Nachvollziehbarkeit" title="Änderungsprotokoll" description="Wer hat wann welche Rechnung, Leistung oder Kassenbuchung geändert? Öffne einen Eintrag für vorherige und neue Werte sowie den Korrekturgrund."/><section className="core-card audit-log-card"><div className="audit-log-filters">{[["alle","Alle"],["invoice","Rechnungen"],["service","Leistungen"],["cash","Kasse"],["student","Schüler"]].map(([key,label])=><button type="button" key={key} className={filter===key?"is-active":""} onClick={()=>setFilter(key)}>{label}</button>)}</div>{loading&&<p>Protokoll wird geladen …</p>}{visible.map(log=><div className="audit-log-entry" key={log.id}><span className="audit-log-icon"><History size={16}/></span><span><strong>{log.summary}</strong><small>{log.entityType} · {log.action} · {log.actor}</small><details><summary>Änderung ansehen</summary>{typeof log.details.reason==="string"&&<p><b>Grund:</b> {log.details.reason}</p>}<div className="audit-log-diff"><div><b>Vorher</b><pre>{log.details.before==null?"Noch kein Eintrag":JSON.stringify(log.details.before,null,2)}</pre></div><div><b>Nachher</b><pre>{log.details.after==null?"Eintrag entfernt":JSON.stringify(log.details.after,null,2)}</pre></div></div></details></span><time>{new Date(log.createdAt).toLocaleString("de-DE")}</time></div>)}{!loading&&!visible.length&&<p>Noch keine protokollierten Änderungen für diese Auswahl.</p>}{hasMore&&<button type="button" className="secondary-button" disabled={loading} onClick={()=>void loadMore(logs.length)}>Weitere Einträge laden</button>}</section></div>;
}

function OutputSettings({ afterSave }: { afterSave: (text: string) => Promise<void> }) {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState("");
  useEffect(() => { fetch("/api/settings", { cache: "no-store" }).then((response) => response.json() as Promise<{outputVisibility?:Record<string,boolean>}>).then((result) => setVisibility(result.outputVisibility || {})).catch(() => undefined); }, []);
  const groups = Array.from(new Set(outputCatalog.map((item) => item.group)));
  async function change(id: string, enabled: boolean) {
    const previous = visibility;
    const next = { ...visibility, [id]: enabled };
    setVisibility(next); setSaving(id);
    const response = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ outputVisibility: next }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) { setVisibility(previous); await afterSave(result.error || "Einstellung konnte nicht gespeichert werden."); }
    setSaving("");
  }
  async function changeGroup(group: string, enabled: boolean) {
    const previous = visibility; const next = { ...visibility };
    outputCatalog.filter((item) => item.group === group).forEach((item) => { next[item.id] = enabled; });
    setVisibility(next); setSaving(group);
    const response = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ outputVisibility: next }) });
    if (!response.ok) { setVisibility(previous); await afterSave("Einstellung konnte nicht gespeichert werden."); }
    setSaving("");
  }
  return <div className="core-content output-settings">
    <SettingsSectionHead icon={<Printer size={20} />} eyebrow="Büroorganisation" title="Ausdrucke & Auswertungen" description="Lege fest, welche Listen im Büro und welche Dokumente in der Schülerakte angeboten werden. Deaktivierte Einträge bleiben gespeichert und können jederzeit wieder eingeschaltet werden." />
    <section className="core-card" style={{padding:20,marginBottom:18}}><h2>Fahrschulkooperation</h2><div style={{display:"flex",gap:12,flexWrap:"wrap"}}><a className="secondary-button" href="/forms/FTG_Anzeige_Fahrschulkooperation_ausfuellbar.pdf" target="_blank" rel="noreferrer">Anzeige als PDF öffnen</a><a className="secondary-button" href="/forms/FTG_Kooperationsvertrag_Fahrschulen_ausfuellbar.pdf" target="_blank" rel="noreferrer">Kooperationsvertrag als PDF öffnen</a></div></section>
    {groups.map((group) => { const items = outputCatalog.filter((item) => item.group === group); const allEnabled = items.every((item) => visibility[item.id] !== false); return <section className="core-card output-settings-group" key={group}><header><div><h2>{group}</h2><p>{items[0]?.kind === "auswertung" ? "Auswertungen im Berichtskatalog" : "Ausdrucke in der Schülerakte"}</p></div><div className="module-setting-control"><strong>{allEnabled ? "Alle aktiv" : "Teilweise aktiv"}</strong><Switch checked={allEnabled} disabled={Boolean(saving)} onCheckedChange={(value) => void changeGroup(group, value)} aria-label={`${group} vollständig aktivieren oder deaktivieren`} /></div></header><div className="output-settings-list">{items.map((item) => <div key={item.id}><span><strong>{item.title}</strong><small>{item.description}</small></span><Switch checked={visibility[item.id] !== false} disabled={Boolean(saving)} onCheckedChange={(value) => void change(item.id, value)} aria-label={`${item.title} aktivieren oder deaktivieren`} /></div>)}</div></section>; })}
  </div>;
}

function AutoMessageSettings({ afterSave }: { afterSave: (text: string) => Promise<void> }) {
  type Settings = { instructorDigest: boolean; doubleClassFollowUp: boolean; examRequestPush: boolean; deadlineReminder: boolean };
  type Preview = { today: string; digests: { staff: string; muted: boolean; students: number }[]; followUps: { student: string; studentNo: string; passedClass: string; openClasses: string[]; days: number; email: boolean; sms: boolean }[]; doubleClassCases: number; deadlineReminders?: { student: string; studentNo: string; classes: string[]; deadline: string; daysLeft: number; email: boolean }[] };
  const [settings, setSettings] = useState<Settings | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");
  async function load() {
    setError("");
    try { const r = await fetch("/api/auto-messages", { cache: "no-store" }); const j = await r.json() as { settings?: Settings; preview?: Preview; error?: string }; if (!r.ok || !j.settings) throw Error(j.error || "Einstellungen konnten nicht geladen werden."); setSettings(j.settings); setPreview(j.preview || null); }
    catch (e) { setError((e as Error).message); }
  }
  useEffect(() => { void load(); }, []);
  async function change(key: keyof Settings, value: boolean) {
    if (!settings) return;
    const previous = settings; setSettings({ ...settings, [key]: value }); setSaving(key);
    const r = await fetch("/api/auto-messages", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ [key]: value }) });
    const j = await r.json() as { error?: string };
    if (!r.ok) { setSettings(previous); await afterSave(j.error || "Einstellung konnte nicht gespeichert werden."); }
    setSaving("");
  }
  const rows: { key: keyof Settings; icon: React.ReactNode; title: string; when: string; info: string }[] = [
    { key: "instructorDigest", icon: <Mail size={20} />, title: "Wochenhinweis an die Fahrlehrer", when: "Jeden Montag früh eine E-Mail je Fahrlehrer.", info: "Listet Fahrschüler, deren letzte Fahrstunde mindestens 14 Tage zurückliegt und die keine geplante Fahrstunde haben – mit Handynummer. Mit bestandener Praxisprüfung oder „Ausbildung abgeschlossen“ endet der Hinweis. Jeder Fahrlehrer kann ihn in seiner App unter Voreinstellungen für sich abschalten." },
    { key: "examRequestPush", icon: <Smartphone size={20} />, title: "Montags: Push-Erinnerung Prüfungsanforderung", when: "Jeden Montag um 9:00 Uhr auf den Handys aller Fahrlehrer.", info: "„Denk bitte an deine Prüfungsanforderung für in 2 Wochen“ mit Kalenderwoche und Datum. Kommt nur auf Handys an, auf denen der Fahrlehrer in der Fahrlehrer-App unter Voreinstellungen die Benachrichtigungen eingeschaltet hat." },
    { key: "doubleClassFollowUp", icon: <Bell size={20} />, title: "Doppelklassen: Nachricht an den Fahrschüler", when: "Einmalig 30 Tage nach der bestandenen Praxisprüfung der ersten Klasse.", info: "E-Mail und SMS mit Glückwunsch und der Bitte um kurze Rückmeldung, wann die weitere Klasse starten soll. Nur wenn diese Klasse noch keine Fahrstunde hat. Fälle, deren Prüfung länger als 120 Tage zurückliegt, werden nicht mehr angeschrieben. Die Liste dazu: Auswertungen → Doppelklassen." },
    { key: "deadlineReminder", icon: <Clock3 size={20} />, title: "Fristablauf: E-Mail an den Fahrschüler", when: "Einmalig 3 Monate vor Ablauf der TÜV-Frist.", info: "Die Frist ist 1 Jahr ab Antragsabgabe bzw. 1 Jahr ab bestandener Theorieprüfung. Die E-Mail erklärt in einfachen Worten, bis wann die Prüfung bestanden sein muss, und bittet um Kontakt mit Fahrlehrer oder Büro. Nicht bei abgelaufener Frist, bestandener Praxisprüfung oder abgeschlossener Ausbildung." },
  ];
  return <div className="core-content output-settings">
    <SettingsSectionHead icon={<Bell size={20} />} eyebrow="Kommunikation" title="Automatische Nachrichten" description="Diese Nachrichten gehen ohne Knopfdruck raus, sobald sie eingeschaltet sind. Ein Klick auf den Schalter wird sofort gespeichert. Jeder Versand steht im Kommunikationsverlauf des Schülers." />
    {error && <p className="record-note" role="alert">{error}</p>}
    <FeatureSwitchGrid title="Nachrichten" subtitle="Ab Werk ausgeschaltet · jeder Versand steht im Kommunikationsverlauf">{rows.map((row) => <FeatureSwitchCard key={row.key} icon={row.icon} title={row.title} where={row.when} on={settings ? Boolean(settings[row.key]) : null} disabled={Boolean(saving)} onChange={(value) => void change(row.key, value)} text={row.info} />)}</FeatureSwitchGrid>
    <InvoiceDispatchSettingsCard />
    {preview && <section className="core-card" style={{ padding: 20, marginTop: 18 }}>
      <h2>Probelauf ohne Versand · Stand {new Date(preview.today + "T12:00:00").toLocaleDateString("de-DE")}</h2>
      <p className="record-note">So sähe der nächste Lauf aus. Es wird nichts verschickt.</p>
      <h3 style={{ marginTop: 14 }}>Wochenhinweis</h3>
      {preview.digests.length ? <ul>{preview.digests.map((d) => <li key={d.staff}>{d.staff}: {d.students} Fahrschüler{d.muted ? " (in der App abgeschaltet)" : ""}</li>)}</ul> : <p className="record-note">Zurzeit kein Fahrschüler betroffen.</p>}
      <h3 style={{ marginTop: 14 }}>Doppelklassen-Nachricht</h3>
      <p className="record-note">{preview.doubleClassCases} Fahrschüler in der Doppelklassen-Liste, davon {preview.followUps.length} jetzt fällig für die Nachricht.</p>
      {preview.followUps.length > 0 && <ul>{preview.followUps.slice(0, 30).map((f) => <li key={f.studentNo}>{f.student} ({f.studentNo}): {f.passedClass} bestanden vor {f.days} Tagen, offen {f.openClasses.join(", ")} · {[f.email ? "E-Mail" : "", f.sms ? "SMS" : ""].filter(Boolean).join(" + ") || "keine Kontaktdaten"}</li>)}</ul>}
      <h3 style={{ marginTop: 14 }}>Fristablauf-E-Mail</h3>
      {preview.deadlineReminders?.length ? <><p className="record-note">{preview.deadlineReminders.length} Fahrschüler jetzt fällig (Fristablauf in höchstens 3 Monaten), davon {preview.deadlineReminders.filter((d) => !d.email).length} ohne E-Mail-Adresse.</p><ul>{preview.deadlineReminders.slice(0, 30).map((d) => <li key={d.studentNo + d.deadline}>{d.student} ({d.studentNo}): Klasse {d.classes.join(", ")} · Fristablauf {new Date(d.deadline + "T12:00:00").toLocaleDateString("de-DE")} (noch {d.daysLeft} Tage){d.email ? "" : " · keine E-Mail-Adresse"}</li>)}</ul></> : <p className="record-note">Zurzeit kein Fahrschüler betroffen.</p>}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}><button type="button" className="secondary-button" onClick={() => void load()}>Probelauf aktualisieren</button><a className="secondary-button" href="/auswertungen/listen?kind=doubleclass">Doppelklassen-Liste öffnen</a></div>
    </section>}
  </div>;
}

function SettingsView({
  staff,
  students,
  appointments,
  activities,
  vehicles,
  trips,
  templates,
  prices,
  priceError,
  logbookEnabled,
  setLogbookEnabled,
  onNewStaff,
  onEditStaff,
  onNewVehicle,
  onEditVehicle,
  afterSave,
}: {
  staff: StaffMember[];
  students: Student[];
  appointments: Appointment[];
  activities: StaffActivity[];
  vehicles: Vehicle[];
  trips: VehicleTrip[];
  templates: ActivityTemplate[];
  prices: PriceItem[];
  priceError: string;
  logbookEnabled: boolean;
  setLogbookEnabled: (value: boolean) => void;
  onNewStaff: () => void;
  onEditStaff: (item: StaffMember) => void;
  onNewVehicle: () => void;
  onEditVehicle: (item: Vehicle) => void;
  afterSave: (text: string) => Promise<void>;
}) {
  const [section, setSection] = useState<SettingsSection>("overview");
  useEffect(()=>{if(new URLSearchParams(window.location.search).get("bereich")==="auswertungen")setSection("reports");if(new URLSearchParams(window.location.search).get("bereich")==="einstellungen"&&new URLSearchParams(window.location.search).get("abschnitt")==="datev")setSection("datev");if(new URLSearchParams(window.location.search).get("bereich")==="einstellungen"&&new URLSearchParams(window.location.search).get("abschnitt")==="prices")setSection("prices")},[]);
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    if(params.get("bereich")!=="einstellungen")return;
    const section=params.get("abschnitt");
    if(section==="masterdata"||section==="team"||section==="fleet")setSection(section);
  },[]);
  const menu: Array<{
    id: SettingsSection;
    label: string;
    hint: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "overview",
      label: "Übersicht",
      hint: "Alle Bereiche",
      icon: <Settings size={18} />,
    },
    {
      id: "team",
      label: "Team",
      hint: `${staff.length} Mitarbeiter`,
      icon: <UsersRound size={18} />,
    },
    {
      id: "fleet",
      label: "Fuhrpark",
      hint: `${vehicles.length} Fahrzeuge`,
      icon: <BusFront size={18} />,
    },
    {
      id: "reports",
      label: "Auswertungen",
      hint: "Anmeldungen, Forderungen, Fahrlehrer",
      icon: <BarChart3 size={18} />,
    },
    {
      id: "outputs",
      label: "Ausdrucke & Auswertungen",
      hint: "Listen ein- oder ausblenden",
      icon: <Printer size={18} />,
    },
    {
      id: "automessages",
      label: "Automatische Nachrichten",
      hint: "Wochenhinweis Fahrlehrer, Doppelklassen",
      icon: <Bell size={18} />,
    },
    {id:"masterdata",label:"Gemeinsame Stammdaten",hint:"Firma, Standorte, Preislisten, Personal und Fuhrpark",icon:<Database size={18}/>},
    { id:"audit", label:"Änderungsprotokoll", hint:"Nachvollziehbare Bearbeitung", icon:<ClipboardCheck size={18}/> },
    {
      id: "prices",
      label: "Preise und Gebühren",
      hint: `${prices.filter((item) => item.active).length} aktive Positionen`,
      icon: <CreditCard size={18} />,
    },
    {
      id: "datev",
      label: "DATEV-Bereitschaft",
      hint: "Einrichtung und Übergabe prüfen",
      icon: <BookOpenCheck size={18} />,
    },
    {
      id: "import",
      label: "Datenimport",
      hint: "CSV und Erstbefüllung",
      icon: <Database size={18} />,
    },
    {
      id: "logbook",
      label: "Fahrtenbuch",
      hint: "Je Fahrlehrer aktivierbar",
      icon: <Route size={18} />,
    },
    {
      id: "access",
      label: "Büro-Zugänge",
      hint: "Wer die Schülerverwaltung nutzen darf",
      icon: <ShieldCheck size={18} />,
    },
    {
      id: "devices",
      label: "Fahrlehrer-Geräte",
      hint: "Fahrlehrer-App und Beleg-App",
      icon: <Smartphone size={18} />,
    },
    {
      id: "registration",
      label: "Online-Anmeldung",
      hint: "Hinweis und Mindestrate bei Ratenzahlung",
      icon: <Globe2 size={18} />,
    },
    {
      id: "calendar",
      label: "Kalender & Fahrstunden",
      hint: "Termine verschieben, Beifahrten, offene Raten",
      icon: <CalendarDays size={18} />,
    },
    {
      id: "backup",
      label: "Datensicherung",
      hint: "Nachtsicherung und Abholung durch den Büro-PC",
      icon: <HardDriveDownload size={18} />,
    },
    {
      id: "activities",
      label: "Tätigkeitsvorlagen",
      hint: `${templates.length} Vorlagen`,
      icon: <Clock3 size={18} />,
    },
  ];
  // Am PC steht links ein Menü mit allen Bereichen. Dann wäre die Übersicht doppelt –
  // deshalb öffnet dort direkt der erste Bereich, und „Übersicht“ entfällt im Menü.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1100px)");
    const first = menu.find((item) => item.id !== "overview")?.id;
    const apply = () => { if (wide.matches && first) setSection((current) => (current === "overview" ? first : current)); };
    apply();
    wide.addEventListener("change", apply);
    return () => wide.removeEventListener("change", apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Tabs
      value={section}
      onValueChange={(value) => setSection(value as SettingsSection)}
      className="core-content settings-view"
    >
      <TabsList
        variant="line"
        className="settings-tabs"
        aria-label="Einstellungsbereiche"
      >
        {menu.map((item) => (
          <TabsTrigger
            key={item.id}
            value={item.id}
            aria-label={item.label}
            title={`${item.label} · ${item.hint}`}
          >
            {item.icon}
            <span>{item.label}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="settings-workspace">
        {section === "overview" && (
          <div className="settings-overview">
            <SettingsSectionHead
              icon={<Settings size={20} />}
              eyebrow="Übersicht"
              title="Einstellungen und Verwaltung"
              description="Stammdaten, Module und Auswertungen nach Aufgabenbereichen."
            />
            <div className="settings-cards">
              <button type="button" onClick={() => window.location.assign('/rechnungsangaben')}><div className="settings-icon"><ReceiptText size={18} /></div><span><strong>Rechnungsangaben</strong><small>Steuernummer, Bankdaten und PDF-Kopf</small></span><ChevronRight size={17} /></button>
              {menu
                .filter((item) => item.id !== "overview")
                .map((item) => (
                  <button key={item.id} onClick={() => setSection(item.id)}>
                    <div className="settings-icon">{item.icon}</div>
                    <span>
                      <strong>{item.label}</strong>
                      <small>{item.hint}</small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
            </div>
          </div>
        )}
        {section === "team" && <StaffSyncCard />}
        {section === "team" && (
          <TeamView
            staff={staff}
            students={students}
            appointments={appointments}
            activities={activities}
            onNew={onNewStaff}
            onEdit={onEditStaff}
            afterSave={afterSave}
          />
        )}
        {section === "fleet" && (
          <FleetView
            vehicles={vehicles}
            trips={trips}
            staff={staff}
            logbookEnabled={logbookEnabled}
            onNew={onNewVehicle}
            onEdit={onEditVehicle}
            afterSave={afterSave}
          />
        )}
        {section === "reports" && <ReportsView staff={staff} />}
        {section === "outputs" && <OutputSettings afterSave={afterSave} />}
        {section === "automessages" && <AutoMessageSettings afterSave={afterSave} />}
        {section === "masterdata" && <SharedCoreSettings onOpenTeam={()=>setSection("team")} onOpenFleet={()=>setSection("fleet")}/>}
        {section === "audit" && <AuditLogSettings />}
        {section === "datev" && <div className="core-content settings-datev-view"><SettingsSectionHead icon={<BookOpenCheck size={20} />} eyebrow="Buchhaltung" title="DATEV-Bereitschaft" description="" /><DatevReadiness onNavigate={(tab) => { window.location.href = "/?bereich=finanzen&ansicht=" + encodeURIComponent(tab); }} /><DatevLightSettings /><ReceiptScanningSettings /></div>}
        {section === "prices" && (
          <PriceCatalog
            prices={prices}
            error={priceError}
            afterSave={afterSave}
          />
        )}
        {section === "import" && <ImportCenter afterSave={afterSave} />}
        {section === "calendar" && <CalendarSettings />}
        {section === "registration" && <RegistrationSettings />}
        {section === "logbook" && (
          <div className="core-content logbook-settings-view">
            <SettingsSectionHead
              icon={<Route size={20} />}
              eyebrow="Fahrtenbuch"
              title="Fahrtenbuch und Kilometererfassung"
              description="Aktivierung je Fahrlehrer in dessen App; zentrale Kontrolle im Fuhrpark."
            />
            <section className="core-card settings-feature-card">
              <div className="settings-feature-intro">
                <div className="settings-icon">
                  <Smartphone size={20} />
                </div>
                <div>
                  <h2>Mobile Kilometererfassung</h2>

                </div>
              </div>
              <button
                className="settings-feature-link"
                onClick={() => setSection("fleet")}
              >
                <span className="settings-feature-link-icon">
                  <Route size={18} />
                </span>
                <span>
                  <strong>Fahrtenbucheinträge verwalten</strong>
                  <small>Im Fuhrpark öffnen, prüfen und bearbeiten</small>
                </span>
                <ChevronRight size={18} />
              </button>
            </section>
          </div>
        )}
        {section === "backup" && (
          <>
            <SettingsSectionHead icon={<HardDriveDownload size={20} />} eyebrow="Sicherheit" title="Datensicherung" description="Stand der Nachtsicherung und der Abholung durch den Büro-PC." />
            <BackupStatusPanel />
          </>
        )}
        {section === "devices" && (
          <div className="core-content">
            <SettingsSectionHead
              icon={<Smartphone size={20} />}
              eyebrow="Fahrlehrer-App"
              title="Fahrlehrer-Geräte"
              description="Handys und Tablets der Fahrlehrer verbinden und die Beleg-App freigeben."
            />
            <DeviceManagement staff={staff} afterSave={afterSave} />
            <ReceiptAccessSettings />
          </div>
        )}
        {section === "access" && (
          <div className="core-content">
            <SettingsSectionHead
              icon={<ShieldCheck size={20} />}
              eyebrow="Sicherheit"
              title="Büro-Zugänge und Anmeldung"
              description="Wer die Schülerverwaltung benutzen darf, Ihr eigenes Passwort und angemeldete Geräte."
            />
            <div className="device-management">
              <OfficeUsersAdmin />
              <OfficeMyAccess />
              <OfficeDeviceConnect />
            </div>
          </div>
        )}
        {section === "activities" && (
          <div className="core-content">
            <SettingsSectionHead
              icon={<Clock3 size={20} />}
              eyebrow="Tätigkeiten"
              title="Tätigkeitsvorlagen"
              description="Zeit- und Auswertungsvorgaben werden in neue Einträge übernommen."
            />
            <details className="settings-disclosure">
              <summary>
                <span>
                  <strong>Neue Vorlage anlegen</strong>
                  <small>Formular öffnen</small>
                </span>
                <ChevronRight size={18} />
              </summary>
              <NewActivityTemplate afterSave={afterSave} />
            </details>
            <details className="settings-disclosure" open>
              <summary>
                <span>
                  <strong>Vorhandene Vorlagen</strong>
                  <small>{templates.length} Einträge</small>
                </span>
                <ChevronRight size={18} />
              </summary>
              <section className="core-card settings-list-card">
                <div className="template-table-head">
                  <span>Vorlage</span>
                  <span>Zeitvorgabe</span>
                  <span>Auswertung</span>
                  <span>Verwendung</span>
                  <span />
                </div>
                <div className="template-list">
                  {templates.map((template) => (
                    <ActivityTemplateRow
                      key={template.id}
                      template={template}
                      afterSave={afterSave}
                    />
                  ))}
                  {!templates.length && (
                    <Empty
                      icon={<Settings />}
                      text="Noch keine Tätigkeitsvorlagen vorhanden"
                    />
                  )}
                </div>
              </section>
            </details>
          </div>
        )}
      </div>
    </Tabs>
  );
}

function PriceCatalog({
  prices,
  error,
  afterSave,
}: {
  prices: PriceItem[];
  error: string;
  afterSave: (text: string) => Promise<void>;
}) {
  const versions = Array.from(
    new Map(
      prices.filter(item=>!item.profile.startsWith("Zusatzleistungen")).map((item) => [
        item.effectiveFrom,
        { effectiveFrom: item.effectiveFrom, source: item.source },
      ]),
    ).values(),
  ).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const [version, setVersion] = useState(versions[0]?.effectiveFrom || "");
  const profiles = [...priceClasses,...priceVariants,...displaySpecialProfiles(prices,version)];
  const [profile, setProfile] = useState("B");
  const [newCharge, setNewCharge] = useState({
    description: "",
    gross: "",
    taxRate: 19,
  });
  const [creatingCharge, setCreatingCharge] = useState(false);
  const [createError, setCreateError] = useState("");
  const [newList, setNewList] = useState({
    source: "FTG Preisliste 2026",
    effectiveFrom: "2026-10-01",
  });
  const [creatingList, setCreatingList] = useState(false);
  useEffect(() => {
    if (!version && versions[0]) setVersion(versions[0].effectiveFrom);
  }, [version, versions]);
  const selectedRows = prices.filter(
    (item) => item.profile === profile && item.effectiveFrom === version,
  );
  const selected = selectedRows.filter(
    (item) =>
      item.category !== "sonderfahrt" ||
      !selectedRows.some((candidate) => candidate.category === "ueberland"),
  );
  async function createPriceList() {
    setCreatingList(true);
    setCreateError("");
    const response = await fetch("/api/prices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "clone", ...newList }),
    });
    const result = (await response.json()) as { error?: string };
    setCreatingList(false);
    if (!response.ok)
      return setCreateError(
        result.error ?? "Preisliste konnte nicht angelegt werden.",
      );
    setVersion(newList.effectiveFrom);
    await afterSave(
      `${newList.source} wurde angelegt. Die Preise können jetzt angepasst werden.`,
    );
  }
  async function createStartCharge() {
    setCreatingCharge(true);
    setCreateError("");
    const amount = Number(newCharge.gross.replace(",", "."));
    const response = await fetch("/api/prices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        profile,
        description: newCharge.description,
        grossAmountCents: Math.round(
          (Number.isFinite(amount) ? amount : 0) * 100,
        ),
        taxRate: newCharge.taxRate,
      }),
    });
    const result = (await response.json()) as { error?: string };
    setCreatingCharge(false);
    if (!response.ok)
      return setCreateError(
        result.error ?? "Startkostenposition konnte nicht angelegt werden.",
      );
    const description = newCharge.description;
    setNewCharge({ description: "", gross: "", taxRate: 19 });
    await afterSave(
      `${description} wurde als Startkostenposition für Profil ${profile} angelegt.`,
    );
  }
  return (
    <div className="core-content">
      <SettingsSectionHead
        icon={<CreditCard size={20} />}
        eyebrow="Preise"
        title="Preisaushang und Gebühren"
        description="Brutto-Endpreise, Steuersätze und automatische Startkosten verwalten."
        action={
          <div className="settings-heading-actions">
            <label className="settings-heading-field">
              Preisliste
              <SearchableSelect
                className="form-control"
                value={version}
                onChange={(event) => {
                  setVersion(event.target.value);
                  setProfile("B");
                }}
              >
                {versions.map((item) => (
                  <option key={item.effectiveFrom} value={item.effectiveFrom}>
                    {item.source} · ab{" "}
                    {new Date(
                      `${item.effectiveFrom}T12:00:00`,
                    ).toLocaleDateString("de-DE")}
                  </option>
                ))}
              </SearchableSelect>
            </label>
            <label className="settings-heading-field">
              Klasse / Schulung
              <SearchableSelect
                className="form-control"
                value={profile}
                onChange={(event) => setProfile(event.target.value)}
                disabled={!profiles.length}
              >
                {profiles.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </SearchableSelect>
            </label>
          </div>
        }
      />
      <CustomServiceCatalog prices={prices} afterSave={afterSave}/>
      <section className="core-card price-catalog">
        <div className="price-sources">
          <span className={error ? "source-error" : "source-active"}>
            {error ? <CircleAlert size={15} /> : <CheckCircle2 size={15} />}
            {error
              ? "FTG Preisliste · Ladefehler"
              : "FTG Preiskatalog"}
          </span>
          <span>
            <CheckCircle2 size={15} />
            TÜV 2024 · als Fremdgebühr buchbar
          </span>
          <span>
            <FileCheck2 size={15} />
            AZAV-Maßnahmen · Förderübersicht
          </span>
        </div>
        {error && (
          <div className="core-message core-message-error">
            <CircleAlert size={17} />
            {error}
          </div>
        )}
        <details className="settings-disclosure start-cost-disclosure">
          <summary>
            <span>
              <strong>Neue Preisliste anlegen</strong>
              <small>
                Bestehende Preise kopieren und ab einem Stichtag ändern
              </small>
            </span>
            <Plus size={18} />
          </summary>
          <div className="start-cost-create">
            <Field
              label="Bezeichnung"
              value={newList.source}
              set={(value) => setNewList({ ...newList, source: value })}
            />
            <label className="field-label">
              Gültig ab
              <input
                className="form-control"
                type="date"
                value={newList.effectiveFrom}
                onChange={(event) =>
                  setNewList({ ...newList, effectiveFrom: event.target.value })
                }
              />
            </label>
            <button
              className="primary-button"
              disabled={
                creatingList || !newList.source.trim() || !newList.effectiveFrom
              }
              onClick={() => void createPriceList()}
            >
              <Plus size={16} />
              {creatingList ? "Wird angelegt …" : "Preisliste kopieren"}
            </button>
          </div>
        </details>
        <details className="settings-disclosure start-cost-disclosure">
          <summary>
            <span>
              <strong>Weitere Startkosten anlegen</strong>
              <small>Automatisch bei der Schüleraufnahme buchen</small>
            </span>
            <Plus size={18} />
          </summary>
          <div className="start-cost-create">
            <Field
              label="Bezeichnung"
              value={newCharge.description}
              set={(value) =>
                setNewCharge({ ...newCharge, description: value })
              }
            />
            <Field
              label="Bruttopreis in EUR"
              value={newCharge.gross}
              set={(value) => setNewCharge({ ...newCharge, gross: value })}
            />
            <label className="field-label">
              Umsatzsteuer
              <SearchableSelect
                className="form-control"
                value={newCharge.taxRate}
                onChange={(event) =>
                  setNewCharge({
                    ...newCharge,
                    taxRate: Number(event.target.value),
                  })
                }
              >
                <option value={19}>19 %</option>
                <option value={7}>7 %</option>
                <option value={0}>0 %</option>
              </SearchableSelect>
            </label>
            <button
              className="primary-button"
              disabled={creatingCharge || !newCharge.description.trim()}
              onClick={() => void createStartCharge()}
            >
              <Plus size={16} />
              {creatingCharge ? "Wird angelegt …" : "Startkosten anlegen"}
            </button>
            {createError && (
              <small className="template-error">{createError}</small>
            )}
          </div>
        </details>
        <PriceCombination prices={prices} version={version} afterSave={afterSave} onSelect={setProfile}/>
        <StatutoryPrices prices={prices} version={version} profile={profile} afterSave={afterSave}/>
        {selected.filter(p=>p.category.startsWith('aufnahme_')).map(item=><PriceRow key={item.id+'-'+item.updatedAt} item={item} afterSave={afterSave}/>)}
      </section>
      <TuevFeeCatalog />
      <AzavCatalog />
    </div>
  );
}

function TuevFeeCatalog() {
  const moneyValue = (cents?: number) =>
    cents === undefined
      ? "-"
      : (cents / 100).toLocaleString("de-DE", {
          style: "currency",
          currency: "EUR",
        });
  return (
    <section className="core-card tuev-fee-catalog">
      <div className="azav-catalog-head">
        <div>
          <span>Externe Prüfgebühren</span>
          <h3>TÜV-Gebührenliste</h3>

        </div>
        <ReceiptText size={24} />
      </div>
      <details className="settings-disclosure azav-catalog-group" open>
        <summary>
          <span>
            <strong>Fahrerlaubnisklassen</strong>
            <small>{tuevClassFeeRows.length} Klassen und Varianten</small>
          </span>
          <ChevronRight size={18} />
        </summary>
        <div className="tuev-catalog-table-wrap">
          <div className="tuev-catalog-row tuev-catalog-row-head">
            <span>Klasse</span>
            <span>Theorie</span>
            <span>Praxis</span>
            <span>Wiederholung Prüfungsfahrt</span>
            <span>Abfahrtkontrolle</span>
            <span>Verbinden / Trennen</span>
          </div>
          {tuevClassFeeRows.map((row) => (
            <div className="tuev-catalog-row" key={row.licenseClass}>
              <strong>{row.licenseClass}</strong>
              <span>{moneyValue(row.theoryCents)}</span>
              <span>{moneyValue(row.practiceCents)}</span>
              <span>{moneyValue(row.repeatDriveCents)}</span>
              <span>{moneyValue(row.repeatInspectionCents)}</span>
              <span>{moneyValue(row.repeatCouplingCents)}</span>
            </div>
          ))}
        </div>
      </details>
      <details className="settings-disclosure azav-catalog-group">
        <summary>
          <span>
            <strong>Zusätzliche Prüfungen und Gebühren</strong>
            <small>{tuevAdditionalFees.length} weitere Positionen</small>
          </span>
          <ChevronRight size={18} />
        </summary>
        <div className="tuev-additional-list">
          {tuevAdditionalFees.map((fee) => (
            <div key={fee.id}>
              <span>{fee.description}</span>
              <strong>{moneyValue(fee.grossAmountCents)}</strong>
            </div>
          ))}
        </div>
      </details>
      <div className="price-note">
        <CircleAlert size={17} />
        <span>
          Quelle: {tuevFeeSource}, Stand{" "}
          {new Date(`${tuevFeeEffectiveFrom}T12:00:00`).toLocaleDateString(
            "de-DE",
          )}
          . Endpreise inklusive Mehrwertsteuer laut Gebührenblatt. Keine
          automatische Buchung bei Prüfungen.
        </span>
      </div>
    </section>
  );
}

function AzavCatalog() {
  return (
    <section className="core-card azav-catalog">
      <div className="azav-catalog-head">
        <div>
          <span>Förderabrechnung</span>
          <h3>AZAV-Maßnahmen der Agentur für Arbeit</h3>

        </div>
        <FileCheck2 size={24} />
      </div>
      {(["gueterverkehr", "personenverkehr"] as AzavTransportType[]).map(
        (transportType) => (
          <details
            className="settings-disclosure azav-catalog-group"
            open
            key={transportType}
          >
            <summary>
              <span>
                <strong>
                  {transportType === "gueterverkehr"
                    ? "Güterverkehr"
                    : "Personenverkehr"}
                </strong>
                <small>
                  {
                    azavMeasures.filter(
                      (measure) => measure.transportType === transportType,
                    ).length
                  }{" "}
                  auswählbare Positionen
                </small>
              </span>
              <ChevronRight size={18} />
            </summary>
            <div className="azav-catalog-table">
              <div className="azav-catalog-row azav-catalog-row-head">
                <span>Kostenstelle</span>
                <span>Maßnahme</span>
                <span>Unterricht</span>
                <span>Gesamtkosten</span>
                <span>Kostensatz</span>
              </div>
              {azavMeasures
                .filter((measure) => measure.transportType === transportType)
                .map((measure) => (
                  <div className="azav-catalog-row" key={measure.id}>
                    <span>
                      <strong>{measure.classification}</strong>
                      <small>{measure.id}</small>
                    </span>
                    <span>
                      <strong>{measure.title}</strong>
                      <small>{measure.kind}</small>
                    </span>
                    <span>
                      <strong>{measure.instructionHours} Std.</strong>
                      <small>
                        {measure.practicalHours
                          ? `${measure.practicalHours} Std. Lernphase`
                          : "keine Lernphase"}
                      </small>
                    </span>
                    <strong>
                      {(measure.totalCostCents / 100).toLocaleString("de-DE", {
                        style: "currency",
                        currency: "EUR",
                      })}
                    </strong>
                    <strong>
                      {(measure.hourlyRateCents / 100).toLocaleString("de-DE", {
                        style: "currency",
                        currency: "EUR",
                      })}
                    </strong>
                  </div>
                ))}
            </div>
          </details>
        ),
      )}
      <div className="price-note">
        <CircleAlert size={17} />
        <span>
          Quelle: Zertifikatsanlage AZAV-FbW-10660-2185 bis
          AZAV-FbW-10660-2190.10, gültig vom 12.12.2025 bis 11.12.2028.
        </span>
      </div>
    </section>
  );
}

function PriceRow({
  item,
  afterSave,
}: {
  item: PriceItem;
  afterSave: (text: string) => Promise<void>;
}) {
  const [gross, setGross] = useState(
    (item.grossAmountCents / 100).toFixed(2).replace(".", ","),
  );
  const [taxRate, setTaxRate] = useState(item.taxRate);
  const [active, setActive] = useState(item.active);
  const [bookOnEnrollment, setBookOnEnrollment] = useState(
    item.bookOnEnrollment,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setSaving(true);
    setError("");
    const amount = Number(gross.replace(",", "."));
    const response = await fetch("/api/prices", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        grossAmountCents: Math.round(amount * 100),
        taxRate,
        active,
        bookOnEnrollment,
      }),
    });
    const result = (await response.json()) as { error?: string };
    setSaving(false);
    if (!response.ok)
      setError(result.error ?? "Preis konnte nicht gespeichert werden.");
    else
      await afterSave(
        `${item.description} für Profil ${item.profile} wurde aktualisiert.`,
      );
  }
  return (
    <div className="price-row">
      <div>
        <strong>{item.description}</strong>
        <span>
          {item.source} · gültig ab{" "}
          {new Date(`${item.effectiveFrom}T12:00:00`).toLocaleDateString(
            "de-DE",
          )}
        </span>
      </div>
      <label>
        <span>Brutto €</span>
        <input
          className="form-control"
          inputMode="decimal"
          value={gross}
          onChange={(event) => setGross(event.target.value)}
        />
      </label>
      <label>
        <span>USt.</span>
        <SearchableSelect
          className="form-control"
          value={taxRate}
          onChange={(event) => setTaxRate(Number(event.target.value))}
        >
          <option value={19}>19 %</option>
          <option value={7}>7 %</option>
          <option value={0}>0 %</option>
        </SearchableSelect>
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={bookOnEnrollment}
          onChange={(event) => setBookOnEnrollment(event.target.checked)}
        />
        <span>Automatisch</span>
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={active}
          onChange={(event) => setActive(event.target.checked)}
        />
        <span>Verwenden</span>
      </label>
      <button
        className="secondary-button"
        disabled={saving || !Number.isFinite(Number(gross.replace(",", ".")))}
        onClick={() => void save()}
      >
        {saving ? "Speichert …" : "Speichern"}
      </button>
      {error && <small className="template-error">{error}</small>}
    </div>
  );
}

type ImportTarget =
  | "ignore"
  | "firstName"
  | "lastName"
  | "birthDate"
  | "email"
  | "phone"
  | "street"
  | "houseNo"
  | "postalCode"
  | "city"
  | "branch"
  | "licenseClasses"
  | "status"
  | "studentNo";
type ImportAnalysisRow = {
  rowNumber: number;
  status: "ready" | "duplicate" | "invalid";
  message: string;
  sourceKey: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  licenseClasses: string[];
};
type ImportAnalysis = {
  total: number;
  ready: number;
  duplicates: number;
  invalid: number;
  rows: ImportAnalysisRow[];
};
type ImportResult = {
  runId?: string;
  created: number;
  duplicates: number;
  invalid: number;
  messages: string[];
  analysis?: ImportAnalysis;
};
type ImportRun = {
  id: string;
  source: string;
  fileName: string;
  status: string;
  totalRows: number;
  createdCount: number;
  duplicateCount: number;
  invalidCount: number;
  rolledBackCount: number;
  createdAt: string;
  rolledBackAt: string;
};
const importFields: {
  value: ImportTarget;
  label: string;
  required?: boolean;
}[] = [
  { value: "ignore", label: "Nicht übernehmen" },
  { value: "firstName", label: "Vorname", required: true },
  { value: "lastName", label: "Nachname", required: true },
  { value: "birthDate", label: "Geburtsdatum" },
  { value: "email", label: "E-Mail" },
  { value: "phone", label: "Telefon / Mobil" },
  { value: "street", label: "Straße" },
  { value: "houseNo", label: "Hausnummer" },
  { value: "postalCode", label: "Postleitzahl" },
  { value: "city", label: "Ort" },
  { value: "branch", label: "Standort" },
  { value: "licenseClasses", label: "Fahrerlaubnisklasse(n)" },
  { value: "status", label: "Aktenstatus" },
  { value: "studentNo", label: "Bisherige Fahrschülernummer" },
];

function normalizeHeader(value: string) {
  return value
    .toLowerCase()
    .replace(/[ä]/g, "ae")
    .replace(/[ö]/g, "oe")
    .replace(/[ü]/g, "ue")
    .replace(/[ß]/g, "ss")
    .replace(/[^a-z0-9]/g, "");
}
function guessImportField(header: string): ImportTarget {
  const key = normalizeHeader(header);
  const aliases: Record<Exclude<ImportTarget, "ignore">, string[]> = {
    firstName: ["vorname", "firstname"],
    lastName: ["nachname", "name", "lastname", "familienname"],
    birthDate: ["geburtsdatum", "gebdatum", "birthdate"],
    email: ["email", "mail"],
    phone: ["telefon", "mobil", "handy", "phone"],
    street: ["strasse", "street"],
    houseNo: ["hausnummer", "hausnr", "hnr"],
    postalCode: ["plz", "postleitzahl", "zipcode"],
    city: ["ort", "wohnort", "stadt", "city"],
    branch: ["standort", "filiale", "zweigstelle"],
    licenseClasses: [
      "klasse",
      "klassen",
      "fahrerlaubnisklasse",
      "fahrerlaubnisklassen",
      "fuehrerscheinklasse",
    ],
    status: ["status", "aktenstatus"],
    studentNo: [
      "fahrschuelernummer",
      "schuelernummer",
      "kundennummer",
      "nummer",
    ],
  };
  return (
    (Object.entries(aliases).find(([, values]) => values.includes(key))?.[0] as
      | ImportTarget
      | undefined) ?? "ignore"
  );
}
function parseCsv(text: string) {
  const sample = text.split(/\r?\n/).slice(0, 5).join("\n");
  const delimiter = [";", ",", "\t"].sort(
    (a, b) => sample.split(b).length - sample.split(a).length,
  )[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return { delimiter, rows };
}

function parseImportFile(fileName: string, text: string) {
  if (fileName.toLowerCase().endsWith(".json")) {
    const value = JSON.parse(text) as unknown;
    if (
      !Array.isArray(value) ||
      !value.every(
        (item) => item && typeof item === "object" && !Array.isArray(item),
      )
    ) {
      throw new Error(
        "Die JSON-Datei muss eine Liste von Datensätzen enthalten.",
      );
    }
    const objects = value as Record<string, unknown>[];
    const headers = [...new Set(objects.flatMap((item) => Object.keys(item)))];
    const rows = objects.map((item) =>
      headers.map((header) => {
        const cell = item[header];
        if (Array.isArray(cell)) return cell.join(", ");
        return cell === null || cell === undefined ? "" : String(cell);
      }),
    );
    return { rows: [headers, ...rows] };
  }
  return parseCsv(text.replace(/^\uFEFF/, ""));
}

/** Liest CSV/TSV/TXT/JSON (UTF-8 oder Windows-1252, z. B. aus Fahrschuloffice) sowie Excel (.xlsx). */
async function readImportFile(file: File): Promise<{ rows: string[][] }> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xls")) throw new Error("Alte Excel-Dateien (.xls) bitte in Excel als .xlsx oder als CSV speichern und erneut auswählen.");
  if (name.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    const sheet = await readSheet(file);
    const cell = (value: unknown) => value instanceof Date ? value.toLocaleDateString("de-DE", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }) : value === null || value === undefined ? "" : String(value).trim();
    const rows = (sheet as unknown[][]).map((row) => row.map(cell)).filter((row) => row.some(Boolean));
    if (!rows.length) throw new Error("Die Excel-Datei enthält keine auswertbaren Datenzeilen.");
    return { rows };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { text = new TextDecoder("windows-1252").decode(bytes); }
  return parseImportFile(file.name, text);
}

function ImportCenter({
  afterSave,
}: {
  afterSave: (text: string) => Promise<void>;
}) {
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ImportTarget[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [runs, setRuns] = useState<ImportRun[]>([]);

  async function loadRuns() {
    try {
      const response = await fetch("/api/import/students", {
        cache: "no-store",
      });
      const data = (await response.json()) as { runs?: ImportRun[] };
      setRuns(data.runs ?? []);
    } catch {
      setRuns([]);
    }
  }
  useEffect(() => {
    let active = true;
    fetch("/api/import/students", { cache: "no-store" })
      .then((response) => response.json() as Promise<{ runs?: ImportRun[] }>)
      .then((data) => {
        if (active) setRuns(data.runs ?? []);
      })
      .catch(() => {
        if (active) setRuns([]);
      });
    return () => {
      active = false;
    };
  }, []);

  async function chooseFile(file?: File) {
    if (!file) return;
    setError("");
    setResult(null);
    setAnalysis(null);
    setConfirmed(false);
    if (!/\.(csv|txt|tsv|json|xlsx|xls)$/i.test(file.name)) {
      setError("Bitte eine Excel- (.xlsx), CSV-, TSV-, TXT- oder JSON-Datei auswählen.");
      return;
    }
    try {
      const parsed = await readImportFile(file);
      if (parsed.rows.length < 2) {
        setError("Die Datei enthält keine auswertbaren Datenzeilen.");
        return;
      }
      const [head, ...body] = parsed.rows;
      const width = head.length;
      setFileName(file.name);
      setHeaders(head);
      setRows(
        body
          .filter((entry) => entry.some(Boolean))
          .map((entry) =>
            [
              ...entry,
              ...Array(Math.max(0, width - entry.length)).fill(""),
            ].slice(0, width),
          ),
      );
      setMapping(head.map(guessImportField));
    } catch (fileError) {
      setError(
        fileError instanceof Error
          ? fileError.message
          : "Die Datei konnte nicht gelesen werden.",
      );
    }
  }
  const requiredReady =
    mapping.includes("firstName") && mapping.includes("lastName");
  const duplicateMappings = mapping.filter(
    (value, index) => value !== "ignore" && mapping.indexOf(value) !== index,
  );

  function mappedRecords() {
    return rows.map((row) =>
      Object.fromEntries(
        row
          .map((value, index) => [mapping[index], value])
          .filter(([key]) => key !== "ignore"),
      ),
    );
  }

  async function previewImport() {
    if (!requiredReady || duplicateMappings.length) return;
    setImporting(true);
    setError("");
    setResult(null);
    setConfirmed(false);
    try {
      const response = await fetch("/api/import/students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "preview",
          source: "FAHRSCHULOFFICE",
          fileName,
          records: mappedRecords(),
        }),
      });
      const data = (await response.json()) as {
        analysis?: ImportAnalysis;
        error?: string;
      };
      if (!response.ok || !data.analysis)
        setError(
          data.error ?? "Der Testlauf konnte nicht durchgeführt werden.",
        );
      else setAnalysis(data.analysis);
    } catch {
      setError(
        "Der Testlauf konnte nicht durchgeführt werden. Bitte erneut versuchen.",
      );
    } finally {
      setImporting(false);
    }
  }

  async function startImport() {
    if (!analysis || !confirmed) return;
    setImporting(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/import/students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "commit",
          confirmed: true,
          source: "FAHRSCHULOFFICE",
          fileName,
          records: mappedRecords(),
        }),
      });
      const data = (await response.json()) as ImportResult & { error?: string };
      if (!response.ok)
        setError(data.error ?? "Der Import konnte nicht durchgeführt werden.");
      else {
        setResult(data);
        setAnalysis(data.analysis ?? analysis);
        setConfirmed(false);
        await loadRuns();
        await afterSave(
          `${data.created} Fahrschüler wurden importiert. ${data.duplicates} Dubletten wurden ausgelassen.`,
        );
      }
    } catch {
      setError(
        "Der Import konnte nicht durchgeführt werden. Bitte erneut versuchen.",
      );
    } finally {
      setImporting(false);
    }
  }

  async function rollbackImport(id: string) {
    setImporting(true);
    setError("");
    try {
      const response = await fetch(`/api/import/runs/${id}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as {
        removed?: number;
        skipped?: number;
        error?: string;
      };
      if (!response.ok)
        setError(
          data.error ?? "Der Import konnte nicht zurückgenommen werden.",
        );
      else {
        await loadRuns();
        await afterSave(
          `${data.removed ?? 0} unveränderte Datensätze wurden entfernt.${data.skipped ? ` ${data.skipped} geänderte Akten blieben erhalten.` : ""}`,
        );
      }
    } catch {
      setError("Der Import konnte nicht zurückgenommen werden.");
    } finally {
      setImporting(false);
    }
  }

  function updateMapping(index: number, value: ImportTarget) {
    setMapping(
      mapping.map((current, itemIndex) =>
        itemIndex === index ? value : current,
      ),
    );
    setAnalysis(null);
    setResult(null);
    setConfirmed(false);
  }

  return (
    <div className="core-content">
      <SettingsSectionHead
        icon={<Database size={20} />}
        eyebrow="Datenimport"
        title="Datenimport und Erstbefüllung"
        description="Exportdatei prüfen, Spalten zuordnen und erst nach einem Testlauf kontrolliert übernehmen."
        action={<span className="import-source">Für Fahrschuloffice-Export (Excel/CSV)</span>}
        className="import-section-heading"
      />
      <FullExportImport afterSave={afterSave} />
      <section className="core-card import-center"><p><strong>TÜV-Fristabläufe aus Fahrschuloffice</strong> – Liste „Ausbildungsstände“ als CSV übernehmen; daraus wird je Klasse die Antragsabgabe berechnet. <a className="secondary-button" href="/einstellungen/fristablauf">Fristabläufe übernehmen</a></p></section>
      <section className="core-card import-center">
        {!headers.length ? (
          <label className="import-drop">
            <Upload size={28} />
            <strong>Exportdatei auswählen</strong>
            <span>
              CSV, TSV, TXT oder JSON · beim Auswählen werden noch keine Daten
              gespeichert.
            </span>
            <input
              type="file"
              accept=".csv,.tsv,.txt,.json,.xlsx,.xls,text/csv,text/tab-separated-values,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(event) => void chooseFile(event.target.files?.[0])}
            />
          </label>
        ) : (
          <>
            <div className="import-file">
              <FileSpreadsheet size={22} />
              <div>
                <strong>{fileName}</strong>
                <span>
                  {rows.length} Datenzeilen · {headers.length} erkannte Spalten
                </span>
              </div>
              <label className="secondary-button">
                Andere Datei
                <input
                  type="file"
                  accept=".csv,.tsv,.txt,.json,.xlsx,.xls,text/csv,text/tab-separated-values,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(event) => void chooseFile(event.target.files?.[0])}
                />
              </label>
            </div>
            <div className="import-steps">
              <strong>1. Spalten zuordnen</strong>
              <ArrowRight size={15} />
              <span className={analysis ? "is-complete" : ""}>
                2. Testlauf prüfen
              </span>
              <ArrowRight size={15} />
              <span className={result ? "is-complete" : ""}>
                3. Übernahme freigeben
              </span>
            </div>
            <div className="import-mapping">
              {headers.map((header, index) => (
                <label key={`${header}-${index}`}>
                  <span>{header || `Spalte ${index + 1}`}</span>
                  <SearchableSelect
                    className="form-control"
                    value={mapping[index]}
                    onChange={(event) =>
                      updateMapping(index, event.target.value as ImportTarget)
                    }
                  >
                    {importFields.map((field) => (
                      <option key={field.value} value={field.value}>
                        {field.label}
                        {field.required ? " *" : ""}
                      </option>
                    ))}
                  </SearchableSelect>
                  <small>{rows[0]?.[index] || "Keine Beispieldaten"}</small>
                </label>
              ))}
            </div>
            {!requiredReady && (
              <div className="import-warning">
                <CircleAlert size={18} />
                <span>
                  Vorname und Nachname müssen jeweils einer Spalte zugeordnet
                  werden.
                </span>
              </div>
            )}
            {!!duplicateMappings.length && (
              <div className="import-warning">
                <CircleAlert size={18} />
                <span>Jedes Zielfeld darf nur einmal verwendet werden.</span>
              </div>
            )}
            <div className="import-preview">
              <div>
                <strong>Vorschau</strong>
                <span>
                  Die ersten drei Datensätze nach der aktuellen Zuordnung
                </span>
              </div>
              <div className="import-preview-grid">
                {rows.slice(0, 3).map((row, rowIndex) => (
                  <div key={rowIndex}>
                    <strong>
                      {row[mapping.indexOf("lastName")] || "Nachname fehlt"},{" "}
                      {row[mapping.indexOf("firstName")] || "Vorname fehlt"}
                    </strong>
                    <span>
                      {[
                        row[mapping.indexOf("birthDate")],
                        row[mapping.indexOf("licenseClasses")],
                        row[mapping.indexOf("branch")],
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Keine weiteren Angaben zugeordnet"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="import-actions">
              <button
                className="primary-button"
                disabled={
                  !requiredReady || !!duplicateMappings.length || importing
                }
                onClick={() => void previewImport()}
              >
                <RefreshCw size={17} />
                {importing ? "Prüfung läuft …" : "Testlauf starten"}
              </button>
              <span>
                Dubletten werden nur bei gleichem Vor- und Nachnamen sowie
                Geburtsdatum erkannt. Gleiche E-Mail-Adressen sind erlaubt.
              </span>
            </div>
            {analysis && (
              <div className="import-analysis">
                <div className="import-analysis-grid">
                  <div>
                    <strong>{analysis.total}</strong>
                    <span>geprüft</span>
                  </div>
                  <div className="is-ready">
                    <strong>{analysis.ready}</strong>
                    <span>bereit</span>
                  </div>
                  <div className="is-duplicate">
                    <strong>{analysis.duplicates}</strong>
                    <span>Dubletten</span>
                  </div>
                  <div className="is-invalid">
                    <strong>{analysis.invalid}</strong>
                    <span>fehlerhaft</span>
                  </div>
                </div>
                <div className="import-analysis-list">
                  <div className="import-analysis-head">
                    <span>Zeile</span>
                    <span>Fahrschüler</span>
                    <span>Klasse(n)</span>
                    <span>Prüfergebnis</span>
                  </div>
                  {analysis.rows.slice(0, 10).map((row) => (
                    <div
                      className="import-analysis-row"
                      key={`${row.rowNumber}-${row.firstName}-${row.lastName}`}
                    >
                      <span>{row.rowNumber}</span>
                      <strong>
                        {row.lastName}, {row.firstName}
                      </strong>
                      <span>{row.licenseClasses.join(", ") || "–"}</span>
                      <span
                        className={`import-status import-status-${row.status}`}
                      >
                        {row.message}
                      </span>
                    </div>
                  ))}
                  {analysis.rows.length > 10 && (
                    <small>
                      Weitere {analysis.rows.length - 10} Zeilen sind im
                      Protokoll des Importlaufs enthalten.
                    </small>
                  )}
                </div>
                {!result && (
                  <>
                    <label className="import-confirm">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(event) => setConfirmed(event.target.checked)}
                      />
                      <span>
                        Ich habe Testlauf und Zuordnung geprüft. Nur als
                        „bereit“ markierte Datensätze sollen übernommen werden.
                      </span>
                    </label>
                    <div className="import-actions">
                      <button
                        className="primary-button"
                        disabled={!confirmed || importing || !analysis.ready}
                        onClick={() => void startImport()}
                      >
                        <Database size={17} />
                        {importing
                          ? "Import läuft …"
                          : `${analysis.ready} Datensätze übernehmen`}
                      </button>
                      <span>Bestehende Akten werden nicht überschrieben.</span>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
        {error && (
          <div className="core-message core-message-error">{error}</div>
        )}
        {result && (
          <div className="import-result">
            <CheckCircle2 size={20} />
            <div>
              <strong>Import abgeschlossen</strong>
              <span>
                {result.created} angelegt · {result.duplicates} Dubletten ·{" "}
                {result.invalid} fehlerhafte Zeilen
              </span>
              {result.messages.slice(0, 4).map((message) => (
                <small key={message}>{message}</small>
              ))}
            </div>
          </div>
        )}
      </section>
      <ImportVerification/>
      <section className="core-card import-history">
        <div className="import-history-head">
          <div>
            <strong>Importprotokolle</strong>
            <span>
              Die letzten Übernahmen mit Ergebnis und sicherer Rücknahme.
            </span>
          </div>
          <button
            className="icon-button"
            title="Protokolle aktualisieren"
            onClick={() => void loadRuns()}
          >
            <RefreshCw size={18} />
          </button>
        </div>
        {!runs.length ? (
          <div className="core-empty">
            <Database size={24} />
            <span>Noch keine Importläufe vorhanden.</span>
          </div>
        ) : (
          runs.map((run) => (
            <div className="import-run-row" key={run.id}>
              <div>
                <strong>{run.fileName || run.source}</strong>
                <span>
                  {new Date(run.createdAt).toLocaleString("de-DE")} ·{" "}
                  {run.totalRows} geprüft
                </span>
              </div>
              <div className="import-run-counts">
                <span>{run.createdCount} übernommen</span>
                <span>{run.duplicateCount} Dubletten</span>
                <span>{run.invalidCount} fehlerhaft</span>
              </div>
              {run.status === "rolled_back" ? (
                <span className="import-run-rolled-back">
                  Zurückgenommen · {run.rolledBackCount} entfernt
                </span>
              ) : (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      className="icon-button icon-button-danger"
                      title="Import zurücknehmen"
                      disabled={importing}
                    >
                      <Trash2 size={17} />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Import zurücknehmen?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Nur unveränderte, durch diesen Import neu angelegte
                        Fahrschülerakten werden entfernt. Bereits bearbeitete
                        Akten bleiben zur Sicherheit erhalten.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => void rollbackImport(run.id)}
                      >
                        Import zurücknehmen
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function NewActivityTemplate({
  afterSave,
}: {
  afterSave: (text: string) => Promise<void>;
}) {
  const initial = {
    name: "",
    defaultStartTime: "08:00",
    defaultEndTime: "09:00",
    allDay: false,
    isPaid: true,
    requiresProof: false,
    isPrivate: false,
  };
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/activity-templates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok)
        setError(result.error ?? "Vorlage konnte nicht gespeichert werden.");
      else {
        const name = form.name;
        setForm(initial);
        await afterSave(`Vorlage „${name}“ wurde angelegt.`);
      }
    } catch {
      setError(
        "Vorlage konnte nicht gespeichert werden. Bitte erneut versuchen.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="core-card template-create">
      <div>
        <strong>Neue Vorlage anlegen</strong>
        <span>
          Eigene Tätigkeiten mit festen Zeit- und Auswertungsvorgaben ergänzen.
        </span>
      </div>
      <label className="field-label">
        Bezeichnung
        <input
          className="form-control"
          placeholder="z. B. Teammeeting"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </label>
      <div className="template-times">
        <label className="check-label">
          <input
            type="checkbox"
            checked={form.allDay}
            onChange={(event) =>
              setForm({ ...form, allDay: event.target.checked })
            }
          />
          <span>Ganztägig</span>
        </label>
        {!form.allDay && (
          <div>
            <input
              aria-label="Standardbeginn"
              className="form-control"
              type="time"
              step={900}
              value={form.defaultStartTime}
              onChange={(event) =>
                setForm({ ...form, defaultStartTime: event.target.value })
              }
            />
            <span>bis</span>
            <input
              aria-label="Standardende"
              className="form-control"
              type="time"
              step={900}
              value={form.defaultEndTime}
              onChange={(event) =>
                setForm({ ...form, defaultEndTime: event.target.value })
              }
            />
          </div>
        )}
      </div>
      <ActivityFlags
        value={form}
        setValue={(next) => setForm({ ...form, ...next })}
      />
      <button
        className="primary-button"
        disabled={saving || !form.name.trim()}
        onClick={() => void save()}
      >
        <Plus size={16} />
        {saving ? "Speichert …" : "Vorlage anlegen"}
      </button>
      {error && <div className="core-message core-message-error">{error}</div>}
    </section>
  );
}

function ActivityTemplateRow({
  template,
  afterSave,
}: {
  template: ActivityTemplate;
  afterSave: (text: string) => Promise<void>;
}) {
  const [form, setForm] = useState(template);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setForm(template), [template]);
  async function save() {
    setSaving(true);
    setError("");
    const response = await fetch(`/api/activity-templates/${form.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
    const result = (await response.json()) as { error?: string };
    setSaving(false);
    if (!response.ok) setError(result.error ?? "Speichern nicht möglich.");
    else await afterSave(`Vorlage „${form.name}“ wurde aktualisiert.`);
  }
  return (
    <div className="template-row">
      <label className="field-label">
        Bezeichnung
        <input
          className="form-control"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </label>
      <div className="template-times">
        <label className="check-label">
          <input
            type="checkbox"
            checked={form.allDay}
            onChange={(event) =>
              setForm({
                ...form,
                allDay: event.target.checked,
                defaultStartTime: event.target.checked
                  ? ""
                  : form.defaultStartTime || "08:00",
                defaultEndTime: event.target.checked
                  ? ""
                  : form.defaultEndTime || "09:00",
              })
            }
          />
          <span>Ganztägig</span>
        </label>
        {!form.allDay && (
          <div>
            <input
              aria-label="Standardbeginn"
              className="form-control"
              type="time"
              step={900}
              value={form.defaultStartTime}
              onChange={(event) =>
                setForm({ ...form, defaultStartTime: event.target.value })
              }
            />
            <span>bis</span>
            <input
              aria-label="Standardende"
              className="form-control"
              type="time"
              step={900}
              value={form.defaultEndTime}
              onChange={(event) =>
                setForm({ ...form, defaultEndTime: event.target.value })
              }
            />
          </div>
        )}
      </div>
      <ActivityFlags
        value={form}
        setValue={(next) => setForm({ ...form, ...next })}
      />
      <label className="check-label template-active">
        <input
          type="checkbox"
          checked={form.active}
          onChange={(event) =>
            setForm({ ...form, active: event.target.checked })
          }
        />
        <span>In Auswahl anzeigen</span>
      </label>
      <button
        className="secondary-button"
        disabled={saving}
        onClick={() => void save()}
      >
        {saving ? "Speichert …" : "Speichern"}
      </button>
      {error && <span className="template-error">{error}</span>}
    </div>
  );
}

function ActivityFlags({
  value,
  setValue,
}: {
  value: { isPaid: boolean; requiresProof: boolean; isPrivate: boolean };
  setValue: (value: {
    isPaid: boolean;
    requiresProof: boolean;
    isPrivate: boolean;
  }) => void;
}) {
  return (
    <div className="activity-flags">
      <label className="check-label">
        <input
          type="checkbox"
          checked={value.isPaid}
          onChange={(event) =>
            setValue({
              ...value,
              isPaid: event.target.checked,
              isPrivate: event.target.checked ? false : value.isPrivate,
            })
          }
        />
        <span>Bezahlt</span>
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={value.requiresProof}
          onChange={(event) =>
            setValue({ ...value, requiresProof: event.target.checked })
          }
        />
        <span>Nachweispflichtig</span>
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={value.isPrivate}
          onChange={(event) =>
            setValue({
              ...value,
              isPrivate: event.target.checked,
              isPaid: event.target.checked ? false : value.isPaid,
            })
          }
        />
        <span>Privat / unbezahlt</span>
      </label>
    </div>
  );
}

function BillingView({
  students,
  invoices,
  onNew,
  onOpen,
  afterChange,
  refreshQuietly,
}: {
  students: Student[];
  invoices: Invoice[];
  onNew: () => void;
  onOpen: (invoice: Invoice) => void;
  afterChange: (text: string) => Promise<void>;
  refreshQuietly?: () => Promise<void>;
}) {
  const defaultRun: InvoiceRunSettings = {
    periodEnabled: true,
    periodDays: 30,
    amountEnabled: true,
    minimumGrossCents: 25000,
    serviceAgeEnabled: false,
    serviceAgeDays: 14,
    minimumItemsEnabled: false,
    minimumItems: 1,
    ruleMode: "any",
    activeOnly: true,
    branch: "alle",
    payerTypes: ["selbstzahler", "Eltern/Familie", "Arbeitgeber"],
    dueDays: 14,
  };
  const defaultDatev: DatevSettings = {
    consultantNo: "",
    clientNo: "",
    accountLength: 4,
    chart: "SKR03",
    taxationType: "soll",
    fiscalYearStart: "2026-01-01",
    defaultDebtor: "10000",
    debtorStart: 10000,
    debtorEnd: 69999,
    revenueAccount19: "8400",
    revenueAccount7: "8300",
    revenueAccount0: "8100",
    advanceAccount19: "1718",
    advanceAccount7: "1711",
    advanceAccount0: "1710",
    cashAccount: "1000",
    bankAccount: "1200",
    transferAccount: "1360",
  };
  const [runSettings, setRunSettings] = useState(defaultRun);
  const [candidates, setCandidates] = useState<InvoiceRunCandidate[]>([]);
  const [runReady,setRunReady]=useState(false);
  const [runSaved,setRunSaved]=useState("");
  const [runRetry,setRunRetry]=useState(0);
  const runQueue=useRef<Promise<void>>(Promise.resolve());
  const runKey=JSON.stringify(runSettings);
  const runUpdating=!runReady||runSaved!==runKey;
  const [runSelection, setRunSelection] = useState<string[]>([]);
  const [dispatchKey, setDispatchKey] = useState(0);
  const [datevSettings, setDatevSettings] = useState(defaultDatev);
  const [datevSelection, setDatevSelection] = useState<string[]>([]);
  const [datevTypes, setDatevTypes] = useState<string[]>(["invoices"]);
  const [datevPeriod, setDatevPeriod] = useState(() => {
    const today = new Date().toISOString().slice(0, 10);
    return { from: `${today.slice(0, 8)}01`, to: today };
  });
  const [datevRuns, setDatevRuns] = useState<DatevExportRun[]>([]);
  const [cashEntries, setCashEntries] = useState<CashEntry[]>([]);
  const [bankEntries, setBankEntries] = useState<BankEntry[]>([]);
  const [transfers, setTransfers] = useState<AccountingTransfer[]>([]);
  const [bookingEnabled,setBookingEnabled]=useState(false);
  useEffect(()=>{fetch('/api/datev/policy',{cache:'no-store'}).then(async r=>{if(r.ok){const p=await r.json() as {bookingExports:boolean};setBookingEnabled(p.bookingExports===true);}}).catch(()=>{});},[]);
  const [financeTab, setFinanceTab] = useState("overview");
  useEffect(()=>{try{const wanted=window.sessionStorage.getItem('ftgFinanceTab');if(wanted){window.sessionStorage.removeItem('ftgFinanceTab');setFinanceTab(wanted);return;}}catch{}const params=new URLSearchParams(window.location.search);if(params.get('bereich')==='kasse')setFinanceTab('cash');if(params.get('bereich')==='finanzen'){const tab=params.get('ansicht');if(tab&&['payments','cash','datev','installments','dunning'].includes(tab))setFinanceTab(tab);}},[]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const readyInvoices = invoices.filter(
    (invoice) => invoice.datevStatus === "bereit",
  );
  const datevInvoiceCount = readyInvoices.filter(
    (item) =>
      item.issueDate >= datevPeriod.from && item.issueDate <= datevPeriod.to,
  ).length;
  const datevCashCount = cashEntries.filter(
    (item) =>
      item.status === "festgeschrieben" &&
      item.datevStatus !== "übertragen" &&
      item.entryDate >= datevPeriod.from &&
      item.entryDate <= datevPeriod.to,
  ).length;
  const datevBankCount = bankEntries.filter(
    (item) =>
      item.status === "zugeordnet" &&
      item.datevStatus !== "übertragen" &&
      item.bookingDate >= datevPeriod.from &&
      item.bookingDate <= datevPeriod.to,
  ).length;
  const datevTransferCount = transfers.filter(
    (item) =>
      item.datevStatus !== "übertragen" &&
      item.bookingDate >= datevPeriod.from &&
      item.bookingDate <= datevPeriod.to,
  ).length;
  const ready = readyInvoices.length;
  const overviewSummary=financeInvoiceSummary(invoices);
  const openTotal=overviewSummary.openCents;
  async function loadBillingTools() {
    const jobs = [
      {url:'/api/invoice-run',name:'Rechnungslauf',apply:(d:any)=>{if(d.settings){setRunSettings(d.settings);setRunSaved(JSON.stringify(d.settings));}setRunReady(true);setCandidates(d.candidates??[]);}},
      {url:'/api/datev/export',name:'DATEV-Vorbereitung',apply:(d:any)=>{if(d.settings)setDatevSettings(d.settings);setDatevRuns(d.runs??[]);}},
      {url:'/api/cashbook',name:'Kassenbuch',apply:(d:any)=>setCashEntries(d.entries??[])},
      {url:'/api/bankbook',name:'Bankbuch',apply:(d:any)=>setBankEntries(d.entries??[])},
      {url:'/api/accounting-transfers',name:'Umbuchungen',apply:(d:any)=>setTransfers(d.transfers??[])}
    ];
    const results=await Promise.allSettled(jobs.map(async job=>{const response=await fetch(job.url);if(!response.ok)throw new Error(job.name);const data=await response.json() as {error?:string};if(data.error)throw new Error(job.name);job.apply(data);}));
    const failed=jobs.filter((_,i)=>results[i].status==='rejected').map(job=>job.name);
    setError(failed.length?'Nicht geladen: '+failed.join(', ')+'. Bitte die Seite erneut öffnen.':'');
  }
  useEffect(() => {
    void loadBillingTools();
  }, []);
  useEffect(()=>{
    if(!runReady)return;
    let alive=true;
    setRunSelection([]);
    const timer=window.setTimeout(()=>{
      runQueue.current=runQueue.current.catch(()=>{}).then(async()=>{
        if(!alive)return;
        try{
          const response=await fetch('/api/invoice-run',{method:'PUT',headers:{'content-type':'application/json'},body:runKey});
          const result=await response.json() as {candidates?:InvoiceRunCandidate[];error?:string};
          if(!response.ok)throw Error(result.error||'Einstellungen konnten nicht gespeichert werden.');
          if(alive){setCandidates(result.candidates||[]);setRunSaved(runKey);setError('');}
        }catch(e){if(alive)setError(e instanceof Error?e.message:'Rechnungslauf konnte nicht aktualisiert werden.');}
      });
    },150);
    return()=>{alive=false;window.clearTimeout(timer)};
  },[runReady,runKey,runRetry]);
  async function createDrafts() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/invoice-run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ studentIds: runSelection }),
      });
      const result = (await response.json()) as {
        count?: number;
        error?: string;
      };
      if (!response.ok) {
        setError(result.error ?? "Rechnungslauf konnte nicht erstellt werden.");
        await loadBillingTools();
      } else {
        setRunSelection([]);
        setDispatchKey((n) => n + 1);
        await afterChange(
          `${result.count ?? 0} Rechnungsentwürfe wurden angelegt. Unten unter „Entwürfe freigeben und versenden“ gesammelt verschicken.`,
        );
        await loadBillingTools();
      }
    } catch {
      setError("Rechnungslauf konnte nicht erstellt werden.");
    } finally {
      setBusy(false);
    }
  }
  async function saveDatevSettings() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/datev/export", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(datevSettings),
      });
      const result = (await response.json()) as {
        settings?: DatevSettings;
        error?: string;
      };
      if (!response.ok)
        setError(
          result.error ??
            "DATEV-Einstellungen konnten nicht gespeichert werden.",
        );
      else {
        if (result.settings) setDatevSettings(result.settings);
        setNotice("DATEV-Einstellungen wurden gespeichert.");
      }
    } finally {
      setBusy(false);
    }
  }
  async function exportDatev() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await fetch("/api/datev/export", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(datevSettings),
      });
      if (!saved.ok) {
        const result = (await saved.json()) as { error?: string };
        throw new Error(
          result.error ??
            "DATEV-Einstellungen konnten nicht gespeichert werden.",
        );
      }
      let exported = 0;
      for (const exportType of datevTypes) {
        const response = await fetch("/api/datev/export", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            exportType,
            from: datevPeriod.from,
            to: datevPeriod.to,
            invoiceIds: exportType === "invoices" ? datevSelection : [],
          }),
        });
        if (!response.ok) {
          const result = (await response.json()) as { error?: string };
          throw new Error(
            result.error ?? "DATEV-Datei konnte nicht erstellt werden.",
          );
        }
        const blob = await response.blob();
        const disposition = response.headers.get("content-disposition") || "";
        const fileName =
          disposition.match(/filename="([^"]+)"/)?.[1] ||
          `EXTF_DATEV_${exportType}.csv`;
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
        exported += Number(response.headers.get("x-ftg-record-count") || 0);
      }
      setDatevSelection([]);
      await afterChange(
        `${datevTypes.length} DATEV-Datei${datevTypes.length === 1 ? "" : "en"} mit ${exported} Buchungen wurden erstellt und protokolliert.`,
      );
      await loadBillingTools();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "DATEV-Datei konnte nicht erstellt werden.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function assignDebtors() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await fetch("/api/datev/export", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(datevSettings),
      });
      if (!saved.ok)
        throw new Error(
          "DATEV-Einstellungen konnten nicht gespeichert werden.",
        );
      const response = await fetch("/api/datev/export", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "assign_debtors" }),
      });
      const result = (await response.json()) as {
        assigned?: number;
        exhausted?: boolean;
        error?: string;
      };
      if (!response.ok)
        throw new Error(
          result.error ?? "Debitorennummern konnten nicht vergeben werden.",
        );
      await afterChange(
        `${result.assigned ?? 0} Debitorennummern wurden automatisch vergeben.${result.exhausted ? " Der Nummernkreis ist ausgeschöpft." : ""}`,
      );
      await loadBillingTools();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Debitorennummern konnten nicht vergeben werden.",
      );
    } finally {
      setBusy(false);
    }
  }
  const selectableCandidates = candidates.filter((item) => !item.blockedReason);
  const financeGroup =
    financeTab === "overview"
      ? "overview"
      : ["run", "invoices", "open"].includes(financeTab)
        ? "invoices"
        : financeTab === "installments" ? "installments" : ["payments", "dunning"].includes(financeTab)
          ? "payments"
          : ["cash", "journal"].includes(financeTab)
            ? "accounting"
            : "datev";
  const financeSubnav =
    financeGroup === "invoices"
      ? [
          { value: "run", label: "Rechnungslauf" },
          { value: "invoices", label: "Rechnungsjournal" },
          { value: "open", label: "Offene Posten" },
        ]
      : financeGroup === "payments"
        ? [
            { value: "payments", label: "Zahlungseingänge & Bank" },
            { value: "dunning", label: "Mahnwesen" },
          ]
        : financeGroup === "accounting"
          ? [
              { value: "cash", label: "Kassenbuch" },
              ...(bookingEnabled ? [{ value: "journal", label: "Buchungsjournal" }] : []),
            ]
          : [];
  return (
    <div className="core-content">
      <div className="finance-workspace-head">
        <div className="finance-workspace-icon">
          <Calculator size={24} />
        </div>
        <div className="settings-section-copy">
          <span>Abrechnung</span>
          <h2>Finanzen &amp; DATEV</h2>
        </div>
        <a className="secondary-button print-no-print" href="/auswertungen/uebersicht?kind=debts"><Printer size={17} /> Forderungen drucken</a>
        <span className="finance-workspace-status">
          <BookOpenCheck size={16} /> {bookingEnabled?'Buchhaltungserweiterung':'DATEV Light'}
        </span>
      </div>
      {notice && (
        <div className="core-message">
          {notice}
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}
      {error && (
        <div className="core-message core-message-error">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      <Tabs
        value={financeTab}
        onValueChange={setFinanceTab}
        className="billing-tabs"
      >
        <nav className="finance-main-nav" aria-label="Finanzbereiche">
          <button
            aria-label="Übersicht"
            className={financeGroup === "overview" ? "is-active" : ""}
            onClick={() => setFinanceTab("overview")}
          >
            <LayoutDashboard size={20} />
            <span>Übersicht</span>
          </button>
          <button
            aria-label="Rechnungen"
            className={financeGroup === "invoices" ? "is-active" : ""}
            onClick={() => setFinanceTab("run")}
          >
            <FileText size={20} />
            <span>Rechnungen</span>
          </button>
          <button
            aria-label="Zahlungen"
            className={financeGroup === "payments" ? "is-active" : ""}
            onClick={() => setFinanceTab("payments")}
          >
            <Landmark size={20} />
            <span>Zahlungen</span>
          </button>
          <button aria-label="Ratenzahlung" className={financeGroup === "installments" ? "is-active" : ""} onClick={() => setFinanceTab("installments")}><CalendarDays size={20}/><span>Ratenzahlung</span></button>
          <button
            aria-label="Buchhaltung"
            className={financeGroup === "accounting" ? "is-active" : ""}
            onClick={() => setFinanceTab("cash")}
          >
            <BookOpenCheck size={20} />
            <span>Buchhaltung</span>
          </button>
          <button
            aria-label="DATEV"
            className={financeGroup === "datev" ? "is-active" : ""}
            onClick={() => setFinanceTab("datev")}
          >
            <FileSpreadsheet size={20} />
            <span>DATEV</span>
          </button>
        </nav>
        {financeSubnav.length > 0 && (
          <nav className="finance-sub-nav" aria-label="Unterbereich">
            {financeSubnav.map((entry) => (
              <button
                key={entry.value}
                className={financeTab === entry.value ? "is-active" : ""}
                onClick={() => setFinanceTab(entry.value)}
              >
                {entry.label}
              </button>
            ))}
          </nav>
        )}
        <TabsContent value="overview">
          <FinanceOverview
            invoiceCount={overviewSummary.openCount}
            draftCount={
              invoices.filter((invoice) => invoice.status === "entwurf").length
            }
            openCents={openTotal}
            readyCount={overviewSummary.unexportedCount}
            bookingEnabled={bookingEnabled}
            unmatchedBankCount={
              bankEntries.filter(
                (entry) =>
                  entry.amountCents > 0 && entry.status !== "zugeordnet",
              ).length
            }
            openCashCount={
              cashEntries.filter((entry) => entry.status !== "festgeschrieben")
                .length
            }
            onNavigate={setFinanceTab}
          >
            <InvoiceRequestPanel />
          </FinanceOverview>
        </TabsContent>
        <TabsContent value="run">
          <section className="core-card billing-tool invoice-run-rules">
            <div className="billing-tool-head">
              <div>
                <h2>Regeln für den Rechnungslauf</h2>

              </div>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => runReady ? setRunRetry(n=>n+1) : void loadBillingTools()}
              >
                <RefreshCw size={16} /> Aktualisieren
              </button>
            </div>
            <div className="invoice-rule-grid">
              <RuleNumber
                checked={runSettings.periodEnabled}
                label="Keine Rechnung seit"
                value={runSettings.periodDays}
                suffix="Tagen"
                setChecked={(value) =>
                  setRunSettings({ ...runSettings, periodEnabled: value })
                }
                setValue={(value) =>
                  setRunSettings({ ...runSettings, periodDays: value })
                }
              />
              <RuleNumber
                checked={runSettings.amountEnabled}
                label="Offene Leistungen ab"
                value={runSettings.minimumGrossCents / 100}
                suffix="Euro"
                setChecked={(value) =>
                  setRunSettings({ ...runSettings, amountEnabled: value })
                }
                setValue={(value) =>
                  setRunSettings({
                    ...runSettings,
                    minimumGrossCents: Math.round(value * 100),
                  })
                }
              />
              <RuleNumber
                checked={runSettings.serviceAgeEnabled}
                label="Älteste Leistung mindestens"
                value={runSettings.serviceAgeDays}
                suffix="Tage alt"
                setChecked={(value) =>
                  setRunSettings({ ...runSettings, serviceAgeEnabled: value })
                }
                setValue={(value) =>
                  setRunSettings({ ...runSettings, serviceAgeDays: value })
                }
              />
              <RuleNumber
                checked={runSettings.minimumItemsEnabled}
                label="Mindestens"
                value={runSettings.minimumItems}
                suffix="offene Positionen"
                setChecked={(value) =>
                  setRunSettings({ ...runSettings, minimumItemsEnabled: value })
                }
                setValue={(value) =>
                  setRunSettings({ ...runSettings, minimumItems: value })
                }
              />
            </div>
            <div className="invoice-filter-grid">
              <label className="field-label">
                Regeln verknüpfen
                <SearchableSelect
                  className="form-control"
                  value={runSettings.ruleMode}
                  onChange={(event) =>
                    setRunSettings({
                      ...runSettings,
                      ruleMode: event.target.value,
                    })
                  }
                >
                  <option value="any">Mindestens eine Regel erfüllt</option>
                  <option value="all">Alle aktivierten Regeln erfüllt</option>
                </SearchableSelect>
              </label>
              <label className="field-label">
                Standort
                <SearchableSelect
                  className="form-control"
                  value={runSettings.branch}
                  onChange={(event) =>
                    setRunSettings({
                      ...runSettings,
                      branch: event.target.value,
                    })
                  }
                >
                  <option value="alle">Alle Standorte</option>
                  {branches.map((branch) => (
                    <option key={branch}>{branch}</option>
                  ))}
                </SearchableSelect>
              </label>
              <label className="field-label">
                Zahlungsziel
                <input
                  className="form-control"
                  type="number"
                  min="1"
                  max="90"
                  value={runSettings.dueDays}
                  onChange={(event) =>
                    setRunSettings({
                      ...runSettings,
                      dueDays: Math.max(1, Number(event.target.value) || 1),
                    })
                  }
                />
                <small>Tage ab Rechnungsdatum</small>
              </label>
              <label className="check-label invoice-active-filter">
                <input
                  type="checkbox"
                  checked={runSettings.activeOnly}
                  onChange={(event) =>
                    setRunSettings({
                      ...runSettings,
                      activeOnly: event.target.checked,
                    })
                  }
                />
                <span>Nur aktive Fahrschüler</span>
              </label>
            </div>
            <div className="invoice-payer-settings">
              <div>
                <strong>Zahler im Rechnungslauf</strong>
                <span>
                  Auswahl wird automatisch gespeichert. Ratenzahler bleiben bei ausgeschaltetem Schalter ausgeschlossen – auch bei Zahlungsmodell Ratenzahlung.
                </span>
              </div>
              <div className="invoice-payer-switches">
                {invoiceRunPayerCategories.map((payerType) => {
                  const checked = runSettings.payerTypes.includes(payerType);
                  return (
                    <label
                      key={payerType}
                      className={checked ? "selected" : ""}
                    >
                      <Switch
                        checked={checked}
                        disabled={
                          checked && runSettings.payerTypes.length === 1
                        }
                        onCheckedChange={(active) =>
                          setRunSettings({
                            ...runSettings,
                            payerTypes: active
                              ? [...runSettings.payerTypes, payerType]
                              : runSettings.payerTypes.filter(
                                  (value) => value !== payerType,
                                ),
                          })
                        }
                      />
                      <span>{displayLabel(payerType)}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>
          <section className="core-card invoice-candidates" aria-busy={runUpdating}>
            <p className="run-save-status" role="status">{runUpdating ? (error ? "Aktualisierung fehlgeschlagen · bitte erneut aktualisieren" : "Einstellungen werden gespeichert · Vorschläge werden aktualisiert …") : "Einstellungen gespeichert · Vorschläge aktuell"}</p>
            <div className="billing-tool-head">
              <div>
                <h2>Abrechnungsvorschläge</h2>
                <p>
                  {candidates.length} Treffer, davon{" "}
                  {selectableCandidates.length} direkt abrechenbar. Eltern
                  gelten als Selbstzahler; ein abweichender Rechnungsempfänger
                  bleibt erhalten.
                </p>
              </div>
              <button
                className="primary-button"
                disabled={busy || runUpdating || !runSelection.length}
                onClick={() => void createDrafts()}
              >
                <FileText size={16} /> {runSelection.length} Entwürfe anlegen
              </button>
            </div>
            <div className="candidate-head">
              <span />
              <span>Fahrschüler / Empfänger</span>
              <span>Offene Leistungen</span>
              <span>Auslöser</span>
            </div>
            <div className="candidate-list">
              {candidates.map((item) => (
                <label
                  className={`candidate-row ${item.blockedReason ? "candidate-blocked" : ""}`}
                  key={item.studentId}
                >
                  <input
                    type="checkbox"
                    disabled={runUpdating || Boolean(item.blockedReason)}
                    checked={runSelection.includes(item.studentId)}
                    onChange={(event) =>
                      setRunSelection(
                        event.target.checked
                          ? [...runSelection, item.studentId]
                          : runSelection.filter((id) => id !== item.studentId),
                      )
                    }
                  />
                  <div>
                    <strong>
                      {item.name} · {item.studentNo}
                    </strong>
                    <span>
                      {item.recipient} · {displayLabel(item.payerType)} ·{" "}
                      {item.branch}
                    </span>
                  </div>
                  <div>
                    <strong>
                      {(item.openGrossCents / 100).toLocaleString("de-DE", {
                        style: "currency",
                        currency: "EUR",
                      })}
                    </strong>
                    <span>
                      Guthaben {(item.creditCents / 100).toLocaleString("de-DE", {style:"currency",currency:"EUR"})} · Rest {(item.remainingCents / 100).toLocaleString("de-DE", {style:"currency",currency:"EUR"})}<br />{item.serviceCount} Position
                      {item.serviceCount === 1 ? "" : "en"} · älteste{" "}
                      {formatDate(item.oldestOpenDate)}
                    </span>
                  </div>
                  <div>
                    {item.blockedReason ? (
                      <span className="candidate-warning">
                        {item.blockedReason}
                      </span>
                    ) : (
                      item.reasons.map((reason) => (
                        <span className="candidate-reason" key={reason}>
                          {reason}
                        </span>
                      ))
                    )}
                  </div>
                </label>
              ))}
              {!candidates.length && (
                <Empty
                  icon={<FileText />}
                  text="Mit den aktuellen Regeln wurden keine offenen Abrechnungsvorschläge gefunden"
                />
              )}
            </div>
          </section>
          <InvoiceDispatchPanel refreshKey={dispatchKey} onDone={async () => { await refreshQuietly?.(); await loadBillingTools(); }} />
        </TabsContent>
        <TabsContent value="invoices">
          <div className="view-toolbar">
            <div>
              <h2>Rechnungsjournal</h2>

            </div>
            <button
              className="primary-button"
              onClick={onNew}
              disabled={!students.length}
            >
              <Plus size={17} /> Neue Rechnung
            </button>
          </div>
          <InvoiceJournal invoices={invoices} students={students} onOpen={onOpen} />
        </TabsContent>
        <TabsContent value="cash">
          <CashbookView
            entries={cashEntries}
            invoices={invoices}
            students={students}
            reload={loadBillingTools}
            setNotice={setNotice}
            setError={setError}
          />
        </TabsContent>
        <TabsContent value="payments">
          <PaymentCenter
            invoices={invoices}
            onChanged={async () => {
              await loadBillingTools();
              await afterChange("Zahlungsstände wurden aktualisiert.");
            }}
            setMessage={(value) =>
              value.toLocaleLowerCase("de-DE").includes("nicht")
                ? setError(value)
                : setNotice(value)
            }
          />
        </TabsContent>
        <TabsContent value="dunning"><DunningCenter onChanged={async()=>{await loadBillingTools();await afterChange("Mahnstatus aktualisiert.");}} /></TabsContent>
        <TabsContent value="installments">
          <InstallmentAndReminderCenter
            invoices={invoices}
            students={students}
            onChanged={async () => {
              await loadBillingTools();
              await afterChange("Raten- und Mahnstatus wurden aktualisiert.");
            }}
            setMessage={(value) =>
              value.toLocaleLowerCase("de-DE").includes("nicht")
                ? setError(value)
                : setNotice(value)
            }
          />
        </TabsContent>
        <TabsContent value="open">
          <OpenItemsView invoices={invoices} onOpen={onOpen} />
        </TabsContent>
        <TabsContent value="journal">{!bookingEnabled ? <></> : <>
          <AccountingJournal />
        </>}</TabsContent>
        <TabsContent value="datev"><DatevExportCenter /></TabsContent>
      </Tabs>
    </div>
  );
}

function AccountingTransferPanel({
  transfers,
  reload,
  setNotice,
  setError,
}: {
  transfers: AccountingTransfer[];
  reload: () => Promise<void>;
  setNotice: (value: string) => void;
  setError: (value: string) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    bookingDate: today,
    amount: "",
    fromAccount: "1200",
    toAccount: "1000",
    receiptNo: "",
    description: "Geldtransfer",
  });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/accounting-transfers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...form,
          amountCents: Math.round(
            (Number(form.amount.replace(",", ".")) || 0) * 100,
          ),
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok)
        return setError(
          result.error ?? "Umbuchung konnte nicht gespeichert werden.",
        );
      setForm({
        ...form,
        amount: "",
        receiptNo: "",
        description: "Geldtransfer",
      });
      await reload();
      setNotice("Umbuchung wurde erfasst und für den DATEV-Export vorgemerkt.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="core-card datev-transfer-panel">
      <summary>
        <span>
          <RefreshCw size={18} />
          <strong>Umbuchungen erfassen</strong>
        </span>
        <small>
          {
            transfers.filter((entry) => entry.datevStatus !== "übertragen")
              .length
          }{" "}
          noch nicht übertragen
        </small>
      </summary>
      <div className="datev-transfer-content">
        <div className="datev-settings-grid">
          <Field
            label="Buchungsdatum"
            type="date"
            value={form.bookingDate}
            set={(value) => setForm({ ...form, bookingDate: value })}
          />
          <Field
            label="Betrag in EUR"
            value={form.amount}
            set={(value) => setForm({ ...form, amount: value })}
          />
          <Field
            label="Von Konto"
            value={form.fromAccount}
            set={(value) => setForm({ ...form, fromAccount: value })}
          />
          <Field
            label="Auf Konto"
            value={form.toAccount}
            set={(value) => setForm({ ...form, toAccount: value })}
          />
          <Field
            label="Belegnummer"
            value={form.receiptNo}
            set={(value) => setForm({ ...form, receiptNo: value })}
          />
          <Field
            label="Buchungstext"
            value={form.description}
            set={(value) => setForm({ ...form, description: value })}
          />
        </div>
        <button
          className="secondary-button"
          disabled={
            busy || !form.amount || !form.fromAccount || !form.toAccount
          }
          onClick={() => void save()}
        >
          <Plus size={16} /> Umbuchung speichern
        </button>
      </div>
    </details>
  );
}

function cashReceiptName(note: string) {
  try {
    return String(
      (JSON.parse(note || "{}") as { receiptFileName?: string })
        .receiptFileName || "",
    );
  } catch {
    return "";
  }
}

function CashbookView({
  entries,
  invoices,
  students,
  reload,
  setNotice,
  setError,
}: {
  entries: CashEntry[];
  invoices: Invoice[];
  students: Student[];
  reload: () => Promise<void>;
  setNotice: (value: string) => void;
  setError: (value: string) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    entryDate: today,
    kind: "einnahme",
    movementType: "schueler",
    amount: "",
    taxRate: "19",
    account: "1000",
    contraAccount: "",
    receiptNo: "",
    description: "",
    note: "",
  });
  const [paymentRequestId, setPaymentRequestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const movement = movementTypes.find((m) => m.id === form.movementType) || movementTypes[1];
  const isStudentPayment = movement.id === "schueler";
  const hasStart = entries.some((entry) => { try { return JSON.parse(entry.note || "{}").movementType === "anfangsbestand"; } catch { return false; } });
  const [invoiceId, setInvoiceId] = useState("");
  const [customerId, setCustomerId] = useState("");
  useEffect(() => { const id = new URLSearchParams(window.location.search).get("student"); if (id && students.some(student => student.id === id)) setCustomerId(id); }, [students]);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const openInvoices = invoices.filter((invoice) =>
    ["offen", "teilbezahlt"].includes(invoice.status),
  );
  const customerInvoices = customerId
    ? openInvoices.filter((invoice) => invoice.studentId === customerId)
    : openInvoices;
  const balance = entries.reduce(
    (sum, entry) =>
      sum +
      (entry.kind === "einnahme" ? entry.amountCents : -entry.amountCents),
    0,
  );
  const openCount = entries.filter((entry) => !["vorbereitet", "übertragen"].includes(entry.datevStatus)).length;
  async function save() {
    setBusy(true);
    setError("");
    const student = students.find((item) => item.id === customerId);
    const values = {
      ...form,
      requestId: paymentRequestId,
      invoiceId,
      customerName: student ? `${student.firstName} ${student.lastName}` : "",
      amountCents: Math.round(
        (Number(form.amount.replace(",", ".")) || 0) * 100,
      ),
      taxRate: Number(form.taxRate),
      customerId: isStudentPayment ? customerId : "",
    };
    let request: RequestInit;
    if (receiptFile) {
      const data = new FormData();
      Object.entries(values).forEach(([key, value]) =>
        data.append(key, String(value)),
      );
      data.append("receipt", receiptFile);
      request = { method: "POST", body: data };
    } else
      request = {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      };
    const response = await fetch("/api/cashbook", request);
    const result = (await response.json()) as {
      error?: string;
      receiptUrl?: string;
      allocationCents?: number;
      creditCents?: number;
    };
    setBusy(false);
    if (!response.ok)
      return setError(
        result.error ?? "Kasseneintrag konnte nicht gespeichert werden.",
      );
    setPaymentRequestId(crypto.randomUUID());
    setForm({
      ...form,
      amount: "",
      contraAccount: "",
      receiptNo: "",
      description: "",
      note: "",
    });
    setInvoiceId("");
    setCustomerId("");
    setReceiptFile(null);
    await reload();
    const extra = result.creditCents
      ? ` ${(result.creditCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })} wurden als Kundenguthaben vorgemerkt.`
      : result.allocationCents && invoiceId
        ? " Die Rechnung wurde entsprechend teil- oder vollständig ausgeglichen."
        : "";
    setNotice(
      result.receiptUrl
        ? `Barzahlung wurde erfasst.${extra} Die Quittung ist jetzt druckbereit.`
        : receiptFile
          ? "Kassenausgabe und digitaler Beleg wurden gemeinsam gespeichert."
          : "Kassenbewegung wurde fortlaufend erfasst.",
    );
    if (result.receiptUrl)
      window.open(result.receiptUrl, "_blank", "noopener,noreferrer");
  }
  async function reverse(entry: CashEntry) {
    const reason=window.prompt("Grund für die Stornierung dieser fehlerhaft erfassten Kassenbewegung (mindestens 5 Zeichen):");
    if(!reason||reason.trim().length<5)return;
    const date=window.prompt("Datum der Gegenbuchung (JJJJ-MM-TT). Bei bereits erfolgtem DATEV-Import muss auch dort korrigiert werden:",new Date().toLocaleDateString("sv-SE"));
    if(!date||!window.confirm("Die Fehlbuchung durch eine nachvollziehbare Gegenbuchung stornieren? Der Originaleintrag bleibt erhalten. Dies löst keine Auszahlung aus."))return;
    setBusy(true);setError("");
    try{const r=await fetch(`/api/cashbook/${entry.id}/reverse`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({reason,date,confirmed:true})});const j=await r.json() as {error?:string};if(!r.ok)throw new Error(j.error);await reload();setNotice("Gegenbuchung gespeichert. Im nächsten DATEV-Paket berücksichtigen und in DATEV abgleichen.");}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function lock() {
    setBusy(true);
    const response = await fetch("/api/cashbook", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "lock" }),
    });
    const result = (await response.json()) as { error?: string };
    setBusy(false);
    if (!response.ok)
      return setError(result.error ?? "Kassenabschluss nicht möglich.");
    await reload();
    setNotice(
      "Offene Kassenbewegungen wurden festgeschrieben. Korrekturen erfolgen künftig über Gegenbuchungen.",
    );
  }
  const selectedInvoice = customerInvoices.find(
    (invoice) => invoice.id === invoiceId,
  );
  const selectedStudent = students.find((student) => student.id === customerId);
  return (
    <div className="finance-grid">
      <section className="core-card billing-tool cashbook-entry">
        <div className="billing-tool-head">
          <div>
            <h2>Kassenbewegung erfassen</h2>

          </div>
          <a className="secondary-button" href="/belege">
            <Upload size={17} /> Zum Belegbüro
          </a>
        </div>
        <div className="finance-form">
          <Field
            label="Datum"
            type="date"
            value={form.entryDate}
            set={(value) => setForm({ ...form, entryDate: value })}
          />
          <label className="field-label">
            Art der Kassenbewegung
            <SearchableSelect
              className="form-control"
              value={form.movementType}
              onChange={(event) => {
                const next = movementTypes.find((m) => m.id === event.target.value) || movementTypes[1];
                setForm({ ...form, movementType: next.id, kind: next.kind, taxRate: next.tax ? form.taxRate : "0" });
                if (next.id !== "schueler") { setInvoiceId(""); setCustomerId(""); }
              }}
            >
              {movementTypes.filter((m) => m.id !== "anfangsbestand" || !hasStart || form.movementType === "anfangsbestand").map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </SearchableSelect>
            <small className="field-hint">{movement.hint}</small>
          </label>
          {isStudentPayment && (
            <label className="field-label">
              Kunde
              <SearchableSelect
                className="form-control"
                value={customerId}
                onChange={(event) => {
                  setCustomerId(event.target.value);
                  setInvoiceId("");
                }}
              >
                <option value="">Fahrschüler auswählen</option>
                {students
                  .toSorted((a, b) => a.lastName.localeCompare(b.lastName))
                  .map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.firstName} {student.lastName} ·{" "}
                      {student.studentNo}
                    </option>
                  ))}
              </SearchableSelect>
            </label>
          )}
          {customerId && (
            <label className="field-label">
              Rechnung zuordnen (optional)
              <SearchableSelect
                className="form-control"
                value={invoiceId}
                onChange={(event) => setInvoiceId(event.target.value)}
              >
                <option value="">
                  Keine Rechnung · Kundenguthaben
                </option>
                {customerInvoices.map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.invoiceNo} ·{" "}
                    {(
                      (invoice.openCents ?? invoice.grossAmountCents) / 100
                    ).toLocaleString("de-DE", {
                      style: "currency",
                      currency: "EUR",
                    })}{" "}
                    offen
                  </option>
                ))}
              </SearchableSelect>
            </label>
          )}
          <Field
            label="Betrag in EUR"
            value={form.amount}
            set={(value) => setForm({ ...form, amount: value })}
          />
          {!isStudentPayment && movement.tax && (
            <SelectField
              label="Umsatzsteuer"
              value={form.taxRate}
              options={["19", "7", "0"]}
              set={(value) => setForm({ ...form, taxRate: value })}
            />
          )}
          {!isStudentPayment && movement.id !== "anfangsbestand" && (
            <Field
              label="Gegenkonto (optional, sonst kontiert die Kanzlei)"
              value={form.contraAccount}
              set={(value) => setForm({ ...form, contraAccount: value })}
            />
          )}
          {!isStudentPayment && (
            <Field
              label="Belegnummer *"
              value={form.receiptNo}
              set={(value) => setForm({ ...form, receiptNo: value })}
            />
          )}
          {!isStudentPayment && (
            <Field
              label="Buchungstext *"
              value={form.description}
              set={(value) => setForm({ ...form, description: value })}
            />
          )}
          {(customerId || !isStudentPayment) && (
            <label className="cash-receipt-upload">
              <span>{movement.upload === "pflicht" ? "Originalbeleg *" : "Originalbeleg / Eigenbeleg"}</span>
              <div>
                <Upload size={18} />
                <strong>{receiptFile ? receiptFile.name : "Foto oder PDF auswählen"}</strong>
                <small>JPEG, PNG, WebP oder PDF · maximal 10 MB</small>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                capture="environment"
                onChange={(event) => setReceiptFile(event.target.files?.[0] || null)}
              />
            </label>
          )}
          {selectedStudent && <LegacyWarning studentId={selectedStudent.id} data={selectedStudent.data || {}} context="payment"/>}
          {customerId && (
            <div className="cash-auto-copy">
              <span>Automatischer Buchungstext</span>
              <strong>
                Barzahlung {selectedStudent?.firstName}{" "}
                {selectedStudent?.lastName}
                {selectedInvoice
                  ? ` · Rechnung ${selectedInvoice.invoiceNo}`
                  : " · Kundenguthaben"}
              </strong>
            </div>
          )}
        </div>
        <div className="finance-actions">
          <button
            className="primary-button"
            disabled={
              busy || !form.amount || (isStudentPayment ? !customerId : !form.receiptNo.trim() || !form.description.trim() || (movement.upload === "pflicht" && !receiptFile))
            }
            onClick={() => void save()}
          >
            <Plus size={16} />{" "}
            {isStudentPayment ? "Barzahlung buchen & Quittung" : "Kassenbewegung buchen"}
          </button>

        </div>
      </section>
      <section className="core-card cash-transactions">
        <div className="finance-summary">
          <div>
            <span>Kassenbestand laut FTG-Kassenbuch (führend)</span>
            <strong>
              {(balance / 100).toLocaleString("de-DE", {
                style: "currency",
                currency: "EUR",
              })}
            </strong>
          </div>
          <div>
            <span>Noch ohne DATEV-Übergabepaket</span>
            <strong>{openCount}</strong>
          </div>
        </div>
        <div className="cash-icon-legend" aria-hidden="true">
          <span><ReceiptText size={14} /> Quittung</span>
          <span><Paperclip size={14} /> Originalbeleg</span>
          <span><HandCoins size={14} /> Auszahlungsbeleg</span>
          <span><FileX size={14} /> Storno-Beleg</span>
          <span><Undo2 size={14} /> Stornieren</span>
          <span><Ban size={14} /> storniert</span>
        </div>
        <div className="finance-table-head">
          <span>Nr. / Datum</span>
          <span>Beleg / Buchungstext</span>
          <span>Status</span>
          <span>Betrag</span>
        </div>
        {entries.map((entry) => (
          <div className="finance-row" key={entry.id}>
            <div>
              <strong>#{entry.entryNo}</strong>
              <span>{formatDate(entry.entryDate)}</span>
            </div>
            <div>
              <strong>{entry.description}</strong>
              <span>
                {entry.receiptNo || "ohne Belegnummer"} · USt. {entry.taxRate} %
              </span>
            </div>
            <div className="cash-row-actions">
              {cashReceiptName(entry.note) ? (
                <a className="secondary-button cash-icon-button" href={`/api/cashbook/${entry.id}/receipt`} target="_blank" rel="noreferrer" title={`Originalbeleg ansehen: ${cashReceiptName(entry.note)}`} aria-label="Originalbeleg ansehen"><Paperclip size={17} /></a>
              ) : entry.id.startsWith("storno:") ? (
                <a className="secondary-button cash-icon-button" href={`/quittung/kasse/${encodeURIComponent(entry.id)}`} target="_blank" rel="noreferrer" title={entry.kind === "ausgabe" ? "Auszahlungsbeleg drucken (Kunde unterschreibt Erhalt)" : "Storno-Eigenbeleg drucken"} aria-label={entry.kind === "ausgabe" ? "Auszahlungsbeleg drucken" : "Storno-Eigenbeleg drucken"}>{entry.kind === "ausgabe" ? <HandCoins size={17} /> : <FileX size={17} />}</a>
              ) : entry.receiptNo?.startsWith("Q-") ? (
                <a className="secondary-button cash-icon-button" href={`/quittung/kasse/${entry.id}`} target="_blank" rel="noreferrer" title="Quittung drucken" aria-label="Quittung drucken"><ReceiptText size={17} /></a>
              ) : (
                <Status value={entry.status} />
              )}
              {!entry.id.startsWith("storno:") && !entries.some((other) => other.id === `storno:${entry.id}`) && !(() => { try { return JSON.parse(entry.note || "{}").reversalOf; } catch { return false; } })() ? <button className="secondary-button cash-icon-button" title="Fehlbuchung stornieren (Gegenbuchung)" aria-label="Fehlbuchung stornieren" disabled={busy} onClick={()=>void reverse(entry)}><Undo2 size={17} /></button> : entries.some((other) => other.id === `storno:${entry.id}`) ? <span className="cash-icon-badge" title="Diese Buchung wurde storniert" aria-label="Storniert"><Ban size={15} /></span> : null}
            </div>
            <strong
              className={
                entry.kind === "ausgabe" ? "amount-negative" : "amount-positive"
              }
            >
              {entry.kind === "ausgabe" ? "−" : "+"}
              {(entry.amountCents / 100).toLocaleString("de-DE", {
                style: "currency",
                currency: "EUR",
              })}
            </strong>
          </div>
        ))}
        {!entries.length && (
          <Empty icon={<Banknote />} text="Noch keine Kassenbewegung erfasst" />
        )}
      </section>
    </div>
  );
}

function BankbookView({
  entries,
  invoices,
  reload,
  setNotice,
  setError,
}: {
  entries: BankEntry[];
  invoices: Invoice[];
  reload: () => Promise<void>;
  setNotice: (value: string) => void;
  setError: (value: string) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    bookingDate: today,
    valueDate: today,
    amount: "",
    counterparty: "",
    purpose: "",
    iban: "",
    bankReference: "",
  });
  const [busy, setBusy] = useState(false);
  const openInvoices = invoices.filter((invoice) =>
    ["offen", "teilbezahlt"].includes(invoice.status),
  );
  async function save() {
    setBusy(true);
    const response = await fetch("/api/bankbook", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        amountCents: Math.round(
          (Number(form.amount.replace(",", ".")) || 0) * 100,
        ),
      }),
    });
    const result = (await response.json()) as { error?: string };
    setBusy(false);
    if (!response.ok)
      return setError(
        result.error ?? "Bankumsatz konnte nicht gespeichert werden.",
      );
    setForm({
      ...form,
      amount: "",
      counterparty: "",
      purpose: "",
      iban: "",
      bankReference: "",
    });
    await reload();
    setNotice(
      "Bankumsatz wurde erfasst und kann jetzt einer Rechnung zugeordnet werden.",
    );
  }
  async function assign(id: string, invoiceId: string) {
    if (!invoiceId) return;
    setBusy(true);
    const response = await fetch("/api/bankbook", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, invoiceId }),
    });
    const result = (await response.json()) as { error?: string };
    setBusy(false);
    if (!response.ok)
      return setError(result.error ?? "Zuordnung nicht möglich.");
    await reload();
    setNotice(
      "Zahlung wurde zugeordnet; der offene Rechnungsbetrag wurde neu berechnet.",
    );
  }
  return (
    <div className="finance-grid">
      <section className="core-card billing-tool">
        <div className="billing-tool-head">
          <div>
            <h2>Bankumsatz erfassen</h2>

          </div>
          <Landmark size={24} />
        </div>
        <div className="finance-form">
          <Field
            label="Buchungsdatum"
            type="date"
            value={form.bookingDate}
            set={(value) => setForm({ ...form, bookingDate: value })}
          />
          <Field
            label="Wertstellung"
            type="date"
            value={form.valueDate}
            set={(value) => setForm({ ...form, valueDate: value })}
          />
          <Field
            label="Betrag in EUR"
            value={form.amount}
            set={(value) => setForm({ ...form, amount: value })}
          />
          <Field
            label="Auftraggeber / Empfänger"
            value={form.counterparty}
            set={(value) => setForm({ ...form, counterparty: value })}
          />
          <Field
            label="Verwendungszweck"
            value={form.purpose}
            set={(value) => setForm({ ...form, purpose: value })}
          />
          <Field
            label="IBAN"
            value={form.iban}
            set={(value) => setForm({ ...form, iban: value })}
          />
        </div>
        <div className="finance-actions">
          <button
            className="primary-button"
            disabled={busy || !form.amount}
            onClick={() => void save()}
          >
            <Plus size={16} /> Umsatz erfassen
          </button>
        </div>
      </section>
      <section className="core-card">
        <div className="finance-summary">
          <div>
            <span>Umsätze</span>
            <strong>{entries.length}</strong>
          </div>
          <div>
            <span>Noch zuzuordnen</span>
            <strong>
              {entries.filter((entry) => !["vorbereitet", "übertragen"].includes(entry.datevStatus)).length}
            </strong>
          </div>
        </div>
        <div className="finance-table-head bank-head">
          <span>Datum</span>
          <span>Umsatz</span>
          <span>Rechnung zuordnen</span>
          <span>Betrag</span>
        </div>
        {entries.map((entry) => (
          <div className="finance-row bank-row" key={entry.id}>
            <div>
              <strong>{formatDate(entry.bookingDate)}</strong>
              <span>
                {entry.valueDate ? `Wert ${formatDate(entry.valueDate)}` : ""}
              </span>
            </div>
            <div>
              <strong>{entry.counterparty || "Ohne Namen"}</strong>
              <span>{entry.purpose || "Kein Verwendungszweck"}</span>
            </div>
            <div>
              {entry.status === "zugeordnet" ? (
                <Status value="zugeordnet" />
              ) : (
                <SearchableSelect
                  className="form-control"
                  disabled={busy}
                  defaultValue=""
                  onChange={(event) =>
                    void assign(entry.id, event.target.value)
                  }
                >
                  <option value="">Offene Rechnung wählen</option>
                  {openInvoices.map((invoice) => (
                    <option key={invoice.id} value={invoice.id}>
                      {invoice.invoiceNo} · {invoice.recipient} ·{" "}
                      {(invoice.grossAmountCents / 100).toLocaleString(
                        "de-DE",
                        { style: "currency", currency: "EUR" },
                      )}
                    </option>
                  ))}
                </SearchableSelect>
              )}
            </div>
            <strong
              className={
                entry.amountCents < 0 ? "amount-negative" : "amount-positive"
              }
            >
              {(entry.amountCents / 100).toLocaleString("de-DE", {
                style: "currency",
                currency: "EUR",
              })}
            </strong>
          </div>
        ))}
        {!entries.length && (
          <Empty icon={<Landmark />} text="Noch keine Bankumsätze erfasst" />
        )}
      </section>
    </div>
  );
}

function OpenItemsView({
  invoices,
  onOpen,
}: {
  invoices: Invoice[];
  onOpen: (invoice: Invoice) => void;
}) {
  const items = invoices.filter((invoice) =>
    ["offen", "teilbezahlt"].includes(invoice.status),
  );
  const today = new Date().toISOString().slice(0, 10);
  const overdue = items.filter(
    (invoice) => invoice.dueDate && invoice.dueDate < today,
  );
  const total = items.reduce(
    (sum, invoice) => sum + (invoice.openCents ?? invoice.grossAmountCents),
    0,
  );
  // Klick auf eine Kachel zeigt die passenden Rechnungen darunter.
  const [view, setView] = useState<"betrag" | "alle" | "ueberfaellig">("alle");
  const openOf = (invoice: Invoice) => invoice.openCents ?? invoice.grossAmountCents;
  const shown = (view === "ueberfaellig" ? overdue : items).slice().sort((a, b) =>
    view === "betrag" ? openOf(b) - openOf(a) : (a.dueDate || "").localeCompare(b.dueDate || ""),
  );
  const listRef = useRef<HTMLElement>(null);
  function choose(next: typeof view) {
    setView(next);
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  return (
    <>
      <div className="core-stats three">
        <Stat
          icon={<CreditCard />}
          value={(total / 100).toLocaleString("de-DE", {
            style: "currency",
            currency: "EUR",
          })}
          label="Offene Forderungen"
          tone="red"
          onClick={() => choose("betrag")}
        />
        <Stat
          icon={<FileText />}
          value={items.length}
          label="Offene Rechnungen"
          tone="slate"
          onClick={() => choose("alle")}
        />
        <Stat
          icon={<CircleAlert />}
          value={overdue.length}
          label="Überfällig"
          tone="amber"
          onClick={() => choose("ueberfaellig")}
        />
      </div>
      <section className="core-card" ref={listRef}>
        <div className="open-items-title">
          <h3>
            {view === "ueberfaellig"
              ? `Überfällige Rechnungen (${overdue.length})`
              : view === "betrag"
                ? `Offene Forderungen nach Betrag (${items.length})`
                : `Offene Rechnungen nach Fälligkeit (${items.length})`}
          </h3>
          {view === "ueberfaellig" && (
            <button type="button" className="secondary-button" onClick={() => setView("alle")}>
              Alle offenen anzeigen
            </button>
          )}
        </div>
        <div className="finance-table-head open-head">
          <span>Rechnung</span>
          <span>Empfänger</span>
          <span>Fälligkeit</span>
          <span>Offener Betrag</span>
        </div>
        {shown.map((invoice) => (
          <button
            className={`finance-row open-row finance-row-button ${invoice.dueDate < today ? "finance-overdue" : ""}`}
            key={invoice.id}
            onClick={() => onOpen(invoice)}
          >
            <div>
              <strong>{invoice.invoiceNo}</strong>
              <span>{formatDate(invoice.issueDate)}</span>
            </div>
            <div>
              <strong>{invoice.recipient}</strong>
              <span>
                {invoice.paidCents
                  ? `${(invoice.paidCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })} bereits erhalten`
                  : `${invoice.items?.length || 0} Positionen`}
              </span>
            </div>
            <div>
              <strong>{formatDate(invoice.dueDate)}</strong>
              <span>
                {invoice.dueDate < today
                  ? "Zahlungsziel überschritten"
                  : "noch nicht fällig"}
              </span>
            </div>
            <strong>
              {(
                (invoice.openCents ?? invoice.grossAmountCents) / 100
              ).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}
            </strong>
          </button>
        ))}
        {!items.length && (
          <Empty
            icon={<CheckCircle2 />}
            text="Zurzeit sind keine Rechnungen offen"
          />
        )}
      </section>
    </>
  );
}

function RuleNumber({
  checked,
  label,
  value,
  suffix,
  setChecked,
  setValue,
}: {
  checked: boolean;
  label: string;
  value: number;
  suffix: string;
  setChecked: (value: boolean) => void;
  setValue: (value: number) => void;
}) {
  return (
    <label className={`invoice-rule ${checked ? "invoice-rule-active" : ""}`}>
      <span className="check-label">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
        />
        <span>{label}</span>
      </span>
      <div>
        <input
          className="form-control"
          type="number"
          min="0"
          value={value}
          disabled={!checked}
          onChange={(event) =>
            setValue(Math.max(0, Number(event.target.value) || 0))
          }
        />
        <strong>{suffix}</strong>
      </div>
    </label>
  );
}

function AzavMeasurePicker({
  draft,
  setDraft,
}: {
  draft: StudentDraft;
  setDraft: (draft: StudentDraft) => void;
}) {
  const rows = azavMeasures.filter(
    (measure) => measure.transportType === draft.azavTransportType,
  );
  function selectTransport(transportType: AzavTransportType) {
    setDraft({
      ...draft,
      azavTransportType: transportType,
      azavMeasureId: "",
      azavMeasureCode: "",
      azavMeasureTitle: "",
      azavTotalCostCents: 0,
      azavHourlyRateCents: 0,
      azavInstructionHours: 0,
      azavPracticalHours: 0,
    });
  }
  function selectMeasure(measure: AzavMeasure) {
    setDraft({
      ...draft,
      azavMeasureId: measure.id,
      azavMeasureCode: measure.classification,
      azavMeasureTitle: measure.title,
      azavTotalCostCents: measure.totalCostCents,
      azavHourlyRateCents: measure.hourlyRateCents,
      azavInstructionHours: measure.instructionHours,
      azavPracticalHours: measure.practicalHours,
      costLimit: (measure.totalCostCents / 100).toFixed(2).replace(".", ","),
    });
  }
  return (
    <section className="azav-picker" aria-labelledby="azav-picker-title">
      <div className="azav-picker-head">
        <div>
          <span>Abrechnung Agentur für Arbeit</span>
          <h3 id="azav-picker-title">AZAV-Maßnahme auswählen</h3>

        </div>
        {draft.azavMeasureId && <strong>1 Position ausgewählt</strong>}
      </div>
      <div className="azav-segment" role="group" aria-label="Verkehrsbereich">
        <button
          type="button"
          className={
            draft.azavTransportType === "gueterverkehr" ? "active" : ""
          }
          onClick={() => selectTransport("gueterverkehr")}
        >
          <BriefcaseBusiness size={17} /> Güterverkehr
        </button>
        <button
          type="button"
          className={
            draft.azavTransportType === "personenverkehr" ? "active" : ""
          }
          onClick={() => selectTransport("personenverkehr")}
        >
          <BusFront size={17} /> Personenverkehr
        </button>
      </div>
      <div className="azav-table-wrap">
        <div className="azav-table-head">
          <span />
          <span>Kostenstelle / Maßnahme</span>
          <span>Stunden</span>
          <span>Gesamtkosten</span>
          <span>Kostensatz</span>
        </div>
        <div className="azav-table-list">
          {rows.map((measure) => (
            <label
              className={`azav-table-row ${draft.azavMeasureId === measure.id ? "selected" : ""}`}
              key={measure.id}
            >
              <input
                type="radio"
                name="azav-measure"
                checked={draft.azavMeasureId === measure.id}
                onChange={() => selectMeasure(measure)}
              />
              <span>
                <strong>{measure.classification}</strong>
                <small>
                  {measure.id} · {measure.kind}
                </small>
                <b>{measure.title}</b>
              </span>
              <span>
                <strong>{measure.instructionHours}</strong>
                <small>
                  {measure.practicalHours
                    ? `+ ${measure.practicalHours} betriebliche Lernphase`
                    : "Unterrichtsstunden"}
                </small>
              </span>
              <strong>
                {(measure.totalCostCents / 100).toLocaleString("de-DE", {
                  style: "currency",
                  currency: "EUR",
                })}
              </strong>
              <strong>
                {(measure.hourlyRateCents / 100).toLocaleString("de-DE", {
                  style: "currency",
                  currency: "EUR",
                })}
              </strong>
            </label>
          ))}
        </div>
      </div>
      {!draft.azavMeasureId && (
        <p className="azav-required">
          <CircleAlert size={16} /> Bitte eine AZAV-Position auswählen.
        </p>
      )}
      {draft.azavMeasureId && (
        <label className="field-label azav-ride-along-target">
          Beifahrten (Soll)
          <input className="form-control" inputMode="numeric" placeholder="z. B. 10" value={draft.rideAlongTarget || ""} onChange={(event) => setDraft({ ...draft, rideAlongTarget: event.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} />
          <small>Anzahl der Fahrten, die der Teilnehmer als Beifahrer mitfahren muss. Leer = keine Beifahrten.</small>
        </label>
      )}
    </section>
  );
}

function StudentSheet({
  error,
  draft,
  setDraft,
  saving,
  prices,
  staff,
  onSave,
}: {
  error?: string;
  draft: StudentDraft | null;
  setDraft: (d: StudentDraft | null) => void;
  saving: boolean;
  prices: PriceItem[];
  staff: StaffMember[];
  onSave: (charges?: StartChargeDraft[]) => void;
}) {
  const [reviewingCharges, setReviewingCharges] = useState(false);
  const [charges, setCharges] = useState<StartChargeDraft[]>([]);
  useEffect(() => {
    setReviewingCharges(false);
    setCharges([]);
  }, [Boolean(draft), draft?.id]);
  if (!draft) return null;
  const set = (key: keyof StudentDraft, value: string | boolean) =>
    setDraft({ ...draft, [key]: value });
  const isAgenturForWork = draft.payerType === "Agentur für Arbeit";
  function openChargeReview() {
    if (isAgenturForWork) {
      void onSave([]);
      return;
    }
    setCharges(startChargesForClasses(draft!.licenseClasses, prices));
    setReviewingCharges(true);
  }
  function changeCharge(index: number, patch: Partial<StartChargeDraft>) {
    setCharges(
      charges.map((charge, chargeIndex) =>
        chargeIndex === index ? { ...charge, ...patch } : charge,
      ),
    );
  }
  const chargeTotal = charges
    .filter((charge) => charge.selected)
    .reduce((sum, charge) => sum + charge.grossAmountCents, 0);
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) setDraft(null);
      }}
    >
      <SheetContent className="student-sheet">
        <SheetHeader className="sheet-title-block">
          <SheetTitle>
            {draft.id
              ? "Fahrschülerakte bearbeiten"
              : "Neuen Fahrschüler erfassen"}
          </SheetTitle>
          {draft.id && `${draft.firstName} ${draft.lastName}`.trim() && (
            // Bleibt beim Scrollen oben stehen, damit immer klar ist, wessen Akte offen ist.
            <p className="sheet-student-name">
              {draft.firstName} {draft.lastName}
              {draft.licenseClasses.length > 0 && (
                <span> · Klassen {draft.licenseClasses.join(", ")}</span>
              )}
            </p>
          )}
          <SheetDescription>
            Alle Angaben können später ergänzt oder korrigiert werden.
            Pflichtfelder sind mit * gekennzeichnet.
          </SheetDescription>
        </SheetHeader>
        {reviewingCharges ? (
          <div className="student-form student-charge-review">
            <section className="registration-costs">
              <div className="registration-costs-head">
                <div>
                  <span>Letzter Schritt</span>
                  <h3>Startleistungen prüfen</h3>

                </div>
                <strong>
                  {(chargeTotal / 100).toLocaleString("de-DE", {
                    style: "currency",
                    currency: "EUR",
                  })}
                </strong>
              </div>
              <div className="student-charge-summary">
                <strong>
                  {draft.firstName} {draft.lastName}
                </strong>
                <span>
                  Fahrerlaubnisklassen {draft.licenseClasses.join(", ")}
                </span>
              </div>
              <div className="registration-cost-table-head">
                <span>Aktiv</span>
                <span>Leistung</span>
                <span>Brutto</span>
                <span>USt.</span>
                <span />
              </div>
              <div className="registration-cost-list">
                {charges.map((charge, index) => (
                  <div
                    className={`registration-cost-row ${charge.selected ? "" : "registration-cost-disabled"}`}
                    key={charge.key}
                  >
                    <label className="check-label" title="Position buchen">
                      <input
                        type="checkbox"
                        checked={charge.selected}
                        onChange={(event) =>
                          changeCharge(index, {
                            selected: event.target.checked,
                          })
                        }
                      />
                      <span className="sr-only">Position verwenden</span>
                    </label>
                    <input
                      className="form-control"
                      aria-label="Leistungsbezeichnung"
                      value={charge.description}
                      onChange={(event) =>
                        changeCharge(index, { description: event.target.value })
                      }
                    />
                    <input
                      className="form-control"
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label="Bruttopreis in Euro"
                      value={(charge.grossAmountCents / 100).toFixed(2)}
                      onChange={(event) =>
                        changeCharge(index, {
                          grossAmountCents: Math.max(
                            0,
                            Math.round((Number(event.target.value) || 0) * 100),
                          ),
                        })
                      }
                    />
                    <SearchableSelect
                      className="form-control"
                      aria-label="Umsatzsteuersatz"
                      value={charge.taxRate}
                      onChange={(event) =>
                        changeCharge(index, {
                          taxRate: Number(event.target.value),
                        })
                      }
                    >
                      <option value={19}>19 %</option>
                      <option value={7}>7 %</option>
                      <option value={0}>0 %</option>
                    </SearchableSelect>
                    <button
                      className="icon-button registration-cost-remove"
                      aria-label="Kostenposition entfernen"
                      onClick={() =>
                        setCharges(
                          charges.filter(
                            (_, chargeIndex) => chargeIndex !== index,
                          ),
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {!charges.length && (
                  <div className="timeline-empty">
                    Für diese Klassen sind noch keine automatischen
                    Startleistungen hinterlegt.
                  </div>
                )}
              </div>
              <button
                className="secondary-button registration-cost-add"
                onClick={() =>
                  setCharges([
                    ...charges,
                    {
                      key: `aufnahme_individuell_${Date.now()}`,
                      description: "",
                      grossAmountCents: 0,
                      taxRate: 19,
                      selected: true,
                    },
                  ])
                }
              >
                <Plus size={16} /> Weitere Position
              </button>
            </section>
          </div>
        ) : (
          <div className="student-form">
            <div className="enrollment-download">
              <div><strong>Anmeldebogen für die Präsenzanmeldung</strong></div>
              <div className="enrollment-download-actions"><a href="/forms/FTG-Anmeldeformular.pdf" download="FTG-Anmeldeformular.pdf" className="secondary-button"><FileText size={17}/> PDF herunterladen</a><a href="/forms/FTG-Anmeldeformular.pdf" target="_blank" rel="noreferrer" className="enrollment-pdf-open">PDF öffnen</a></div>
            </div>
            <FormSection title="Persönliche Daten">
              <div className="form-grid">
                <Field
                  label="Vorname *"
                  value={draft.firstName}
                  set={(v) => set("firstName", v)}
                />
                <Field
                  label="Nachname *"
                  value={draft.lastName}
                  set={(v) => set("lastName", v)}
                />
                <Field
                  label="Geburtsdatum"
                  type="date"
                  value={draft.birthDate}
                  set={(v) => set("birthDate", v)}
                />
                <Field
                  label="Geburtsort"
                  value={draft.birthPlace}
                  set={(v) => set("birthPlace", v)}
                />
                <Field
                  label="Staatsangehörigkeit"
                  value={draft.nationality}
                  set={(v) => set("nationality", v)}
                />
                <Field
                  label="Bevorzugte Sprache"
                  value={draft.language}
                  set={(v) => set("language", v)}
                />
                <SelectField
                  label="Prüfungssprache (Theorie)"
                  value={draft.examLanguage}
                  options={examLanguages.map((item) => item.label)}
                  set={(v) => set("examLanguage", v)}
                />
                <Field
                  label="Mobiltelefon"
                  value={draft.phone}
                  set={(v) => set("phone", v)}
                />
                <Field
                  label="Festnetz"
                  value={draft.landline}
                  set={(v) => set("landline", v)}
                />
                <Field
                  label="E-Mail"
                  type="email"
                  wide
                  value={draft.email}
                  set={(v) => set("email", v)}
                />
              </div>
            </FormSection>
            <FormSection title="Anschrift">
              <div className="form-grid">
                <Field
                  label="Straße"
                  value={draft.street}
                  set={(v) => set("street", v)}
                />
                <Field
                  label="Hausnummer"
                  value={draft.houseNo}
                  set={(v) => set("houseNo", v)}
                />
                <Field
                  label="Postleitzahl"
                  value={draft.postalCode}
                  set={(v) => set("postalCode", v)}
                />
                <Field
                  label="Ort"
                  value={draft.city}
                  set={(v) => set("city", v)}
                />
              </div>
            </FormSection>
            <FormSection title="Ausbildung">
              <div className="form-grid">
                <LicenseClassMultiSelect
                  values={draft.licenseClasses}
                  set={(values) =>
                    setDraft({
                      ...draft,
                      licenseClasses: values,
                      licenseClass: values[0] || "",
                    })
                  }
                />
                <InstructorMultiSelect
                  staff={staff}
                  values={draft.assignedInstructorIds}
                  disabled={draft.status === "archiviert"}
                  set={(values) =>
                    setDraft({ ...draft, assignedInstructorIds: values })
                  }
                />
                <SelectField
                  label="Standort"
                  value={draft.branch}
                  options={branches}
                  set={(v) => set("branch", v)}
                />
                <SelectField
                  label="Aktenstatus"
                  value={draft.status}
                  options={[
                    "interessent",
                    "aktiv",
                    "wartend",
                    "prüfung",
                    "abgeschlossen",
                    "archiviert",
                  ]}
                  set={(v) => set("status", v)}
                />
                <SelectField
                  label="Getriebe"
                  value={draft.transmission}
                  options={["offen", "Schaltung", "Automatik", "B197"]}
                  set={(v) => set("transmission", v)}
                />
                <Field
                  label="Vorhandene Fahrerlaubnis"
                  value={draft.existingLicense}
                  set={(v) => set("existingLicense", v)}
                />
                <Field
                  label="Wunschfahrlehrer"
                  value={draft.preferredInstructor}
                  set={(v) => set("preferredInstructor", v)}
                />
              </div>
            </FormSection>
            <FormSection title="Gesetzliche Vertretung und BF17">
              <div className="form-grid">
                <Field
                  label="Gesetzliche Vertretung 1"
                  value={draft.guardianName}
                  set={(v) => set("guardianName", v)}
                />
                <Field
                  label="Gesetzliche Vertretung 2"
                  value={draft.guardianName2}
                  set={(v) => set("guardianName2", v)}
                />
                <Field
                  label="Telefon"
                  value={draft.guardianPhone}
                  set={(v) => set("guardianPhone", v)}
                />
                <Field
                  label="E-Mail"
                  type="email"
                  value={draft.guardianEmail}
                  set={(v) => set("guardianEmail", v)}
                />
                <Field
                  label="BF17-Begleitperson 1"
                  value={draft.bf17Companion1}
                  set={(v) => set("bf17Companion1", v)}
                />
                <Field
                  label="BF17-Begleitperson 2"
                  value={draft.bf17Companion2}
                  set={(v) => set("bf17Companion2", v)}
                />
                <Field
                  label="BF17-Begleitperson 3"
                  value={draft.bf17Companion3}
                  set={(v) => set("bf17Companion3", v)}
                />
              </div>
            </FormSection>
            <FormSection title="Führerscheinantrag">
              <div className="form-grid">
                <Field
                  label="Antrags-/Prüfauftragsnummer"
                  value={draft.applicationNo}
                  set={(v) => set("applicationNo", v)}
                />
              </div>
            </FormSection>
            <FormSection title="Kostenträger und Abrechnung">

              <div className="form-grid">
                <SelectField
                  label="Zahlerkategorie"
                  value={draft.payerType}
                  options={[
                    "selbstzahler",
                    "Ratenzahler",
                    "Eltern/Familie",
                    "Arbeitgeber",
                    "Agentur für Arbeit",
                    "Jobcenter",
                    "Rentenversicherung",
                    "Berufsgenossenschaft",
                    "sonstiger Kostenträger",
                  ]}
                  set={(v) =>
                    setDraft({
                      ...draft,
                      payerType: v,
                      ...(v === "Ratenzahler" ? { paymentModel: "Ratenzahlung" } : {}),
                      ...(v === "Agentur für Arbeit"
                        ? {
                            paymentModel: "Kostenübernahme",
                            payerName: draft.payerName || "Agentur für Arbeit",
                          }
                        : {}),
                    })
                  }
                />
                <SelectField
                  label="Zahlungsmodell"
                  value={draft.paymentModel}
                  options={[
                    "einzelabrechnung",
                    "Ratenzahlung",
                    "Vorauszahlung/Guthaben",
                    "Kostenübernahme",
                    "Mischfinanzierung",
                  ]}
                  set={(v) => set("paymentModel", v)}
                />
                <Field
                  label="Rechnungsempfänger / Kostenträger"
                  value={draft.payerName}
                  set={(v) => set("payerName", v)}
                />
                <label className="field-label">Zustellungsart für Rechnungen<SearchableSelect className="form-control" value={draft.invoiceDelivery || ""} onChange={e=>set("invoiceDelivery",e.target.value)}><option value="">Nicht festgelegt</option><option>E-Mail</option><option>Post</option><option>Persönliche Übergabe</option></SearchableSelect></label>
                <Field
                  label="Rechnungs-E-Mail"
                  value={draft.billingEmail}
                  set={(v) => set("billingEmail", v)}
                />
                <Field
                  label="Rechnungsanschrift"
                  value={draft.billingStreet}
                  set={(v) => set("billingStreet", v)}
                />
                <Field
                  label="PLZ"
                  value={draft.billingPostalCode}
                  set={(v) => set("billingPostalCode", v)}
                />
                <Field
                  label="Ort"
                  value={draft.billingCity}
                  set={(v) => set("billingCity", v)}
                />
                <Field
                  label="DATEV-Debitorennummer"
                  value={draft.datevDebtorNo}
                  set={(v) => set("datevDebtorNo", v)}
                />
                <Field
                  label="Bildungsgutschein/Kostenzusage"
                  value={draft.voucherNo}
                  set={(v) => set("voucherNo", v)}
                />
                <Field
                  label="Kostenübernahme gültig bis"
                  type="date"
                  value={draft.costApprovalUntil}
                  set={(v) => set("costApprovalUntil", v)}
                />
                <Field
                  label="Kostenlimit in EUR"
                  value={draft.costLimit}
                  set={(v) => set("costLimit", v)}
                />
              </div>
              {isAgenturForWork && (
                <AzavMeasurePicker draft={draft} setDraft={setDraft} />
              )}
            </FormSection>
            <FormSection title="Einwilligungen und Notizen">
              <div className="check-grid">
                <Check
                  label="Datenschutzinformation bestätigt"
                  checked={draft.privacyConsent}
                  set={(v) => set("privacyConsent", v)}
                />
                <Check
                  label="Kontakt per E-Mail/Telefon erlaubt"
                  checked={draft.contactConsent}
                  set={(v) => set("contactConsent", v)}
                />
              </div>
              <label className="field-label mt-4">
                Interne Notiz
                <textarea
                  className="form-control min-h-28 py-3"
                  value={draft.note}
                  onChange={(e) => set("note", e.target.value)}
                />
              </label>
            </FormSection>
          </div>
        )}
        <div className="sheet-footer student-save-footer">
          {error && <p role="alert" className="student-save-error"><CircleAlert size={18} />{error}</p>}
          <button
            className="secondary-button"
            onClick={() =>
              reviewingCharges ? setReviewingCharges(false) : setDraft(null)
            }
          >
            {reviewingCharges ? "Zurück" : "Abbrechen"}
          </button>
          <button
            className="primary-button"
            disabled={
              saving ||
              !draft.firstName ||
              !draft.lastName ||
              !draft.licenseClasses.length ||
              (isAgenturForWork && !draft.azavMeasureId) ||
              (reviewingCharges &&
                charges.some(
                  (charge) => charge.selected && !charge.description.trim(),
                ))
            }
            onClick={() =>
              draft.id
                ? void onSave()
                : reviewingCharges
                  ? void onSave(charges)
                  : openChargeReview()
            }
          >
            {saving
              ? "Wird gespeichert …"
              : draft.id
                ? "Änderungen speichern"
                : isAgenturForWork
                  ? "AZAV-Maßnahme übernehmen und anlegen"
                  : reviewingCharges
                    ? "Startleistungen bestätigen und anlegen"
                    : "Weiter zu Startleistungen"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function RegistrationSheet({
  item,
  close,
  saving,
  prices,
  onAccept,
  onSaveCharges,
}: {
  item: Registration | null;
  close: () => void;
  saving: boolean;
  prices: PriceItem[];
  onAccept: (
    r: Registration,
    charges: StartChargeDraft[],
    confirmDuplicate: boolean,
  ) => void;
  onSaveCharges: (r: Registration, charges: StartChargeDraft[]) => void;
}) {
  const [charges, setCharges] = useState<StartChargeDraft[]>([]);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);
  useEffect(() => {
    setCharges(item ? registrationStartCharges(item, prices) : []);
    setDuplicateConfirmed(false);
  }, [item, prices]);
  const selectedCharges = charges.filter((charge) => charge.selected);
  const startTotal = selectedCharges.reduce(
    (sum, charge) => sum + charge.grossAmountCents,
    0,
  );
  function changeCharge(index: number, patch: Partial<StartChargeDraft>) {
    setCharges(
      charges.map((charge, chargeIndex) =>
        chargeIndex === index ? { ...charge, ...patch } : charge,
      ),
    );
  }
  function addCharge() {
    setCharges([
      ...charges,
      {
        key: `aufnahme_individuell_${Date.now()}`,
        description: "Weitere Startleistung",
        grossAmountCents: 0,
        taxRate: 19,
        selected: true,
      },
    ]);
  }
  return (
    <Sheet
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent className="registration-sheet">
        {item && (
          <>
            <SheetHeader className="sheet-title-block">
              <p className="core-eyebrow">{item.referenceNo}</p>
              <SheetTitle>
                {item.firstName} {item.lastName}
              </SheetTitle>
              <SheetDescription>
                Online-Anmeldung vom{" "}
                {new Date(item.createdAt).toLocaleString("de-DE")}
              </SheetDescription>
            </SheetHeader>
            {item.duplicateStudentId && (
              <div className="duplicate-warning">
                <CircleAlert size={20} />
                <div>
                  <strong>Mögliche Dublette</strong>
                  <span>
                    Zu diesen Angaben existiert bereits eine Fahrschülerakte.
                    Vor der Übernahme bitte prüfen.
                  </span>
                  <label className="duplicate-confirmation">
                    <input
                      type="checkbox"
                      checked={duplicateConfirmed}
                      onChange={(event) =>
                        setDuplicateConfirmed(event.target.checked)
                      }
                    />
                    <span>
                      Daten geprüft: andere Person oder bewusste Übernahme.
                    </span>
                  </label>
                </div>
              </div>
            )}
            <div className="detail-grid">
              <Detail
                label="Fahrerlaubnisklassen"
                value={registrationLicenseClasses(item).join(", ")}
              />
              <Detail label="Wunschstandort" value={item.branch} />
              <Detail label="Geburtsdatum" value={item.birthDate} />
              <Detail label="Telefon" value={item.phone} />
              <Detail label="E-Mail" value={item.email} />
              <Detail label="Quelle" value={item.source} />
              <Detail
                label="Straße"
                value={`${item.data.street ?? ""} ${item.data.houseNo ?? ""}`}
              />
              <Detail
                label="Ort"
                value={`${item.data.postalCode ?? ""} ${item.data.city ?? ""}`}
              />
              <Detail
                label="Kontaktwunsch"
                value={String(item.data.preferredContact ?? "")}
              />
              <Detail
                label="Bemerkung"
                value={String(item.data.note ?? "")}
                wide
              />
            </div>
            <section className="registration-costs">
              <div className="registration-costs-head">
                <div>
                  <span>Automatische Buchung</span>
                  <h3>Startkosten nach der Anmeldung</h3>

                </div>
                <strong>
                  {(startTotal / 100).toLocaleString("de-DE", {
                    style: "currency",
                    currency: "EUR",
                  })}
                </strong>
              </div>
              <div className="registration-cost-table-head">
                <span>Aktiv</span>
                <span>Leistung</span>
                <span>Brutto</span>
                <span>USt.</span>
                <span />
              </div>
              <div className="registration-cost-list">
                {charges.map((charge, index) => (
                  <div
                    className={`registration-cost-row ${charge.selected ? "" : "registration-cost-disabled"}`}
                    key={charge.key}
                  >
                    <label
                      className="check-label"
                      title="Position automatisch buchen"
                    >
                      <input
                        type="checkbox"
                        checked={charge.selected}
                        onChange={(event) =>
                          changeCharge(index, {
                            selected: event.target.checked,
                          })
                        }
                      />
                      <span className="sr-only">Position verwenden</span>
                    </label>
                    <input
                      className="form-control"
                      aria-label="Leistungsbezeichnung"
                      value={charge.description}
                      onChange={(event) =>
                        changeCharge(index, { description: event.target.value })
                      }
                    />
                    <input
                      className="form-control"
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label="Bruttopreis in Euro"
                      value={(charge.grossAmountCents / 100).toFixed(2)}
                      onChange={(event) =>
                        changeCharge(index, {
                          grossAmountCents: Math.max(
                            0,
                            Math.round((Number(event.target.value) || 0) * 100),
                          ),
                        })
                      }
                    />
                    <SearchableSelect
                      className="form-control"
                      aria-label="Umsatzsteuersatz"
                      value={charge.taxRate}
                      onChange={(event) =>
                        changeCharge(index, {
                          taxRate: Number(event.target.value),
                        })
                      }
                    >
                      <option value={19}>19 %</option>
                      <option value={7}>7 %</option>
                      <option value={0}>0 %</option>
                    </SearchableSelect>
                    <button
                      className="icon-button registration-cost-remove"
                      aria-label="Kostenposition entfernen"
                      title="Kostenposition entfernen"
                      onClick={() =>
                        setCharges(
                          charges.filter(
                            (_, chargeIndex) => chargeIndex !== index,
                          ),
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="secondary-button registration-cost-add"
                onClick={addCharge}
              >
                <Plus size={16} /> Weitere Position
              </button>
            </section>
            <div className="sheet-footer">
              <button className="secondary-button" onClick={close}>
                Schließen
              </button>
              <button
                className="secondary-button"
                disabled={
                  saving ||
                  charges.some(
                    (charge) => charge.selected && !charge.description.trim(),
                  )
                }
                onClick={() => void onSaveCharges(item, charges)}
              >
                {saving ? "Wird gespeichert …" : "Startkosten speichern"}
              </button>
              {item.status !== "übernommen" && (
                <button
                  className="primary-button"
                  disabled={
                    saving ||
                    (Boolean(item.duplicateStudentId) && !duplicateConfirmed) ||
                    charges.some(
                      (charge) => charge.selected && !charge.description.trim(),
                    )
                  }
                  onClick={() =>
                    void onAccept(item, charges, duplicateConfirmed)
                  }
                >
                  {saving
                    ? "Wird übernommen …"
                    : item.duplicateStudentId
                      ? "Geprüft und übernehmen"
                      : "Kosten bestätigen und übernehmen"}
                </button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function InvoiceSheet({
  open,
  item,
  close,
  students,
  afterSave,
}: {
  open: boolean;
  item: Invoice | null;
  close: () => void;
  students: Student[];
  afterSave: (text: string) => Promise<void>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const [studentId, setStudentId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [issueDate, setIssueDate] = useState(today);
  const [serviceDate, setServiceDate] = useState(today);
  const [dueDate, setDueDate] = useState(due);
  const [notes, setNotes] = useState("");
  const [positions, setPositions] = useState([
    { description: "", quantity: "1", unitPrice: "", taxRate: "19" },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open || item) return;
    setStudentId("");
    setRecipient("");
    setRecipientAddress("");
    setIssueDate(today);
    setServiceDate(today);
    setDueDate(due);
    setNotes("");
    setPositions([
      { description: "", quantity: "1", unitPrice: "", taxRate: "19" },
    ]);
    setError("");
  }, [open, item]);
  function selectStudent(id: string) {
    setStudentId(id);
    const student = students.find((entry) => entry.id === id);
    if (!student) return;
    const data = student.data ?? {};
    setRecipient(
      String(data.payerName || `${student.firstName} ${student.lastName}`),
    );
    setRecipientAddress(
      [
        data.billingStreet ||
          `${data.street || ""} ${data.houseNo || ""}`.trim(),
        `${data.billingPostalCode || data.postalCode || ""} ${data.billingCity || data.city || ""}`.trim(),
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
  const amounts = positions.reduce(
    (sum, position) => {
      const net = Math.round(
        (Number(position.quantity.replace(",", ".")) || 0) *
          (Number(position.unitPrice.replace(",", ".")) || 0) *
          100,
      );
      return {
        net: sum.net + net,
        tax: sum.tax + Math.round((net * Number(position.taxRate)) / 100),
      };
    },
    { net: 0, tax: 0 },
  );
  async function save() {
    if (!studentId) return;
    setSaving(true);
    setError("");
    const invoiceItems = positions.map((position) => ({
      description: position.description,
      quantity: Number(position.quantity.replace(",", ".")) || 1,
      unitPriceCents: Math.round(
        (Number(position.unitPrice.replace(",", ".")) || 0) * 100,
      ),
      taxRate: Number(position.taxRate),
    }));
    const response = await fetch("/api/invoices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        studentId,
        recipient,
        recipientAddress,
        issueDate,
        serviceDate,
        dueDate,
        notes,
        items: invoiceItems,
      }),
    });
    const result = (await response.json()) as {
      invoiceNo?: string;
      error?: string;
    };
    setSaving(false);
    if (!response.ok)
      setError(result.error ?? "Rechnung konnte nicht angelegt werden.");
    else
      await afterSave(
        `Rechnungsentwurf ${result.invoiceNo ?? ""} wurde angelegt.`,
      );
  }
  async function changeStatus(status: string) {
    if (!item) return;
    let reason = "";
    if (status === "storniert") {
      // Der Grund wird an der Rechnung vermerkt (Nachvollziehbarkeit für Steuerberater/Prüfung).
      const answer = window.prompt(
        `${item.status === "entwurf" ? "Entwurf" : "Rechnung"} ${item.invoiceNo} stornieren.\n\nBitte den Grund eingeben (z. B. „Falscher Betrag“, „Doppelt erstellt“):`,
      );
      if (answer === null) return;
      reason = answer.trim();
      if (reason.length < 3) {
        setError("Bitte einen nachvollziehbaren Stornogrund angeben (mindestens 3 Zeichen).");
        return;
      }
    }
    setSaving(true);
    setError("");
    const response = await fetch(`/api/invoices/${item.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(status === "storniert" ? { status, reason } : { status }),
    });
    const result = (await response.json()) as {
      error?: string;
      reversalInvoiceNo?: string;
    };
    setSaving(false);
    if (!response.ok)
      setError(result.error ?? "Status konnte nicht geändert werden.");
    else
      await afterSave(
        status === "offen"
          ? "Rechnung wurde freigegeben und ist DATEV-bereit."
          : status === "storniert"
            ? result.reversalInvoiceNo
              ? `Rechnung wurde storniert. ${result.reversalInvoiceNo} wurde als DATEV-bereite Stornorechnung angelegt.`
              : "Rechnung wurde storniert."
            : "Rechnung wurde als Entwurf gespeichert.",
      );
  }
  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      <SheetContent className="invoice-sheet">
        <SheetHeader className="sheet-title-block">
          <SheetTitle>{item ? item.invoiceNo : "Neue Rechnung"}</SheetTitle>
          <SheetDescription>
            {item
              ? `Rechnungsstatus: ${displayLabel(item.status)}`
              : "Rechnung mit einzelnen Leistungspositionen vorbereiten."}
          </SheetDescription>
        </SheetHeader>
        {item ? (
          <div className="invoice-detail">
            {item.studentId ? (
              <InvoicePdfFrame invoiceId={item.id} studentId={item.studentId} invoiceNo={item.invoiceNo} draft={item.status === "entwurf"} version={`${item.status}-${item.grossAmountCents}`} />
            ) : (<><div className="invoice-detail-head">
              <div>
                <span>Empfänger</span>
                <strong>{item.recipient}</strong>
                <p>{item.recipientAddress}</p>
              </div>
              <div>
                <span>Rechnungsdatum</span>
                <strong>{formatDate(item.issueDate)}</strong>
                <small>Fällig: {formatDate(item.dueDate)}</small>
              </div>
            </div>
            <div className="invoice-position-head">
              <span>Leistung</span>
              <span>Menge</span>
              <span>Einzel netto</span>
              <span>USt.</span>
              <span>Gesamt brutto</span>
            </div>
            {groupInvoiceLines(item.items || []).map((position, index) => (
              <div
                className="invoice-position-static"
                key={`${position.description}-${index}`}
              >
                <strong>{position.description}</strong>
                <span>{position.quantity.toLocaleString("de-DE")}</span>
                <span>
                  {(position.unitPriceCents / 100).toLocaleString("de-DE", {
                    style: "currency",
                    currency: "EUR",
                  })}
                </span>
                <span className="invoice-position-tax">{position.taxRate} %</span>
                <strong>
                  {(
                    Math.round(
                      position.quantity *
                        position.unitPriceCents *
                        (1 + position.taxRate / 100),
                    ) / 100
                  ).toLocaleString("de-DE", {
                    style: "currency",
                    currency: "EUR",
                  })}
                </strong>
              </div>
            ))}
            <div className="invoice-totals">
              <span>
                Netto{" "}
                <strong>
                  {(item.netAmountCents / 100).toLocaleString("de-DE", {
                    style: "currency",
                    currency: "EUR",
                  })}
                </strong>
              </span>
              <span>
                Umsatzsteuer{" "}
                <strong>
                  {(item.taxAmountCents / 100).toLocaleString("de-DE", {
                    style: "currency",
                    currency: "EUR",
                  })}
                </strong>
              </span>
              <span className="invoice-total">
                Gesamt{" "}
                <strong>
                  {(item.grossAmountCents / 100).toLocaleString("de-DE", {
                    style: "currency",
                    currency: "EUR",
                  })}
                </strong>
              </span>
            </div>
            <div className="invoice-totals">
              <span>{item.status === 'entwurf' ? 'Voraussichtliche Guthabenverrechnung' : 'Verrechnetes Kundenguthaben'}<strong>{(-Number(item.status==='entwurf'?item.projectedCreditCents||0:item.creditAppliedCents||0)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})}</strong></span>
              <span>Weitere Zahlungen<strong>{(-Math.max(0,(item.paidCents||0)-(item.creditAppliedCents||0))/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})}</strong></span>
              <span className="invoice-total">Noch zu zahlen<strong>{(Math.max(0,item.grossAmountCents-(item.paidCents||0)-(item.status==='entwurf'?item.projectedCreditCents||0:0))/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})}</strong></span>
            </div></>)}
            <div className="invoice-totals invoice-totals-compact">
              <span>Bezahlt / verrechnet<strong>{((item.paidCents||0)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})}</strong></span>
              <span className="invoice-total">Noch zu zahlen<strong>{(Math.max(0,item.grossAmountCents-(item.paidCents||0)-(item.status==='entwurf'?item.projectedCreditCents||0:0))/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})}</strong></span>
            </div>
            {item.status==='entwurf'&&<></>}
            {item.notes && (
              <div className="invoice-note">
                <strong>Hinweis</strong>
                <span>{item.notes}</span>
              </div>
            )}
            <div className="invoice-workflow">
              <strong>Nächster Schritt</strong>
              <div>
                {item.status === "entwurf" && (
                  <button
                    className="primary-button"
                    disabled={saving}
                    onClick={() => void changeStatus("offen")}
                  >
                    <CheckCircle2 size={17} /> Rechnung freigeben
                  </button>
                )}
                {item.status !== "storniert" && item.status !== "bezahlt" && (
                  <button
                    className="danger-button"
                    disabled={saving}
                    onClick={() => void changeStatus("storniert")}
                  >
                    <Trash2 size={17} /> Stornieren
                  </button>
                )}
              </div>
            </div>
            {error && (
              <div className="core-message core-message-error">{error}</div>
            )}
          </div>
        ) : (
          <>
            <div className="invoice-form">
              <FormSection title="Empfänger und Termine">
                <div className="form-grid">
                  <label className="field-label wide-field">
                    Fahrschüler *
                    <SearchableSelect
                      className="form-control"
                      value={studentId}
                      onChange={(event) => selectStudent(event.target.value)}
                    >
                      <option value="">Bitte auswählen</option>
                      {students.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.lastName}, {student.firstName} ·{" "}
                          {student.studentNo}
                        </option>
                      ))}
                    </SearchableSelect>
                  </label>
                  <Field
                    label="Rechnungsempfänger *"
                    value={recipient}
                    set={setRecipient}
                  />
                  <label className="field-label">
                    Rechnungsanschrift
                    <textarea
                      className="form-control invoice-address"
                      value={recipientAddress}
                      onChange={(event) =>
                        setRecipientAddress(event.target.value)
                      }
                    />
                  </label>
                  <Field
                    label="Rechnungsdatum"
                    type="date"
                    value={issueDate}
                    set={setIssueDate}
                  />
                  <Field
                    label="Leistungsdatum"
                    type="date"
                    value={serviceDate}
                    set={setServiceDate}
                  />
                  <Field
                    label="Fällig am"
                    type="date"
                    value={dueDate}
                    set={setDueDate}
                  />
                </div>
              </FormSection>
              <FormSection title="Rechnungspositionen">
                <div className="invoice-position-list">
                  {positions.map((position, index) => (
                    <div className="invoice-position-edit" key={index}>
                      <label className="field-label">
                        Leistung
                        <input
                          className="form-control"
                          placeholder="z. B. Fahrstunde Klasse B"
                          value={position.description}
                          onChange={(event) =>
                            setPositions(
                              positions.map((entry, itemIndex) =>
                                itemIndex === index
                                  ? {
                                      ...entry,
                                      description: event.target.value,
                                    }
                                  : entry,
                              ),
                            )
                          }
                        />
                      </label>
                      <label className="field-label">
                        Menge
                        <input
                          className="form-control"
                          inputMode="decimal"
                          value={position.quantity}
                          onChange={(event) =>
                            setPositions(
                              positions.map((entry, itemIndex) =>
                                itemIndex === index
                                  ? { ...entry, quantity: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                        />
                      </label>
                      <label className="field-label">
                        Einzelpreis netto
                        <input
                          className="form-control"
                          inputMode="decimal"
                          placeholder="0,00"
                          value={position.unitPrice}
                          onChange={(event) =>
                            setPositions(
                              positions.map((entry, itemIndex) =>
                                itemIndex === index
                                  ? { ...entry, unitPrice: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                        />
                      </label>
                      <label className="field-label">
                        USt.
                        <SearchableSelect
                          className="form-control"
                          value={position.taxRate}
                          onChange={(event) =>
                            setPositions(
                              positions.map((entry, itemIndex) =>
                                itemIndex === index
                                  ? { ...entry, taxRate: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                        >
                          <option value="19">19 %</option>
                          <option value="7">7 %</option>
                          <option value="0">0 %</option>
                        </SearchableSelect>
                      </label>
                      <div className="invoice-line-total-edit">
                        <span>Gesamt brutto</span>
                        <strong>
                          {(
                            (Number(position.quantity.replace(",", ".")) || 0) *
                            (Number(position.unitPrice.replace(",", ".")) || 0) *
                            (1 + Number(position.taxRate) / 100)
                          ).toLocaleString("de-DE", {
                            style: "currency",
                            currency: "EUR",
                          })}
                        </strong>
                      </div>
                      <button
                        aria-label="Position entfernen"
                        disabled={positions.length === 1}
                        onClick={() =>
                          setPositions(
                            positions.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          )
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className="secondary-button invoice-add-position"
                  onClick={() =>
                    setPositions([
                      ...positions,
                      {
                        description: "",
                        quantity: "1",
                        unitPrice: "",
                        taxRate: "19",
                      },
                    ])
                  }
                >
                  <Plus size={16} /> Position hinzufügen
                </button>
                <div className="invoice-totals">
                  <span>
                    Netto{" "}
                    <strong>
                      {(amounts.net / 100).toLocaleString("de-DE", {
                        style: "currency",
                        currency: "EUR",
                      })}
                    </strong>
                  </span>
                  <span>
                    Umsatzsteuer{" "}
                    <strong>
                      {(amounts.tax / 100).toLocaleString("de-DE", {
                        style: "currency",
                        currency: "EUR",
                      })}
                    </strong>
                  </span>
                  <span className="invoice-total">
                    Gesamt{" "}
                    <strong>
                      {((amounts.net + amounts.tax) / 100).toLocaleString(
                        "de-DE",
                        { style: "currency", currency: "EUR" },
                      )}
                    </strong>
                  </span>
                </div>
              </FormSection>
              <FormSection title="Hinweis">
                <label className="field-label">
                  Text auf der Rechnung
                  <textarea
                    className="form-control min-h-24"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                </label>
              </FormSection>
              {error && (
                <div className="core-message core-message-error">{error}</div>
              )}
            </div>
            <div className="sheet-footer">
              <button className="secondary-button" onClick={close}>
                Abbrechen
              </button>
              <button
                className="primary-button"
                disabled={
                  saving ||
                  !studentId ||
                  !recipient.trim() ||
                  !positions.every(
                    (position) =>
                      position.description.trim() && position.unitPrice,
                  )
                }
                onClick={() => void save()}
              >
                {saving ? "Wird angelegt …" : "Rechnungsentwurf anlegen"}
              </button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AppointmentSheet({
  onPersonalActivity,
  seed,
  open,
  item,
  close,
  students,
  staff,
  vehicles,
  logbookEnabled: legacyLogbookEnabled,
  afterSave,
}: {
  seed:{appointmentDate:string;startTime:string;type?:string;studentId?:string;licenseClass?:string;branch?:string}|null;
  onPersonalActivity:(value:{type:string;title:string;startDate:string;endDate:string;startTime:string;endTime:string;staffId:string;branch:string})=>void;
  open: boolean;
  item: Appointment | null;
  close: () => void;
  students: Student[];
  staff: StaffMember[];
  vehicles: Vehicle[];
  logbookEnabled: boolean;
  afterSave: (text: string) => Promise<void>;
}) {
  const initial = {
    type: "fahrstunde",
    pickupType:"zuhause",pickupAddress:"",
    title: "",
    studentId: "",
    appointmentDate: new Date().toISOString().slice(0, 10),
    startTime: "08:00",
    endTime: "08:45",
    instructor: "",
    vehicle: "",
    branch: branches[0],
    status: "geplant",
    lessonKind: "uebungsfahrt",
    licenseClass: "B",
    theoryKind: "grundstoff",
    coursePart: "theorie",
    examKind: "praktisch",
    examResult: "ausstehend",
    startOdometer: "",
    endOdometer: "",
    note: "",
  };
  const [draft, setDraft] = useState(initial);
  const logbookEnabled=staff.some(person=>`${person.firstName} ${person.lastName}`===draft.instructor&&person.logbookEnabled===true);
  const [attendanceId,setAttendanceId]=useState<string|null>(null);
  const activityOptions=["Bürotätigkeit","Fahrzeugpflege","Werkstatt / Wartung","Tankfahrt","Überführungsfahrt","Vor- und Nachbereitung","Fortbildung", "Urlaub", "Krankheit", "Weitere Personalzeit / Abwesenheit"];
  const [activityChoice,setActivityChoice]=useState("");
  const [createdId,setCreatedId]=useState<string|null>(null);
  const [completionConfirmed,setCompletionConfirmed]=useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      const defaultInstructor = staff.find(
        (person) => person.status === "aktiv",
      );
      setDraft(
        item
          ? {
              type: item.type,
              pickupType:item.pickupType||"zuhause",pickupAddress:item.pickupAddress||"",
              title: item.title,
              studentId: item.studentId ?? "",
              appointmentDate: item.appointmentDate,
              startTime: item.startTime,
              endTime: item.endTime,
              instructor: item.instructor,
              vehicle: item.vehicle,
              branch: item.branch,
              status: item.status,
              lessonKind: item.lessonKind || "uebungsfahrt",
              licenseClass:
                item.licenseClass ||
                students.find((student) => student.id === item.studentId)
                  ?.licenseClass ||
                "B",
              theoryKind: item.theoryKind || "grundstoff",
              coursePart: item.coursePart || "theorie",
              examKind: item.examKind || "praktisch",
              examResult: item.examResult || "ausstehend",
              startOdometer: item.startOdometer
                ? String(item.startOdometer)
                : "",
              endOdometer: item.endOdometer ? String(item.endOdometer) : "",
              note: item.note,
            }
          : {
              ...initial,
              ...(seed?{...seed,endTime:(()=>{const n=Number(seed.startTime.slice(0,2))*60+Number(seed.startTime.slice(3))+45;return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")})()}:{}),
              instructor: defaultInstructor
                ? `${defaultInstructor.firstName} ${defaultInstructor.lastName}`
                : "",
            },
      );
      setAttendanceId(null);setActivityChoice(item && activityOptions.includes(item.title)?item.title:"");setCreatedId(null);setCompletionConfirmed(false);
      setError("");
    }
  }, [open, item, staff, students,seed]);
  const set = (key: keyof typeof draft, value: string) => {
    // Termin verschieben: Ende mit gleicher Dauer (z. B. 45 oder 90 Min.) mitnehmen
    if (key === "startTime" && /^\d{2}:\d{2}$/.test(value) && /^\d{2}:\d{2}$/.test(draft.startTime) && /^\d{2}:\d{2}$/.test(draft.endTime)) {
      const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
      const duration = toMin(draft.endTime) - toMin(draft.startTime);
      if (duration > 0) { const end = Math.min(toMin(value) + duration, 23 * 60 + 59); setDraft({ ...draft, startTime: value, endTime: `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}` }); return; }
    }
    setDraft({ ...draft, [key]: value });
  };
  function selectVehicle(plate: string) {
    const selected = vehicles.find((vehicle) => vehicle.plate === plate);
    setDraft({
      ...draft,
      vehicle: plate,
      startOdometer: selected?.odometer ? String(selected.odometer) : "",
      endOdometer: "",
    });
  }
  async function save() {
    if(item&&item.status==="durchgeführt"&&["theorie","kurs"].includes(item.type)){setAttendanceId(item.id);return;}
    if(draft.type==="fahrstunde"&&draft.status==="durchgeführt"&&!completionConfirmed){setError("Bitte die Durchführung und Unterrichtsangaben bestätigen.");return;}
    setSaving(true);
    setError("");
    const completeGroup=["theorie","kurs"].includes(draft.type)&&draft.status==="durchgeführt";
    try {
    const targetId=item?.id||createdId;
    const response = await fetch(
      targetId ? `/api/appointments/${targetId}` : "/api/appointments",
      {
        method: targetId ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(completeGroup?{...draft,status:"geplant"}:draft),
      },
    );
    const result = (await response.json()) as { error?: string;id?:string };
    if(response.ok && !targetId && result.id){
      setCreatedId(result.id);
      if(!completeGroup && draft.status!=="geplant"){
        const completed=await fetch(`/api/appointments/${result.id}`,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(draft)});
        if(!completed.ok){const issue=await completed.json() as {error?:string};setError(issue.error||"Termin ist gespeichert; Abschluss bitte erneut versuchen.");return;}
      }
    }
    if (!response.ok)
      setError(result.error ?? "Termin konnte nicht gespeichert werden.");
    else if(completeGroup) setAttendanceId(targetId||result.id||null);
    else
      await afterSave(
        item
          ? "Termin wurde aktualisiert."
          : "Termin wurde gespeichert und im Kalender eingetragen.",
      );
    } catch {setError("Verbindung unterbrochen. Bitte Kalender prüfen, bevor ein neuer Termin angelegt wird.");} finally {setSaving(false);}
  }
  async function removeAppointment() {
    if (!item) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/appointments/${item.id}`, {
        method: "DELETE",
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok)
        setError(result.error ?? "Termin konnte nicht gelöscht werden.");
      else await afterSave("Termin wurde gelöscht.");
    } catch {
      setError(
        "Termin konnte nicht gelöscht werden. Bitte Verbindung prüfen und erneut versuchen.",
      );
    } finally {
      setSaving(false);
    }
  }
  const theoryExam =
    draft.type === "pruefung" && draft.examKind === "theoretisch";
  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      <SheetContent className="registration-sheet">
        <SheetHeader className="sheet-title-block">
          <SheetTitle>
            {item ? "Termin bearbeiten" : "Neuen Termin planen"}
          </SheetTitle>
          <SheetDescription>
            {item
              ? "Datum, Zeit, Zuordnung, Fahrzeug und Auswertungsmerkmale können geändert werden."
              : "Die Auswertungsmerkmale werden direkt mit dem Termin gespeichert."}
          </SheetDescription>
        </SheetHeader>
        {attendanceId&&<LessonParticipants appointmentId={attendanceId} students={students} onClose={()=>{setAttendanceId(null);void afterSave("Teilnahmeerfassung abgebrochen; der gespeicherte Termin bleibt erhalten.")}} onSaved={async()=>{setAttendanceId(null);await afterSave("Unterricht und Teilnahmen wurden gespeichert.")}}/>}
        <div className="simple-form calendar-entry-form">
<h3>1. Terminierung</h3><div className="form-grid">            <SelectField
              label="Terminart"
              value={draft.type}
              options={[
                "fahrstunde",
                "theorie",
                "pruefung",
                "beratung",
                "kurs",
                "sonstiges",
              ]}
              set={(value) => {setActivityChoice("");setCompletionConfirmed(false);setDraft({...draft,type:value,title:"",studentId:"",vehicle:"",startOdometer:"",endOdometer:"",status:"geplant"});}}
            />
            <Field
              label="Datum"
              type="date"
              value={draft.appointmentDate}
              set={(value) => set("appointmentDate", value)}
            />
            {!theoryExam && (
              <>
                <Field
                  label="Beginn"
                  type="time"
                  value={draft.startTime}
                  set={(value) => set("startTime", value)}
                />
                <Field
                  label="Ende"
                  type="time"
                  value={draft.endTime}
                  set={(value) => set("endTime", value)}
                />
              </>
            )}
</div><h3>2. {draft.type === "fahrstunde" ? "Fahrstunde und Abholung" : draft.type === "theorie" ? "Unterricht" : "Angaben zum Termin"}</h3><div className="form-grid">{!["theorie","sonstiges"].includes(draft.type)&&(<label className="field-label field-wide">
              Fahrschüler
              <SearchableSelect
                className="form-control"
                value={draft.studentId}
                onChange={(event) => {
                  const selected = students.find(
                    (student) => student.id === event.target.value,
                  );
                  setDraft({
                    ...draft,
                    studentId: event.target.value,
                    licenseClass: selected?.licenseClass || draft.licenseClass,
                  });
                }}
              >
                <option value="">Kein Fahrschüler / Gruppentermin</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.lastName}, {student.firstName} · Klassen{" "}
                    {studentLicenseClasses(student).join(", ")}
                  </option>
                ))}
              </SearchableSelect>
            </label>)}{draft.type==="fahrstunde" && <BookingContractNotice student={students.find(s=>s.id===draft.studentId)} day={draft.appointmentDate} />}            {["fahrstunde", "theorie", "pruefung", "kurs"].includes(
              draft.type,
            ) && (
              <SelectField
                label="Fahrerlaubnisklasse"
                value={draft.licenseClass}
                options={classes}
                set={(value) => set("licenseClass", value)}
              />
            )}
            {draft.type === "fahrstunde" && (
              <>
                <label className="field-label">
                  Art der Fahrstunde
                  <SearchableSelect
                    className="form-control"
                    value={draft.lessonKind}
                    onChange={(event) => set("lessonKind", event.target.value)}
                  >
                    <option value="uebungsfahrt">Übungsfahrt</option>
                    <option value="grundfahraufgabe">Grundfahraufgaben</option>
                    <option value="ueberland">Überlandfahrt</option>
                    <option value="autobahn">Autobahnfahrt</option>
                    <option value="dunkelheit">Nachtfahrt</option>
                    <option value="unterweisung">Unterweisung</option>
                    <option value="pruefungsfahrt">Prüfungsfahrt</option>
                    <option value="testfahrt">Testfahrt</option>
                    <option value="perfektionsfahrt">Perfektionsfahrt</option>
                  </SearchableSelect>
                </label>
              </>
            )}
            {draft.type === "theorie" && (
              <SelectField
                label="Theoriestoff"
                value={draft.theoryKind}
                options={["grundstoff", "spezialstoff"]}
                set={(value) => setDraft({...draft,theoryKind:value,title:""})}
              />
            )}
            <SelectField
              label="Standort"
              value={draft.branch}
              options={branches}
              set={(value) => set("branch", value)}
            />
{draft.type === "theorie" && <label className="field-label field-wide">Thema<input className="form-control" list="calendar-theory-topics" value={draft.title} onChange={e=>set("title",e.target.value)} placeholder="Thema auswählen oder eigenes Thema eingeben"/><datalist id="calendar-theory-topics">{lessonsForClass(draft.licenseClass,draft.theoryKind === "grundstoff" ? "theorie_grundstoff" : "theorie_zusatzstoff").map(t=><option key={t} value={t}/>)}</datalist></label>}{draft.type === "sonstiges" && <><label className="field-label field-wide">Art der Tätigkeit<SearchableSelect className="form-control" value={activityChoice} onChange={e=>{const value=e.target.value;const personal=({Urlaub:"urlaub",Krankheit:"krankheit",Fortbildung:"fortbildung","Weitere Personalzeit / Abwesenheit":"sonstiges"} as Record<string,string>)[value];if(personal&&!item&&!createdId){onPersonalActivity({type:personal,title:value,startDate:draft.appointmentDate,endDate:draft.appointmentDate,startTime:["urlaub","krankheit"].includes(personal)?"":draft.startTime,endTime:["urlaub","krankheit"].includes(personal)?"":draft.endTime,staffId:staff.find(p=>`${p.firstName} ${p.lastName}`===draft.instructor)?.id||"",branch:draft.branch});return;}setActivityChoice(value);set("title",value);}}><option value="">Andere Tätigkeit / Freitext</option>{activityOptions.map(v=><option key={v} value={v}>{v}</option>)}</SearchableSelect></label>{!activityChoice&&<Field label="Tätigkeit beschreiben" value={draft.title} set={v=>set("title",v)}/>}</>}{!["theorie","sonstiges"].includes(draft.type)&&(<Field
              label="Titel"
              value={draft.title}
              set={(value) => set("title", value)}
            />)}            {draft.type === "kurs" && (
              <SelectField
                label="Kursteil"
                value={draft.coursePart}
                options={["theorie", "praxis"]}
                set={(value) => set("coursePart", value)}
              />
            )}
            {draft.type === "pruefung" && (
              <>
                <SelectField
                  label="Prüfungsart"
                  value={draft.examKind}
                  options={["theoretisch", "praktisch"]}
                  set={(value) =>
                    setDraft({
                      ...draft,
                      examKind: value,
                      ...(value === "theoretisch"
                        ? {
                            startTime: "",
                            endTime: "",
                            instructor: "",
                            vehicle: "",
                            startOdometer: "",
                            endOdometer: "",
                          }
                        : {
                            startTime: draft.startTime || "08:00",
                            endTime: draft.endTime || "08:45",
                          }),
                    })
                  }
                />
                <SelectField
                  label="Prüfungsergebnis"
                  value={draft.examResult}
                  options={["ausstehend", "bestanden", "nicht_bestanden"]}
                  set={(value) => set("examResult", value)}
                />
              </>
            )}
</div>          {draft.type==="fahrstunde"&&<div className="form-grid"><label className="field-label">Abholort<SearchableSelect className="form-control" value={draft.pickupType} onChange={e=>set("pickupType",e.target.value)}><option value="zuhause">Zu Hause</option><option value="schule">Schule</option><option value="arbeit">Arbeit</option><option value="anderer">Anderer Ort</option></SearchableSelect></label><Field label={draft.pickupType==="anderer"?"Abholort / Adresse (Freitext)":"Adresse / Treffpunkt (optional)"} value={draft.pickupAddress} set={v=>set("pickupAddress",v)}/></div>}
{draft.type==="fahrstunde"&&(item?.id||createdId)&&!["abgesagt","nicht_erschienen"].includes(draft.status)?<RideAlongPanel appointmentId={(item?.id||createdId) as string} appointmentDate={draft.appointmentDate} driverId={draft.studentId} api={fetchApi}/>:draft.type==="fahrstunde"&&!item?.id&&!createdId?<p className="record-note">Beifahrer (Bildungsmaßnahme) können nach dem ersten Speichern eingetragen werden.</p>:null}
<h3>3. Personal und Fahrzeug</h3><div className="form-grid">            {!theoryExam && (
              <label className="field-label">
                Fahrlehrer / Dozent
                <SearchableSelect
                  className="form-control"
                  value={draft.instructor}
                  onChange={(event) => set("instructor", event.target.value)}
                >
                  <option value="">Nicht zugeordnet</option>
                  {staff
                    .filter(
                      (person) =>
                        person.status === "aktiv" ||
                        `${person.firstName} ${person.lastName}` ===
                          draft.instructor,
                    )
                    .map((person) => (
                      <option
                        key={person.id}
                        value={`${person.firstName} ${person.lastName}`}
                      >
                        {person.lastName}, {person.firstName} · {person.role}
                      </option>
                    ))}
                </SearchableSelect>
              </label>
            )}
            {!theoryExam && draft.type !== "theorie" && (
              <label className="field-label">
                Fahrzeug
                <SearchableSelect
                  className="form-control"
                  value={draft.vehicle}
                  onChange={(event) => selectVehicle(event.target.value)}
                >
                  <option value="">Nicht erforderlich</option>
                  {vehicles
                    .filter(
                      (vehicle) =>
                        vehicle.status === "aktiv" ||
                        vehicle.plate === draft.vehicle,
                    )
                    .map((vehicle) => (
                      <option key={vehicle.id} value={vehicle.plate}>
                        {vehicle.plate} · {vehicle.brand} {vehicle.model} ·{" "}
                        {vehicle.odometer.toLocaleString("de-DE")} km
                      </option>
                    ))}
                </SearchableSelect>
              </label>
            )}
            {logbookEnabled && !theoryExam && draft.type !== "theorie" && draft.vehicle && (
              <>
                <Field
                  label="Kilometerstand Beginn"
                  type="number"
                  value={draft.startOdometer}
                  set={(value) => set("startOdometer", value)}
                />
                <Field
                  label="Kilometerstand Ende"
                  type="number"
                  value={draft.endOdometer}
                  set={(value) => set("endOdometer", value)}
                />
                <div className="field-wide activity-help">
                  <Gauge size={17} />
                  <span>
                    Der aktuelle Fahrzeugstand wird als Beginn vorgeschlagen.
                    Die Kilometer werden dem ausgewählten Fahrzeug und diesem
                    Termin zugeordnet.
                  </span>
                </div>
              </>
            )}
</div><h3>4. Durchführung</h3><div className="form-grid">            <SelectField
              label="Status"
              value={draft.status}
              options={[
                "geplant",
                "bestätigt",
                "durchgeführt",
                "nicht_erschienen",
                "abgesagt",
              ]}
              set={(value) => set("status", value)}
            />
</div>{draft.status === "durchgeführt" && draft.type === "fahrstunde" && <div className="activity-help"><label><input type="checkbox" checked={completionConfirmed} onChange={e=>setCompletionConfirmed(e.target.checked)}/> Durchführung bestätigen: Schüler, Klasse, Fahrstundenart, tatsächliche Zeiten{logbookEnabled ? " und Kilometer" : ""} sind geprüft. Die Fahrstunde wird im Ausbildungsnachweis und als Leistung im Schülerkonto gespeichert.</label></div>}{draft.status === "durchgeführt" && draft.type === "theorie" && <></>}          <label className="field-label">
            {draft.type === "fahrstunde" && draft.status === "durchgeführt" ? "Unterrichtsinhalte / Verlauf der Fahrstunde" : "Notiz"}
            <textarea
              className="form-control min-h-28 py-3"
              value={draft.note}
              onChange={(event) => set("note", event.target.value)}
            />
          </label>
          {draft.type === "fahrstunde" && logbookEnabled && (
            <div className="activity-help">
              <CircleAlert size={17} />
              <span>
                Die Kilometererfassung dient zunächst der Ausbildungs- und
                Fuhrparkdokumentation. Für ein steuerliches Fahrtenbuch sind
                zusätzliche Pflichtangaben und eine unveränderbare
                Änderungshistorie erforderlich.
              </span>
            </div>
          )}
        {open&&item&&["theorie","kurs"].includes(item.type)&&item.status==="durchgeführt"&&<RecordedLessonParticipants key={item.id} appointmentId={item.id}/>}
        {item&&["theorie","kurs"].includes(item.type)&&item.status==="durchgeführt"&&<button className="secondary-button" onClick={()=>setAttendanceId(item.id)}>Teilnehmer anzeigen / ergänzen</button>}
          {error && (
            <div className="core-message core-message-error sheet-error">
              <CircleAlert size={17} />
              {error}
            </div>
          )}
        </div>
        <div className="sheet-footer">
          {item && (
            <DeleteConfirm
              label="Termin löschen"
              title="Termin wirklich löschen?"
              description="Die Fahrstunde oder der Termin wird dauerhaft aus dem Kalender entfernt."
              onDelete={removeAppointment}
            />
          )}
          <button className="secondary-button" onClick={close}>
            Abbrechen
          </button>
          <button
            className="primary-button"
            disabled={
              saving ||
              !draft.appointmentDate ||
              (["pruefung","fahrstunde"].includes(draft.type) && !draft.studentId) ||
              (["theorie","sonstiges"].includes(draft.type) && !draft.title.trim()) ||
              (draft.type==="fahrstunde" && draft.status==="durchgeführt" && !completionConfirmed) ||
              (!theoryExam && (!draft.startTime || !draft.endTime))
            }
            onClick={() => void save()}
          >
            {saving
              ? "Wird geprüft …"
              : draft.status==="durchgeführt" ? (["theorie","kurs"].includes(draft.type)?"Teilnehmer auswählen":draft.type==="fahrstunde"?"Durchführung und Leistung buchen":"Durchführung speichern") : item
                ? "Änderungen speichern"
                : "Termin speichern"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ActivitySheet({
  seed,
  onBack,
  open,
  item,
  close,
  staff,
  vehicles,
  templates,
  afterSave,
}: {
  seed:{type:string;title:string;startDate:string;endDate:string;startTime:string;endTime:string;staffId:string;branch:string}|null;
  onBack:(date:string,time:string)=>void;
  open: boolean;
  item: StaffActivity | null;
  close: () => void;
  staff: StaffMember[];
  vehicles: Vehicle[];
  templates: ActivityTemplate[];
  afterSave: (text: string) => Promise<void>;
}) {
  const [form, setForm] = useState(emptyActivity);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      const template = templates
        .filter((entry) => entry.active)
        .sort((a, b) => a.sortOrder - b.sortOrder)[0];
      const defaultStaff = staff.find((person) => person.status === "aktiv");
      setForm(
        item
          ? {
              ...emptyActivity,
              ...item,
              templateId: "",
              startOdometer: item.startOdometer
                ? String(item.startOdometer)
                : "",
              endOdometer: item.endOdometer ? String(item.endOdometer) : "",
            }
          : seed ? {...emptyActivity,...seed,staffId:seed.staffId||defaultStaff?.id||""} : template
            ? {
                ...emptyActivity,
                staffId: defaultStaff?.id ?? "",
                templateId: template.id,
                type: template.type,
                title: template.name,
                startTime: template.allDay ? "" : template.defaultStartTime,
                endTime: template.allDay ? "" : template.defaultEndTime,
                isPaid: template.isPaid,
                requiresProof: template.requiresProof,
                isPrivate: template.isPrivate,
              }
            : { ...emptyActivity, staffId: defaultStaff?.id ?? "" },
      );
      setError("");
    }
  }, [open, item, templates, staff, seed]);
  const set = (key: keyof typeof emptyActivity, value: string) =>
    setForm({ ...form, [key]: value });
  function selectVehicle(plate: string) {
    const selected = vehicles.find((vehicle) => vehicle.plate === plate);
    setForm({
      ...form,
      vehicle: plate,
      startOdometer: selected?.odometer ? String(selected.odometer) : "",
      endOdometer: "",
    });
  }
  function selectTemplate(id: string) {
    const template = templates.find((item) => item.id === id);
    if (!template) {
      setForm({
        ...form,
        templateId: "",
        type: "sonstiges",
        title: "",
        startTime: "",
        endTime: "",
        isPaid: true,
        requiresProof: false,
        isPrivate: false,
      });
      return;
    }
    setForm({
      ...form,
      templateId: id,
      type: template.type,
      title: template.name,
      startTime: template.allDay ? "" : template.defaultStartTime,
      endTime: template.allDay ? "" : template.defaultEndTime,
      isPaid: template.isPaid,
      requiresProof: template.requiresProof,
      isPrivate: template.isPrivate,
    });
  }
  async function save() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        form.id ? `/api/staff-activities/${form.id}` : "/api/staff-activities",
        {
          method: form.id ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) setError(result.error ?? "Speichern nicht möglich.");
      else
        await afterSave(
          form.id
            ? "Tätigkeit oder Abwesenheit wurde aktualisiert."
            : "Tätigkeit oder Abwesenheit wurde eingetragen.",
        );
    } catch {
      setError(
        "Speichern nicht möglich. Bitte Verbindung prüfen und erneut versuchen.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function removeActivity() {
    if (!form.id) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/staff-activities/${form.id}`, {
        method: "DELETE",
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok)
        setError(result.error ?? "Eintrag konnte nicht gelöscht werden.");
      else await afterSave("Tätigkeit oder Abwesenheit wurde gelöscht.");
    } catch {
      setError(
        "Eintrag konnte nicht gelöscht werden. Bitte Verbindung prüfen und erneut versuchen.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      <SheetContent className="registration-sheet">
        <SheetHeader className="sheet-title-block">
          <SheetTitle>
            {form.id
              ? "Sonstige Tätigkeit bearbeiten"
              : "Neuer Termin · Sonstige Tätigkeiten"}
          </SheetTitle>
          <SheetDescription>
            {form.id
              ? "Zeitraum, Zuordnung und Angaben für die Arbeitszeitauswertung können geändert werden."
              : "Der Eintrag erscheint sofort in der Mitarbeiterplanung und blockiert bei Bedarf neue Termine."}
          </SheetDescription>
        </SheetHeader>
        {!item&&<button className="secondary-button" onClick={()=>onBack(form.startDate,form.startTime)}>Zurück zur Terminart</button>}
        <div className="simple-form">
          <div className="form-grid">
            <label className="field-label field-wide">
              Mitarbeiter
              <SearchableSelect
                className="form-control"
                value={form.staffId}
                onChange={(event) => set("staffId", event.target.value)}
              >
                <option value="">Bitte auswählen</option>
                {staff
                  .filter(
                    (person) =>
                      person.status !== "inaktiv" || person.id === form.staffId,
                  )
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.lastName}, {person.firstName} · {person.role}
                    </option>
                  ))}
              </SearchableSelect>
            </label>
            <label className="field-label field-wide">
              Tätigkeitsvorlage
              <SearchableSelect
                className="form-control"
                value={form.templateId}
                onChange={(event) => selectTemplate(event.target.value)}
              >
                <option value="">Ohne Vorlage / freie Eingabe</option>
                {templates
                  .filter((template) => template.active)
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                      {template.allDay
                        ? " · ganztägig"
                        : ` · ${template.defaultStartTime}–${template.defaultEndTime}`}
                    </option>
                  ))}
              </SearchableSelect>
            </label>
            <Field
              label="Bezeichnung *"
              wide
              value={form.title}
              set={(value) => set("title", value)}
            />
            <Field
              label="Beginn"
              type="date"
              value={form.startDate}
              set={(value) => {
                setForm({
                  ...form,
                  startDate: value,
                  endDate: form.endDate < value ? value : form.endDate,
                });
              }}
            />
            <Field
              label="Ende"
              type="date"
              value={form.endDate}
              set={(value) => set("endDate", value)}
            />
            <Field
              label="Uhrzeit von (optional)"
              type="time"
              value={form.startTime}
              set={(value) => set("startTime", value)}
            />
            <Field
              label="Uhrzeit bis (optional)"
              type="time"
              value={form.endTime}
              set={(value) => set("endTime", value)}
            />
            <label className="field-label">
              Standort
              <SearchableSelect
                className="form-control"
                value={form.branch}
                onChange={(event) => set("branch", event.target.value)}
              >
                <option value="">Standortübergreifend</option>
                {branches.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </SearchableSelect>
            </label>
            <SelectField
              label="Status"
              value={form.status}
              options={["geplant", "bestätigt", "abgesagt"]}
              set={(value) => set("status", value)}
            />
            <label className="field-label field-wide">
              Fahrzeug (optional)
              <SearchableSelect
                className="form-control"
                value={form.vehicle}
                onChange={(event) => selectVehicle(event.target.value)}
              >
                <option value="">Kein Fahrzeug</option>
                {vehicles
                  .filter(
                    (vehicle) =>
                      vehicle.status === "aktiv" ||
                      vehicle.plate === form.vehicle,
                  )
                  .map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.plate}>
                      {vehicle.plate} · {vehicle.brand} {vehicle.model} ·{" "}
                      {vehicle.odometer.toLocaleString("de-DE")} km
                    </option>
                  ))}
              </SearchableSelect>
            </label>
            {staff.some(person=>person.id===form.staffId&&person.logbookEnabled===true) && form.vehicle && (
              <>
                <Field
                  label="Kilometerstand Beginn"
                  type="number"
                  value={form.startOdometer}
                  set={(value) => set("startOdometer", value)}
                />
                <Field
                  label="Kilometerstand Ende"
                  type="number"
                  value={form.endOdometer}
                  set={(value) => set("endOdometer", value)}
                />
                <div className="field-wide activity-help">
                  <Gauge size={17} />
                  <span>
                    Der aktuelle Fahrzeugstand wird als Beginn vorgeschlagen.
                    Die gefahrenen Kilometer werden diesem Tätigkeitseintrag
                    zugeordnet.
                  </span>
                </div>
              </>
            )}
            <div className="field-wide activity-flags-card">
              <strong>Auswertung</strong>
              <ActivityFlags
                value={form}
                setValue={(next) => setForm({ ...form, ...next })}
              />

            </div>
          </div>
          <div className="activity-help">
            <Clock3 size={17} />
            <span>
              Eine Vorlage übernimmt Zeit und Auswertung. Beides kann für diesen
              Eintrag geändert werden. Ohne Uhrzeit wird der gesamte Tag
              blockiert.
            </span>
          </div>
          <label className="field-label">
            Notiz
            <textarea
              className="form-control min-h-28 py-3"
              value={form.note}
              onChange={(event) => set("note", event.target.value)}
            />
          </label>
          {error && (
            <div className="core-message core-message-error sheet-error">
              <CircleAlert size={17} />
              {error}
            </div>
          )}
        </div>
        <div className="sheet-footer">
          {form.id && (
            <DeleteConfirm
              label="Eintrag löschen"
              title="Eintrag wirklich löschen?"
              description="Die Tätigkeit oder Abwesenheit wird dauerhaft aus dem Kalender entfernt."
              onDelete={removeActivity}
            />
          )}
          <button className="secondary-button" onClick={close}>
            Abbrechen
          </button>
          <button
            className="primary-button"
            disabled={
              saving ||
              !form.staffId ||
              !form.title.trim() ||
              !form.startDate ||
              !form.endDate
            }
            onClick={() => void save()}
          >
            {saving
              ? "Wird gespeichert …"
              : form.id
                ? "Änderungen speichern"
                : "Eintrag speichern"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// Monatsmodell der Fahrlehrer: z. B. 195 Stunden à 45 Min. auf 25 Arbeitstage im Monat verteilt.
const MONTH_WORKDAYS = 25;
/** Zahlenfeld, das während der Eingabe den Text behält (z. B. „6,“) und erst gültige Zahlen weitergibt. */
function LinkedNumberInput({ value, max, decimals, onValue, disabled }: { value: number; max: number; decimals?: boolean; onValue: (v: number) => void; disabled?: boolean }) {
  const shown = decimals ? String(value).replace(".", ",") : String(value);
  const [text, setText] = useState(shown);
  const [editing, setEditing] = useState(false);
  return (
    <input
      className="form-control"
      disabled={disabled}
      inputMode={decimals ? "decimal" : "numeric"}
      value={editing ? text : shown}
      onFocus={() => { setText(shown); setEditing(true); }}
      onBlur={() => setEditing(false)}
      onChange={(event) => {
        const raw = event.target.value.replace(/[^0-9,.]/g, "");
        setText(raw);
        const n = Number(raw.replace(",", "."));
        if (raw !== "" && Number.isFinite(n)) onValue(Math.max(0, Math.min(max, n)));
      }}
    />
  );
}

/** ISO-Kalenderwoche (KW) eines Datums. */
function calendarWeek(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}
function StaffSheet({
  draft,
  close,
  afterSave,
}: {
  draft: StaffDraft | null;
  close: () => void;
  afterSave: (text: string) => Promise<void>;
}) {
  const [form, setForm] = useState<StaffDraft>(emptyStaff);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (draft) {
      setForm(draft);
      setError("");
    }
  }, [draft]);
  const set = (key: keyof StaffDraft, value: string) =>
    setForm({ ...form, [key]: value });
  const locked = Boolean(form.synced);
  async function save() {
    setSaving(true);
    setError("");
    const response = await fetch(
      form.id ? `/api/staff/${form.id}` : "/api/staff",
      {
        method: form.id ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      },
    );
    const result = (await response.json()) as { error?: string };
    setSaving(false);
    if (!response.ok) setError(result.error ?? "Speichern nicht möglich.");
    else
      await afterSave(
        form.id
          ? "Mitarbeiter wurde aktualisiert."
          : "Mitarbeiter wurde angelegt.",
      );
  }
  return (
    <Sheet
      open={Boolean(draft)}
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      <SheetContent className="registration-sheet">
        <SheetHeader className="sheet-title-block">
          <SheetTitle>
            {form.id ? "Mitarbeiter bearbeiten" : "Mitarbeiter anlegen"}
          </SheetTitle>
          <SheetDescription>
            Stammdaten für Planung, Standorte und spätere Personalmodule.
          </SheetDescription>
        </SheetHeader>
        <div className="simple-form">
          {locked && (
            <p className="staff-synced-note">
              Name, Rolle, Kontakt, Standort, Klassen, Monatsstunden und Austritt werden in der{" "}
              <strong>Fahrschulverwaltung</strong> gepflegt und automatisch übernommen. Bitte dort ändern.
            </p>
          )}
          <div className="form-grid">
            <Field
              label="Vorname *"
              disabled={locked}
              value={form.firstName}
              set={(value) => set("firstName", value)}
            />
            <Field
              label="Nachname *"
              disabled={locked}
              value={form.lastName}
              set={(value) => set("lastName", value)}
            />
            <Field
              label="Personalnummer"
              value={form.employeeNo}
              set={(value) => set("employeeNo", value)}
            />
            <SelectField
              label="Rolle"
              disabled={locked}
              value={form.role}
              options={[
                "Fahrlehrer",
                "Dozent",
                "Externer Dozent",
                "Verwaltungsleitung",
                "Büro",
                "Standortleitung",
                "Geschäftsleitung",
                "Buchhaltung",
                "Fuhrpark",
              ]}
              set={(value) => set("role", value)}
            />
            <Field
              label="Telefon"
              disabled={locked}
              value={form.phone}
              set={(value) => set("phone", value)}
            />
            <Field
              label="E-Mail"
              disabled={locked}
              type="email"
              value={form.email}
              set={(value) => set("email", value)}
            />
            <Field
              label="Standorte (kommagetrennt)"
              disabled={locked}
              wide
              value={form.branches}
              set={(value) => set("branches", value)}
            />
            <Field
              label="Fahrerlaubnisklassen (kommagetrennt)"
              disabled={locked}
              wide
              value={form.licenseClasses}
              set={(value) => set("licenseClasses", value)}
            />
            <Field
              label="Qualifikationen (kommagetrennt)"
              wide
              value={form.qualifications}
              set={(value) => set("qualifications", value)}
            />
            <label className="field-label staff-month-units">
              Monatsstunden à 45 Min.
              <LinkedNumberInput
                value={Math.round((Number(form.dailyTargetMinutes) || 0) * MONTH_WORKDAYS / 45)}
                max={400}
                disabled={locked}
                onValue={(units) => set("dailyTargetMinutes", String(Math.round((units * 45) / MONTH_WORKDAYS)))}
              />
              <small>Verteilt auf {MONTH_WORKDAYS} Arbeitstage im Monat</small>
            </label>
            <label className="field-label staff-month-units">
              Stunden pro Urlaubs-/Krankheitstag
              <LinkedNumberInput
                value={Math.round(((Number(form.dailyTargetMinutes) || 0) / 60) * 100) / 100}
                max={24}
                decimals
                disabled={locked}
                onValue={(hours) => set("dailyTargetMinutes", String(Math.round(hours * 60)))}
              />
              <small>
                = {Math.floor((Number(form.dailyTargetMinutes) || 0) / 60)} Std. {(Number(form.dailyTargetMinutes) || 0) % 60} Min. · zählt bei ganztägigen Einträgen ohne Uhrzeit
              </small>
            </label>
            <SelectField
              label="Status"
              disabled={locked}
              value={form.status}
              options={["aktiv", "abwesend", "inaktiv"]}
              set={(value) => set("status", value)}
            />
          </div>
          <label className="field-label">
            Interne Notiz
            <textarea
              className="form-control min-h-28 py-3"
              value={form.note}
              onChange={(event) => set("note", event.target.value)}
            />
          </label>
          {error && (
            <div className="core-message core-message-error sheet-error">
              <CircleAlert size={17} />
              {error}
            </div>
          )}
        </div>
        <div className="sheet-footer">
          <button className="secondary-button" onClick={close}>
            Abbrechen
          </button>
          <button
            className="primary-button"
            disabled={saving || !form.firstName || !form.lastName}
            onClick={() => void save()}
          >
            {saving ? "Wird gespeichert …" : "Mitarbeiter speichern"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function VehicleSheet({
  draft,
  close,
  afterSave,
}: {
  draft: VehicleDraft | null;
  close: () => void;
  afterSave: (text: string) => Promise<void>;
}) {
  const [form, setForm] = useState<VehicleDraft>(emptyVehicle);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (draft) {
      setForm(draft);
      setError("");
    }
  }, [draft]);
  const set = (key: keyof VehicleDraft, value: string) =>
    setForm({ ...form, [key]: value });
  async function save() {
    setSaving(true);
    setError("");
    const response = await fetch(
      form.id ? `/api/vehicles/${form.id}` : "/api/vehicles",
      {
        method: form.id ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      },
    );
    const result = (await response.json()) as { error?: string };
    setSaving(false);
    if (!response.ok) setError(result.error ?? "Speichern nicht möglich.");
    else
      await afterSave(
        form.id ? "Fahrzeug wurde aktualisiert." : "Fahrzeug wurde angelegt.",
      );
  }
  return (
    <Sheet
      open={Boolean(draft)}
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      <SheetContent className="registration-sheet">
        <SheetHeader className="sheet-title-block">
          <SheetTitle>
            {form.id ? "Fahrzeug bearbeiten" : "Fahrzeug anlegen"}
          </SheetTitle>
          <SheetDescription>
            Fahrzeugdaten für Kalender, Fristen und spätere
            Fuhrparkauswertungen.
          </SheetDescription>
        </SheetHeader>
        <div className="simple-form">
          <div className="form-grid">
            <Field
              label="Kennzeichen *"
              value={form.plate}
              set={(value) => set("plate", value.toUpperCase())}
            />
            <SelectField
              label="Fahrzeugart"
              value={form.vehicleType}
              options={[
                "Pkw",
                "Motorrad",
                "Lkw",
                "Bus",
                "Anhänger",
                "Sonstiges",
              ]}
              set={(value) => set("vehicleType", value)}
            />
            <Field
              label="Hersteller"
              value={form.brand}
              set={(value) => set("brand", value)}
            />
            <Field
              label="Modell"
              value={form.model}
              set={(value) => set("model", value)}
            />
            <SelectField
              label="Getriebe"
              value={form.transmission}
              options={["Schaltung", "Automatik", "B197", "nicht relevant", "Nicht hinterlegt"]}
              set={(value) => set("transmission", value)}
            />
            <SelectField
              label="Standort"
              value={form.branch}
              options={[...branches, "Nicht hinterlegt"]}
              set={(value) => set("branch", value)}
            />
            <Field
              label="Fahrerlaubnisklassen (kommagetrennt)"
              wide
              value={form.licenseClasses}
              set={(value) => set("licenseClasses", value)}
            />
            <Field
              label="Kilometerstand"
              type="number"
              value={form.odometer}
              set={(value) => set("odometer", value)}
            />
            <SelectField
              label="Status"
              value={form.status}
              options={["aktiv", "Werkstatt", "reserviert", "inaktiv"]}
              set={(value) => set("status", value)}
            />
            <Field
              label="Im Fuhrpark seit"
              type="date"
              value={form.fleetSince}
              set={(value) => set("fleetSince", value)}
            />
            <Field
              label="Geplant im Fuhrpark bis"
              type="date"
              value={form.plannedFleetEnd}
              set={(value) => set("plannedFleetEnd", value)}
            />
            <Field
              label="Nächste HU"
              type="date"
              value={form.nextHu}
              set={(value) => set("nextHu", value)}
            />
            <Field
              label="Nächste SP"
              type="date"
              value={form.nextSp}
              set={(value) => set("nextSp", value)}
            />
            <Field
              label="Nächste Wartung"
              type="date"
              value={form.nextMaintenance}
              set={(value) => set("nextMaintenance", value)}
            />
          </div>
          {form.plannedFleetEnd && (
            <div
              className={`replacement-hint replacement-${replacementState(form.plannedFleetEnd)}`}
            >
              <Clock3 size={17} />
              <span>
                Neubestellung ab{" "}
                <strong>
                  {formatDate(replacementWarningDate(form.plannedFleetEnd))}
                </strong>{" "}
                einplanen. Das sind neun Monate vor dem vorgesehenen
                Ausscheiden.
              </span>
            </div>
          )}
          <label className="field-label">
            Interne Notiz
            <textarea
              className="form-control min-h-28 py-3"
              value={form.note}
              onChange={(event) => set("note", event.target.value)}
            />
          </label>
          {error && (
            <div className="core-message core-message-error sheet-error">
              <CircleAlert size={17} />
              {error}
            </div>
          )}
        </div>
        <div className="sheet-footer">
          <button className="secondary-button" onClick={close}>
            Abbrechen
          </button>
          <button
            className="primary-button"
            disabled={saving || !form.plate}
            onClick={() => void save()}
          >
            {saving ? "Wird gespeichert …" : "Fahrzeug speichern"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Stat({
  icon,
  value,
  label,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  value: number | string;
  label: string;
  tone: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div>{icon}</div>
      <p>
        <strong>{value}</strong>
        <span>{label}</span>
      </p>
      {onClick && <ChevronRight className="core-stat-arrow" size={18} />}
    </>
  );
  return onClick ? (
    <button
      type="button"
      className={`core-stat core-stat-${tone} core-stat-clickable`}
      onClick={onClick}
      aria-label={`${label}: ${value}. Details anzeigen`}
    >
      {content}
    </button>
  ) : (
    <article className={`core-stat core-stat-${tone}`}>{content}</article>
  );
}
function CardHead({
  title,
  subtitle,
  action,
  onClick,
}: {
  title: string;
  subtitle: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <header className="card-head">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && (
        <button onClick={onClick}>
          {action}
          <ChevronRight size={15} />
        </button>
      )}
    </header>
  );
}

function SettingsSectionHead({
  icon,
  eyebrow,
  title,
  description,
  action,
  className = "",
}: {
  icon: ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`settings-section-heading ${className}`.trim()}>
      <div className="settings-section-icon">{icon}</div>
      <div className="settings-section-copy">
        <span>{eyebrow}</span>
        <h2>{title}</h2>

      </div>
      {action && <div className="settings-section-action">{action}</div>}
    </header>
  );
}

function Status({ value }: { value: string }) {
  const label: Record<string, string> = {
    neu: "Neu",
    in_pruefung: "In Prüfung",
    dublette: "Dublette",
    übernommen: "Übernommen",
    abgelehnt: "Abgelehnt",
    interessent: "Interessent",
    aktiv: "Aktiv",
    abwesend: "Abwesend",
    inaktiv: "Inaktiv",
    Werkstatt: "Werkstatt",
    reserviert: "Reserviert",
    überfällig: "Überfällig",
    bald_fällig: "Bald fällig",
    wartend: "Wartend",
    prüfung: "Prüfung",
    abgeschlossen: "Abgeschlossen",
    archiviert: "Archiviert",
    bereit: "Bereit",
    nicht_bereit: "Nicht bereit",
    entwurf: "Entwurf",
  };
  return (
    <span className={`core-status core-status-${value.replaceAll("_", "-")}`}>
      {label[value] ?? displayLabel(value)}
    </span>
  );
}
function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="core-empty">
      {icon}
      <span>{text}</span>
    </div>
  );
}
function SystemStep({
  icon,
  title,
  text,
  done,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  done?: boolean;
}) {
  return (
    <div className={done ? "step-done" : ""}>
      {icon}
      <p>
        <strong>{title}</strong>
        <span>{text}</span>
      </p>
    </div>
  );
}
function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="form-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function Field({
  label,
  value,
  set,
  type = "text",
  wide,
  disabled,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  type?: string;
  wide?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className={`field-label ${wide ? "field-wide" : ""}`}>
      {label}
      <input
        className="form-control"
        disabled={disabled}
        type={type}
        step={type === "time" ? 900 : undefined}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function SelectField({
  label,
  value,
  options,
  set,
  disabled,
}: {
  label: string;
  value: string;
  options: string[];
  set: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="field-label">
      {label}
      <SearchableSelect
        className="form-control"
        disabled={disabled}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o === "Automatik" ? "Automatik (B78)" : displayLabel(o)}
          </option>
        ))}
      </SearchableSelect>
    </label>
  );
}

function LicenseClassMultiSelect({
  values,
  set,
}: {
  values: string[];
  set: (values: string[]) => void;
}) {
  function toggle(value: string) {
    set(
      values.includes(value)
        ? values.filter((entry) => entry !== value)
        : [...values, value],
    );
  }
  return (
    <fieldset className="license-class-picker field-wide">
      <legend>Fahrerlaubnisklassen *</legend>
      <p>Eine oder mehrere Klassen auswählen.</p>
      <div>
        {classes.map((value) => (
          <label
            key={value}
            className={values.includes(value) ? "selected" : ""}
          >
            <input
              type="checkbox"
              checked={values.includes(value)}
              onChange={() => toggle(value)}
            />
            <span>{value}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function InstructorMultiSelect({
  staff,
  values,
  disabled,
  set,
}: {
  staff: StaffMember[];
  values: string[];
  disabled?: boolean;
  set: (values: string[]) => void;
}) {
  const instructors = staff.filter(
    (person) => person.role === "Fahrlehrer" && person.status === "aktiv",
  );
  function toggle(value: string) {
    if (disabled) return;
    set(
      values.includes(value)
        ? values.filter((entry) => entry !== value)
        : [...values, value],
    );
  }
  return (
    <fieldset
      className="license-class-picker instructor-picker field-wide"
      disabled={disabled}
    >
      <legend>Zugeordnete Fahrlehrer</legend>

      <div>
        {instructors.map((person) => (
          <label
            key={person.id}
            className={values.includes(person.id) ? "selected" : ""}
          >
            <input
              type="checkbox"
              checked={values.includes(person.id)}
              onChange={() => toggle(person.id)}
            />
            <span>
              {person.firstName} {person.lastName}
            </span>
          </label>
        ))}
      </div>
      {!instructors.length && (
        <small>Es sind noch keine aktiven Fahrlehrer angelegt.</small>
      )}
    </fieldset>
  );
}
function DocSelect({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
}) {
  return (
    <SelectField
      label={label}
      value={value}
      options={[
        "fehlt",
        "hochgeladen",
        "wird_geprüft",
        "akzeptiert",
        "abgelehnt",
        "abgelaufen",
      ]}
      set={set}
    />
  );
}
function Check({
  label,
  checked,
  set,
}: {
  label: string;
  checked: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <label className="check-label">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => set(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}
function Detail({
  label,
  value,
  wide,
}: {
  label: string;
  value: unknown;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "detail-wide" : ""}>
      <span>{label}</span>
      <strong>{String(value || "Nicht angegeben")}</strong>
    </div>
  );
}
function startOfWeek(date: Date) {
  const result = new Date(date);
  const day = result.getDay();
  result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
  result.setHours(12, 0, 0, 0);
  return result;
}
function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}
function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function easterSunday(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day, 12);
}
function lowerSaxonyHoliday(date: Date) {
  const fixed: Record<string, string> = {
    "01-01": "Neujahr",
    "05-01": "Tag der Arbeit",
    "10-03": "Tag der Deutschen Einheit",
    "10-31": "Reformationstag",
    "12-25": "1. Weihnachtstag",
    "12-26": "2. Weihnachtstag",
  };
  const key = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  if (fixed[key]) return fixed[key];
  const easter = easterSunday(date.getFullYear());
  const movable = [
    { offset: -2, name: "Karfreitag" },
    { offset: 1, name: "Ostermontag" },
    { offset: 39, name: "Christi Himmelfahrt" },
    { offset: 50, name: "Pfingstmontag" },
  ];
  return (
    movable.find(
      (item) => isoDate(addDays(easter, item.offset)) === isoDate(date),
    )?.name ?? ""
  );
}
function dueState(date: string) {
  if (!date) return "ok";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${date}T12:00:00`);
  const days = Math.ceil((due.getTime() - today.getTime()) / 86400000);
  return days < 0 ? "expired" : days <= 60 ? "soon" : "ok";
}
function replacementWarningDate(date: string) {
  if (!date) return "";
  const warning = new Date(`${date}T12:00:00`);
  warning.setMonth(warning.getMonth() - 9);
  return isoDate(warning);
}
function replacementState(date: string) {
  if (!date) return "ok";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(`${date}T12:00:00`);
  if (end < today) return "expired";
  const warning = new Date(end);
  warning.setMonth(warning.getMonth() - 9);
  return today >= warning ? "soon" : "ok";
}
function formatDate(date: string) {
  return date ? new Date(`${date}T12:00:00`).toLocaleDateString("de-DE") : "–";
}
function appointmentTypeLabel(type: string) {
  return (
    (
      {
        fahrstunde: "Fahrstunde",
        theorie: "Theorieunterricht",
        pruefung: "Prüfung",
        beratung: "Beratung",
        kurs: "Kurs",
        sonstiges: "Sonstige Tätigkeiten",
      } as Record<string, string>
    )[type] ?? type
  );
}
function lessonKindLabel(kind: string) {
  return (
    (
      {
        uebungsfahrt: "Übungsfahrt",
        grundfahraufgabe: "Grundfahraufgaben",
        ueberland: "Überlandfahrt",
        autobahn: "Autobahnfahrt",
        dunkelheit: "Nachtfahrt",
        unterweisung: "Unterweisung",
        pruefungsfahrt: "Prüfungsfahrt",
        testfahrt: "Testfahrt",
        perfektionsfahrt: "Perfektionsfahrt",
      } as Record<string, string>
    )[kind] ?? "Fahrstunde"
  );
}
function appointmentTitle(item: Appointment) {
  return (
    item.title ||
    (item.type === "fahrstunde"
      ? lessonKindLabel(item.lessonKind)
      : appointmentTypeLabel(item.type))
  );
}
function activityTypeLabel(type: string) {
  return (
    (
      {
        urlaub: "Urlaub",
        krankheit: "Krankheit",
        fortbildung: "Fortbildung",
        bkf_modul: "BKF-Modul",
        bgq: "Beschleunigte Grundqualifikation",
        gabelstapler: "Gabelstaplerkurs",
        ladungskran: "Ladekrankurs",
        adr_basis: "ADR Basiskurs",
        adr_tank: "ADR Aufbaukurs Tank",
        adr_fortbildung: "ADR-Fortbildung",
        theorieunterricht: "Theorieunterricht",
        pruefung: "Prüfung",
        buero: "Bürotätigkeit",
        fahrzeugpflege: "Fahrzeugpflege",
        vor_nachbereitung: "Vor- und Nachbereitung",
        sonstiges: "Sonstige Tätigkeit",
      } as Record<string, string>
    )[type] ?? displayLabel(type)
  );
}

function displayLabel(value: string) {
  const labels: Record<string, string> = {
    selbstzahler: "Selbstzahler",
    "Eltern/Familie": "Eltern/Familie (Selbstzahler)",
    einzelabrechnung: "Einzelabrechnung",
    nicht_begonnen: "Nicht begonnen",
    nicht_erforderlich: "Nicht erforderlich",
    wird_geprüft: "Wird geprüft",
    nicht_erschienen: "Nicht erschienen",
    pruefung: "Prüfung",
    fahrstunde: "Fahrstunde",
    theorie: "Theorie",
    beratung: "Beratung",
    kurs: "Kurs",
    sonstiges: "Sonstige Tätigkeiten",
  };
  if (labels[value]) return labels[value];
  const text = displayName(value);
  return text
    ? text.charAt(0).toLocaleUpperCase("de-DE") + text.slice(1)
    : text;
}
