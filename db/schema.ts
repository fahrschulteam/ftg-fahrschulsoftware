import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
// Intentionally empty by default.
// Add Drizzle tables here when the site actually needs a database.
// See examples/d1/db/schema.ts for an opt-in example.
export {};
export const receiptScanPolicies = sqliteTable('receipt_scan_policies', {
  id: text('id').primaryKey(), data: text('data').notNull(), enabled: integer('enabled').notNull().default(0), actor: text('actor').notNull(), createdAt: text('created_at').notNull(),
});
export const receiptScanArchives = sqliteTable('receipt_scan_archives', {
  id: text('id').primaryKey(), receiptId: text('receipt_id').notNull(), policyId: text('policy_id').notNull(), objectKey: text('object_key').notNull(), sha256: text('sha256').notNull(), data: text('data').notNull(), actor: text('actor').notNull(), createdAt: text('created_at').notNull(),
},t=>[index('idx_scan_archive_receipt').on(t.receiptId,t.createdAt)]);
// Separate from driving-instructor access: receipt devices can only submit receipts.
export const receiptAccess = sqliteTable('receipt_access', {
  staffId: text('staff_id').primaryKey(), enabled: integer('enabled').notNull().default(0), updatedAt: text('updated_at').notNull(),
});
export const receiptPairings = sqliteTable('receipt_pairings', {
  codeHash: text('code_hash').primaryKey(), staffId: text('staff_id').notNull(), expiresAt: text('expires_at').notNull(), usedAt: text('used_at').notNull().default(''),
});
export const receiptDevices = sqliteTable('receipt_devices', {
  tokenHash: text('token_hash').primaryKey(), staffId: text('staff_id').notNull(), name: text('name').notNull(), createdAt: text('created_at').notNull(),
});
export const receiptSubmissions = sqliteTable('receipt_submissions', {
  sourceKey: text('source_key').notNull().default(''), sourceMime: text('source_mime').notNull().default(''), sourceSha: text('source_sha').notNull().default(''),
  id: text('id').primaryKey(), receiptId: text('receipt_id').notNull(), staffId: text('staff_id').notNull(), submittedBy: text('submitted_by').notNull(), filename: text('filename').notNull(), createdAt: text('created_at').notNull(),
}, t => [uniqueIndex('idx_receipt_submission_staff').on(t.receiptId,t.staffId), index('idx_receipt_submission_staff_date').on(t.staffId,t.createdAt)]);
export const portalInvitations = sqliteTable('portal_invitations', {
  id: text('id').primaryKey(), studentId: text('student_id').notNull(), tokenHash: text('token_hash').notNull().unique(),
  email: text('email').notNull(), channel: text('channel').notNull(), status: text('status').notNull(),
  expiresAt: text('expires_at').notNull(), createdAt: text('created_at').notNull(), usedAt: text('used_at'), messageId: text('message_id'),
}, t => [index('idx_portal_invitations_student').on(t.studentId, t.createdAt)]);
export const portalSessions = sqliteTable('portal_sessions', {
  tokenHash: text('token_hash').primaryKey(), studentId: text('student_id').notNull(),
  invitationId: text('invitation_id').notNull(), expiresAt: text('expires_at').notNull(), createdAt: text('created_at').notNull(),
}, t => [index('idx_portal_sessions_student').on(t.studentId)]);

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const mobileAttendance = sqliteTable("mobile_attendance", {
  id: text("id").primaryKey(),
  appointmentId: text("appointment_id").notNull(),
  studentId: text("student_id").notNull(),
  status: text("status").notNull().default("geplant"),
  studentSignature: text("student_signature").notNull().default(""),
  instructorSignature: text("instructor_signature").notNull().default(""),
  snapshot: text("snapshot").notNull().default("{}"),
  signedAt: text("signed_at").notNull().default(""),
}, (table) => [uniqueIndex("idx_mobile_attendance_pair").on(table.appointmentId, table.studentId), index("idx_mobile_attendance_student").on(table.studentId)]);

export const mobileDevicePairings = sqliteTable("mobile_device_pairings", {
  id: text("id").primaryKey(),
  staffId: text("staff_id").notNull(),
  codeHash: text("code_hash").notNull().unique(),
  expiresAt: text("expires_at").notNull(),
  usedAt: text("used_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_mobile_pairings_staff").on(table.staffId), index("idx_mobile_pairings_expiry").on(table.expiresAt)]);

export const mobileDevices = sqliteTable("mobile_devices", {
  id: text("id").primaryKey(),
  staffId: text("staff_id").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  name: text("name").notNull().default("Mobilgerät"),
  deviceType: text("device_type").notNull().default("Unbekannt"),
  userAgent: text("user_agent").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  lastSeenAt: text("last_seen_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_mobile_devices_staff").on(table.staffId), index("idx_mobile_devices_last_seen").on(table.lastSeenAt)]);

export const invoiceRequests = sqliteTable("invoice_requests", {
  studentId: text("student_id").primaryKey(),
  staffId: text("staff_id").notNull(),
  status: text("status").notNull().default("offen"),
  balanceCents: integer("balance_cents").notNull(),
  requestedAt: text("requested_at").notNull(),
  resolvedAt: text("resolved_at").notNull().default(""),
}, (table) => [index("idx_invoice_requests_status").on(table.status)]);

export const requirementChecks = sqliteTable("requirement_checks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  requirementId: text("requirement_id").notNull().unique(),
  status: text("status").notNull().default("offen"),
  note: text("note").notNull().default(""),
  owner: text("owner").notNull().default(""),
  dueDate: text("due_date").notNull().default(""),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const requirementDocuments = sqliteTable("requirement_documents", {
  id: text("id").primaryKey(),
  requirementId: text("requirement_id").notNull(),
  objectKey: text("object_key").notNull().unique(),
  fileName: text("file_name").notNull(),
  contentType: text("content_type").notNull().default("application/octet-stream"),
  size: integer("size").notNull(),
  uploadedAt: text("uploaded_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const acceptanceTests = sqliteTable("acceptance_tests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  testId: text("test_id").notNull().unique(),
  status: text("status").notNull().default("nicht_gestartet"),
  owner: text("owner").notNull().default(""),
  note: text("note").notNull().default(""),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const students = sqliteTable("students", {
  id: text("id").primaryKey(),
  studentNo: text("student_no").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  birthDate: text("birth_date").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  branch: text("branch").notNull().default("Darme · Hauptstelle"),
  licenseClass: text("license_class").notNull().default("B"),
  status: text("status").notNull().default("aktiv"),
  source: text("source").notNull().default("Büro"),
  data: text("data").notNull().default("{}"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_students_email").on(table.email), index("idx_students_name_birth").on(table.lastName, table.birthDate), index("idx_students_updated").on(table.updatedAt)]);

export const studentInstructors = sqliteTable("student_instructors", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  staffId: text("staff_id").notNull(),
  isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("idx_student_instructors_unique").on(table.studentId, table.staffId),
  index("idx_student_instructors_staff").on(table.staffId, table.studentId),
  index("idx_student_instructors_student").on(table.studentId),
]);

export const registrations = sqliteTable("registrations", {
  id: text("id").primaryKey(),
  referenceNo: text("reference_no").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  birthDate: text("birth_date").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  branch: text("branch").notNull().default("Darme · Hauptstelle"),
  licenseClass: text("license_class").notNull().default("B"),
  status: text("status").notNull().default("neu"),
  source: text("source").notNull().default("Website"),
  duplicateStudentId: text("duplicate_student_id"),
  data: text("data").notNull().default("{}"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_registrations_status").on(table.status), index("idx_registrations_created").on(table.createdAt)]);

export const invoices = sqliteTable("invoices", {
  id: text("id").primaryKey(),
  invoiceNo: text("invoice_no").notNull().unique(),
  studentId: text("student_id").notNull(),
  recipient: text("recipient").notNull().default(""),
  recipientAddress: text("recipient_address").notNull().default(""),
  issueDate: text("issue_date").notNull().default(""),
  serviceDate: text("service_date").notNull().default(""),
  items: text("items").notNull().default("[]"),
  netAmountCents: integer("net_amount_cents").notNull().default(0),
  taxAmountCents: integer("tax_amount_cents").notNull().default(0),
  grossAmountCents: integer("gross_amount_cents").notNull().default(0),
  dueDate: text("due_date").notNull().default(""),
  status: text("status").notNull().default("entwurf"),
  datevStatus: text("datev_status").notNull().default("nicht_bereit"),
  datevExportRunId: text("datev_export_run_id").notNull().default(""),
  documentType: text("document_type").notNull().default("rechnung"),
  relatedInvoiceId: text("related_invoice_id").notNull().default(""),
  notes: text("notes").notNull().default(""),
  paidAt: text("paid_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_invoices_status").on(table.status), index("idx_invoices_student").on(table.studentId)]);

export const cashEntries = sqliteTable("cash_entries", {
  id: text("id").primaryKey(),
  entryNo: integer("entry_no").notNull().unique(),
  entryDate: text("entry_date").notNull(),
  kind: text("kind").notNull(),
  amountCents: integer("amount_cents").notNull(),
  taxRate: integer("tax_rate").notNull().default(19),
  account: text("account").notNull().default(""),
  contraAccount: text("contra_account").notNull().default(""),
  receiptNo: text("receipt_no").notNull().default(""),
  description: text("description").notNull(),
  note: text("note").notNull().default(""),
  status: text("status").notNull().default("offen"),
  datevStatus: text("datev_status").notNull().default("nicht_exportiert"),
  datevExportRunId: text("datev_export_run_id").notNull().default(""),
  lockedAt: text("locked_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_cash_entries_date").on(table.entryDate), index("idx_cash_entries_status").on(table.status)]);

export const bankEntries = sqliteTable("bank_entries", {
  id: text("id").primaryKey(),
  bookingDate: text("booking_date").notNull(),
  valueDate: text("value_date").notNull().default(""),
  amountCents: integer("amount_cents").notNull(),
  counterparty: text("counterparty").notNull().default(""),
  purpose: text("purpose").notNull().default(""),
  iban: text("iban").notNull().default(""),
  bankReference: text("bank_reference").notNull().default(""),
  invoiceId: text("invoice_id"),
  importRunId: text("import_run_id").notNull().default(""),
  fingerprint: text("fingerprint").notNull().default(""),
  matchNote: text("match_note").notNull().default(""),
  status: text("status").notNull().default("offen"),
  datevStatus: text("datev_status").notNull().default("nicht_exportiert"),
  datevExportRunId: text("datev_export_run_id").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_bank_entries_date").on(table.bookingDate), index("idx_bank_entries_status").on(table.status), index("idx_bank_entries_invoice").on(table.invoiceId)]);

export const paymentAllocations = sqliteTable("payment_allocations", {
  id: text("id").primaryKey(),
  bankEntryId: text("bank_entry_id").notNull(),
  invoiceId: text("invoice_id").notNull(),
  amountCents: integer("amount_cents").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_payment_allocations_bank").on(table.bankEntryId), index("idx_payment_allocations_invoice").on(table.invoiceId)]);

export const bankImportRuns = sqliteTable("bank_import_runs", {
  id: text("id").primaryKey(),
  fileName: text("file_name").notNull().default(""),
  recordCount: integer("record_count").notNull().default(0),
  importedCount: integer("imported_count").notNull().default(0),
  duplicateCount: integer("duplicate_count").notNull().default(0),
  matchedCount: integer("matched_count").notNull().default(0),
  status: text("status").notNull().default("abgeschlossen"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_bank_import_runs_created").on(table.createdAt)]);

export const installmentAgreements = sqliteTable("installment_agreements", {
  paymentReference: text("payment_reference").notNull().default(""),
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  invoiceId: text("invoice_id").notNull(),
  totalCents: integer("total_cents").notNull(),
  depositCents: integer("deposit_cents").notNull().default(0),
  rateCents: integer("rate_cents").notNull(),
  firstDueDate: text("first_due_date").notNull(),
  monthlyDay: integer("monthly_day").notNull(),
  rateCount: integer("rate_count").notNull(),
  status: text("status").notNull().default("aktiv"),
  pausedUntil: text("paused_until").notNull().default(""),
  note: text("note").notNull().default(""),
  phase: text("phase").notNull().default("waehrend"),
  basis: text("basis").notNull().default("rechnung"),
  reference: text("reference").notNull().default(""),
  recipientRole: text("recipient_role").notNull().default(""),
  recipientName: text("recipient_name").notNull().default(""),
  recipientAddress: text("recipient_address").notNull().default(""),
  reminderEmail: text("reminder_email").notNull().default(""),
  reminderPhone: text("reminder_phone").notNull().default(""),
  remindersEnabled: integer("reminders_enabled", { mode: "boolean" }).notNull().default(false),
  signedOn: text("signed_on").notNull().default(""),
  paymentCheckedThrough: text("payment_checked_through").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_installment_agreements_student").on(table.studentId), index("idx_installment_agreements_invoice").on(table.invoiceId), index("idx_installment_agreements_status").on(table.status)]);

export const installmentAgreementInvoices = sqliteTable("installment_agreement_invoices", {
  id: text("id").primaryKey(),
  agreementId: text("agreement_id").notNull(),
  invoiceId: text("invoice_id").notNull(),
  amountCents: integer("amount_cents").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("idx_installment_agreement_invoice_unique").on(table.agreementId, table.invoiceId),
  index("idx_installment_agreement_invoices_agreement").on(table.agreementId, table.sortOrder),
  index("idx_installment_agreement_invoices_invoice").on(table.invoiceId),
]);

export const installmentSchedule = sqliteTable("installment_schedule", {
  id: text("id").primaryKey(),
  agreementId: text("agreement_id").notNull(),
  sequenceNo: integer("sequence_no").notNull(),
  originalDueDate: text("original_due_date").notNull().default(""),
  revision: integer("revision").notNull().default(0),
  dueDate: text("due_date").notNull(),
  amountCents: integer("amount_cents").notNull(),
  paidCents: integer("paid_cents").notNull().default(0),
  status: text("status").notNull().default("offen"),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_installment_schedule_agreement").on(table.agreementId), index("idx_installment_schedule_due_status").on(table.dueDate, table.status), uniqueIndex("idx_installment_schedule_sequence").on(table.agreementId, table.sequenceNo)]);

export const installmentDeferrals = sqliteTable("installment_deferrals", {
 id: text("id").primaryKey(), agreementId: text("agreement_id").notNull(), rateId: text("rate_id").notNull(),
 revision: integer("revision").notNull(), oldDueDate: text("old_due_date").notNull(), newDueDate: text("new_due_date").notNull(),
 reason: text("reason").notNull(), agreedOn: text("agreed_on").notNull(), actor: text("actor").notNull(), createdAt: text("created_at").notNull(),
}, t=>[uniqueIndex("idx_installment_deferral_revision").on(t.rateId,t.revision),index("idx_installment_deferral_agreement").on(t.agreementId)]);

export const installmentReceipts = sqliteTable("installment_receipts", {
  id: text("id").primaryKey(),
  bankEntryId: text("bank_entry_id").notNull().default(""),
  agreementId: text("agreement_id").notNull(),
  paymentDate: text("payment_date").notNull(),
  amountCents: integer("amount_cents").notNull(),
  reference: text("reference").notNull(),
  reversedAt: text("reversed_at").notNull().default(""),
  createdAt: text("created_at").notNull(),
}, (table) => [index("idx_installment_receipts_agreement_date").on(table.agreementId, table.paymentDate)]);

export const reminderEvents = sqliteTable("reminder_events", {
  id: text("id").primaryKey(),
  invoiceId: text("invoice_id").notNull(),
  agreementId: text("agreement_id").notNull().default(""),
  installmentId: text("installment_id").notNull().default(""),
  stage: text("stage").notNull().default("zahlungserinnerung"),
  status: text("status").notNull().default("entwurf"),
  amountCents: integer("amount_cents").notNull().default(0),
  dueDate: text("due_date").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_reminder_events_status").on(table.status), index("idx_reminder_events_invoice").on(table.invoiceId), uniqueIndex("idx_reminder_events_target_stage").on(table.invoiceId, table.installmentId, table.stage)]);

export const datevExportRuns = sqliteTable("datev_export_runs", {
  id: text("id").primaryKey(),
  exportType: text("export_type").notNull(),
  periodFrom: text("period_from").notNull(),
  periodTo: text("period_to").notNull(),
  recordCount: integer("record_count").notNull().default(0),
  fileName: text("file_name").notNull().default(""),
  status: text("status").notNull().default("completed"),
  settingsSnapshot: text("settings_snapshot").notNull().default("{}"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_datev_export_runs_created").on(table.createdAt), index("idx_datev_export_runs_type").on(table.exportType)]);

export const datevBookingPackages = sqliteTable("datev_booking_packages", {
  id: text("id").primaryKey(),
  packageNo: text("package_no").notNull().unique(),
  periodFrom: text("period_from").notNull(),
  periodTo: text("period_to").notNull(),
  exportTypes: text("export_types").notNull().default("[]"),
  expectedCount: integer("expected_count").notNull().default(0),
  recordCount: integer("record_count").notNull().default(0),
  documentCount: integer("document_count").notNull().default(0),
  totalCents: integer("total_cents").notNull().default(0),
  status: text("status").notNull().default("prepared"),
  objectKey: text("object_key").notNull().unique(),
  sha256: text("sha256").notNull(),
  settingsSnapshot: text("settings_snapshot").notNull().default("{}"),
  verified: integer("verified").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  createdBy: text("created_by").notNull().default("Büro"),
  confirmedAt: text("confirmed_at").notNull().default(""),
  confirmedBy: text("confirmed_by").notNull().default(""),
  confirmation: text("confirmation").notNull().default(""),
}, (table) => [
  index("idx_datev_booking_packages_created").on(table.createdAt),
  index("idx_datev_booking_packages_status").on(table.status),
  check("datev_booking_package_verified", sql`${table.verified} >= -1`),
]);

export const datevBookingItems = sqliteTable("datev_booking_items", {
  id: text("id").primaryKey(),
  packageId: text("package_id").notNull().references(() => datevBookingPackages.id),
  sourceType: text("source_type").notNull(),
  sourceId: text("source_id").notNull(),
}, (table) => [
  index("idx_datev_booking_items_package").on(table.packageId),
  uniqueIndex("idx_datev_booking_items_source").on(table.sourceType, table.sourceId),
]);

export const accountingTransfers = sqliteTable("accounting_transfers", {
  id: text("id").primaryKey(),
  bookingDate: text("booking_date").notNull(),
  amountCents: integer("amount_cents").notNull(),
  fromAccount: text("from_account").notNull(),
  toAccount: text("to_account").notNull(),
  receiptNo: text("receipt_no").notNull().default(""),
  description: text("description").notNull().default("Umbuchung"),
  datevStatus: text("datev_status").notNull().default("nicht_exportiert"),
  datevExportRunId: text("datev_export_run_id").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_accounting_transfers_date").on(table.bookingDate), index("idx_accounting_transfers_datev").on(table.datevStatus)]);

export const serviceEntries = sqliteTable("service_entries", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  appointmentId: text("appointment_id"),
  kind: text("kind").notNull(),
  description: text("description").notNull(),
  serviceDate: text("service_date").notNull(),
  quantity: integer("quantity").notNull().default(1),
  // SQLite numeric affinity retains fractional net cents from fixed gross prices.
  // Round only line totals; premature unit rounding changes the agreed gross price.
  unitPriceCents: integer("unit_price_cents").notNull().default(0),
  taxRate: integer("tax_rate").notNull().default(19),
  status: text("status").notNull().default("offen"),
  invoiceId: text("invoice_id"),
  source: text("source").notNull().default("manuell"),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_service_entries_student_status").on(table.studentId, table.status), index("idx_service_entries_invoice").on(table.invoiceId), uniqueIndex("idx_service_entries_appointment").on(table.appointmentId)]);

export const priceCatalog = sqliteTable("price_catalog", {
  quantityUnit: text("quantity_unit").notNull().default("anzahl"),
  referenceQuantity: integer("reference_quantity").notNull().default(1),
  saleEnabled: integer("sale_enabled", { mode: "boolean" }).notNull().default(true),
  id: text("id").primaryKey(),
  profile: text("profile").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  grossAmountCents: integer("gross_amount_cents").notNull().default(0),
  taxRate: integer("tax_rate").notNull().default(19),
  source: text("source").notNull().default("FTG Preisliste"),
  effectiveFrom: text("effective_from").notNull().default("2025-01-01"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  bookOnEnrollment: integer("book_on_enrollment", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("idx_price_profile_category_effective").on(table.profile, table.category, table.effectiveFrom), index("idx_price_active").on(table.active), index("idx_price_effective").on(table.effectiveFrom)]);

export const studentEvents = sqliteTable("student_events", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  appointmentId: text("appointment_id"),
  kind: text("kind").notNull(),
  eventDate: text("event_date").notNull(),
  quantity: integer("quantity").notNull().default(1),
  durationMinutes: integer("duration_minutes").notNull().default(0),
  topic: text("topic").notNull().default(""),
  instructor: text("instructor").notNull().default(""),
  vehicle: text("vehicle").notNull().default(""),
  result: text("result").notNull().default(""),
  startOdometer: integer("start_odometer").notNull().default(0),
  endOdometer: integer("end_odometer").notNull().default(0),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_student_events_student_date").on(table.studentId, table.eventDate), index("idx_student_events_kind").on(table.kind), uniqueIndex("idx_student_events_appointment").on(table.appointmentId)]);

export const appointments = sqliteTable("appointments", {
  pickupType: text("pickup_type").notNull().default("zuhause"),
  pickupAddress: text("pickup_address").notNull().default(""),
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  title: text("title").notNull().default(""),
  studentId: text("student_id"),
  appointmentDate: text("appointment_date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  instructor: text("instructor").notNull().default(""),
  vehicle: text("vehicle").notNull().default(""),
  branch: text("branch").notNull().default("Darme · Hauptstelle"),
  status: text("status").notNull().default("geplant"),
  lessonKind: text("lesson_kind").notNull().default("uebungsfahrt"),
  licenseClass: text("license_class").notNull().default(""),
  theoryKind: text("theory_kind").notNull().default("grundstoff"),
  coursePart: text("course_part").notNull().default("theorie"),
  examKind: text("exam_kind").notNull().default("praktisch"),
  examResult: text("exam_result").notNull().default("ausstehend"),
  startOdometer: integer("start_odometer").notNull().default(0),
  endOdometer: integer("end_odometer").notNull().default(0),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_appointments_date_time").on(table.appointmentDate, table.startTime), index("idx_appointments_instructor_date").on(table.instructor, table.appointmentDate), index("idx_appointments_vehicle_date").on(table.vehicle, table.appointmentDate), index("idx_appointments_student").on(table.studentId)]);

export const examPlans = sqliteTable("exam_plans", {
  slots: text("slots").notNull().default("[]"),
  id: text("id").primaryKey(),
  examType: text("exam_type").notNull().default("theoretisch"),
  title: text("title").notNull().default(""),
  examDate: text("exam_date").notNull(),
  startTime: text("start_time").notNull().default(""),
  location: text("location").notNull().default(""),
  capacity: integer("capacity").notNull().default(1),
  capacityMinutes: integer("capacity_minutes").notNull().default(0),
  published: integer("published", { mode: "boolean" }).notNull().default(false),
  licenseClass: text("license_class").notNull().default("alle"),
  status: text("status").notNull().default("entwurf"),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_exam_plans_date_type").on(table.examDate, table.examType), index("idx_exam_plans_status").on(table.status)]);

export const examPlanCandidates = sqliteTable("exam_plan_candidates", {
  slotId: text("slot_id"),
  id: text("id").primaryKey(),
  planId: text("plan_id").notNull(),
  studentId: text("student_id").notNull(),
  licenseClass: text("license_class").notNull().default("B"),
  position: integer("position").notNull().default(1),
  startTime: text("start_time").notNull().default(""),
  durationMinutes: integer("duration_minutes").notNull().default(0),
  instructor: text("instructor").notNull().default(""),
  vehicle: text("vehicle").notNull().default(""),
  startOdometer: integer("start_odometer").notNull().default(0),
  endOdometer: integer("end_odometer").notNull().default(0),
  examResult: text("exam_result").notNull().default("ausstehend"),
  appointmentId: text("appointment_id"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_exam_candidates_plan_position").on(table.planId, table.position), index("idx_exam_candidates_student").on(table.studentId), uniqueIndex("idx_exam_candidates_plan_student").on(table.planId, table.studentId), uniqueIndex("idx_exam_candidates_appointment").on(table.appointmentId)]);

export const vehicleTrips = sqliteTable("vehicle_trips", {
  staffId: text("staff_id").notNull().default(""),
  startLocation: text("start_location").notNull().default(""),
  id: text("id").primaryKey(),
  appointmentId: text("appointment_id"),
  vehicle: text("vehicle").notNull(),
  driver: text("driver").notNull().default(""),
  tripDate: text("trip_date").notNull(),
  startTime: text("start_time").notNull().default(""),
  endTime: text("end_time").notNull().default(""),
  startOdometer: integer("start_odometer").notNull(),
  endOdometer: integer("end_odometer").notNull(),
  category: text("category").notNull().default("lehrfahrt"),
  purpose: text("purpose").notNull().default("Lehrfahrt"),
  destination: text("destination").notNull().default(""),
  source: text("source").notNull().default("manuell"),
  note: text("note").notNull().default(""),
  lockedAt: text("locked_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("idx_vehicle_trips_appointment").on(table.appointmentId), index("idx_vehicle_trips_vehicle_date").on(table.vehicle, table.tripDate), index("idx_vehicle_trips_date").on(table.tripDate)]);

export const logbookDays = sqliteTable("logbook_days", {
  id: text("id").primaryKey(), staffId: text("staff_id").notNull(), driver: text("driver").notNull(), vehicle: text("vehicle").notNull(), tripDate: text("trip_date").notNull(),
  startOdometer: integer("start_odometer").notNull(), previousOdometer: integer("previous_odometer"), endOdometer: integer("end_odometer"), startLocation: text("start_location").notNull(), endLocation: text("end_location").notNull().default(""),
  openedAt: text("opened_at").notNull(), closedAt: text("closed_at").notNull().default(""),
}, t => [uniqueIndex("idx_logbook_day_staff_vehicle_date").on(t.staffId,t.vehicle,t.tripDate), index("idx_logbook_days_vehicle_date").on(t.vehicle,t.tripDate)]);
export const logbookCheckpoints = sqliteTable("logbook_checkpoints", {
  id: text("id").primaryKey(), dayId: text("day_id").notNull(), type: text("type").notNull(), odometer: integer("odometer").notNull(), location: text("location").notNull(), recordedAt: text("recorded_at").notNull(), note: text("note").notNull().default(""),
}, t => [index("idx_logbook_checkpoints_day").on(t.dayId,t.recordedAt)]);
export const logbookCorrections = sqliteTable("logbook_corrections", {
  id: text("id").primaryKey(), tripId: text("trip_id").notNull(), staffId: text("staff_id").notNull(), driver: text("driver").notNull(), before: text("before").notNull(), after: text("after").notNull(), reason: text("reason").notNull(), createdAt: text("created_at").notNull(),
}, t => [index("idx_logbook_corrections_trip").on(t.tripId,t.createdAt)]);
export const staffMembers = sqliteTable("staff_members", {
  id: text("id").primaryKey(),
  employeeNo: text("employee_no").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  role: text("role").notNull().default("Fahrlehrer"),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  branches: text("branches").notNull().default("[]"),
  licenseClasses: text("license_classes").notNull().default("[]"),
  qualifications: text("qualifications").notNull().default("[]"),
  status: text("status").notNull().default("aktiv"),
  dailyTargetMinutes: integer("daily_target_minutes").notNull().default(450),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_staff_name").on(table.lastName, table.firstName), index("idx_staff_status").on(table.status)]);

export const staffActivities = sqliteTable("staff_activities", {
  id: text("id").primaryKey(),
  staffId: text("staff_id").notNull(),
  type: text("type").notNull(),
  title: text("title").notNull().default(""),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  startTime: text("start_time").notNull().default(""),
  endTime: text("end_time").notNull().default(""),
  branch: text("branch").notNull().default(""),
  vehicle: text("vehicle").notNull().default(""),
  startOdometer: integer("start_odometer").notNull().default(0),
  endOdometer: integer("end_odometer").notNull().default(0),
  status: text("status").notNull().default("geplant"),
  isPaid: integer("is_paid", { mode: "boolean" }).notNull().default(true),
  requiresProof: integer("requires_proof", { mode: "boolean" }).notNull().default(false),
  isPrivate: integer("is_private", { mode: "boolean" }).notNull().default(false),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_staff_activities_staff_dates").on(table.staffId, table.startDate, table.endDate), index("idx_staff_activities_type").on(table.type)]);

export const activityTemplates = sqliteTable("activity_templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  defaultStartTime: text("default_start_time").notNull().default(""),
  defaultEndTime: text("default_end_time").notNull().default(""),
  allDay: integer("all_day", { mode: "boolean" }).notNull().default(false),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  isPaid: integer("is_paid", { mode: "boolean" }).notNull().default(true),
  requiresProof: integer("requires_proof", { mode: "boolean" }).notNull().default(false),
  isPrivate: integer("is_private", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_activity_templates_active_sort").on(table.active, table.sortOrder)]);

export const vehicles = sqliteTable("vehicles", {
  id: text("id").primaryKey(),
  plate: text("plate").notNull().unique(),
  brand: text("brand").notNull().default(""),
  model: text("model").notNull().default(""),
  vehicleType: text("vehicle_type").notNull().default("Pkw"),
  licenseClasses: text("license_classes").notNull().default("[]"),
  transmission: text("transmission").notNull().default("Schaltung"),
  branch: text("branch").notNull().default("Darme · Hauptstelle"),
  status: text("status").notNull().default("aktiv"),
  odometer: integer("odometer").notNull().default(0),
  fleetSince: text("fleet_since").notNull().default(""),
  plannedFleetEnd: text("planned_fleet_end").notNull().default(""),
  nextHu: text("next_hu").notNull().default(""),
  nextSp: text("next_sp").notNull().default(""),
  nextMaintenance: text("next_maintenance").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_vehicles_status").on(table.status), index("idx_vehicles_branch").on(table.branch), index("idx_vehicles_hu").on(table.nextHu), index("idx_vehicles_sp").on(table.nextSp), index("idx_vehicles_fleet_end").on(table.plannedFleetEnd)]);

export const importRuns = sqliteTable("import_runs", {
  id: text("id").primaryKey(),
  type: text("type").notNull().default("students"),
  source: text("source").notNull().default("DEGENER"),
  fileName: text("file_name").notNull().default(""),
  status: text("status").notNull().default("completed"),
  totalRows: integer("total_rows").notNull().default(0),
  createdCount: integer("created_count").notNull().default(0),
  duplicateCount: integer("duplicate_count").notNull().default(0),
  invalidCount: integer("invalid_count").notNull().default(0),
  rolledBackCount: integer("rolled_back_count").notNull().default(0),
  summary: text("summary").notNull().default("{}"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  completedAt: text("completed_at").notNull().default(""),
  rolledBackAt: text("rolled_back_at").notNull().default(""),
}, (table) => [index("idx_import_runs_created").on(table.createdAt), index("idx_import_runs_status").on(table.status)]);

export const importRunItems = sqliteTable("import_run_items", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull(),
  rowNumber: integer("row_number").notNull().default(0),
  sourceKey: text("source_key").notNull().default(""),
  recordType: text("record_type").notNull().default("student"),
  recordId: text("record_id"),
  status: text("status").notNull(),
  message: text("message").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_import_run_items_run").on(table.runId), index("idx_import_run_items_record").on(table.recordId)]);

// Lossless, read-only source records. The operational tables contain only data
// that can be mapped without inventing invoice lines or payment allocations.
export const legacySnapshots = sqliteTable("legacy_snapshots", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull(),
  kind: text("kind").notNull(),
  sourceKey: text("source_key").notNull(),
  linkedId: text("linked_id").notNull().default(""),
  payload: text("payload").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [uniqueIndex("idx_legacy_kind_source").on(table.kind, table.sourceKey), index("idx_legacy_linked").on(table.kind, table.linkedId), index("idx_legacy_run").on(table.runId)]);

export const legacyTrainings = sqliteTable("legacy_trainings", {
  id: text("id").primaryKey(), studentId: text("student_id").notNull(), sourceStudentId: text("source_student_id").notNull(),
  licenseClass: text("license_class").notNull(), trainingType: text("training_type").notNull().default(""), keyNumber: text("key_number").notNull().default(""),
  taxRate: text("tax_rate").notNull().default(""), applicationType: text("application_type").notNull().default(""),
  hasPhoto: integer("has_photo", { mode: "boolean" }).notNull().default(false), hasFirstAid: integer("has_first_aid", { mode: "boolean" }).notNull().default(false),
  hasImmediateAid: integer("has_immediate_aid", { mode: "boolean" }).notNull().default(false), blocked: integer("blocked", { mode: "boolean" }).notNull().default(false),
  startDate: text("start_date").notNull().default(""), endDate: text("end_date").notNull().default(""), contractDate: text("contract_date").notNull().default(""),
  invoiceRecipient: text("invoice_recipient").notNull().default(""), priceListName: text("price_list_name").notNull().default(""),
  basePrice: text("base_price").notNull().default("{}"), trainingProgress: text("training_progress").notNull().default("{}"), billingProgress: text("billing_progress").notNull().default("{}"),
}, t => [index("idx_legacy_trainings_student").on(t.studentId), index("idx_legacy_trainings_source").on(t.sourceStudentId)]);

export const legacyVehiclePrices = sqliteTable("legacy_vehicle_prices", {
  id: text("id").primaryKey(), trainingId: text("training_id").notNull(), studentId: text("student_id").notNull(),
  vehicleSourceId: text("vehicle_source_id").notNull().default(""), licenseClass: text("license_class").notNull().default(""),
  prices: text("prices").notNull().default("{}"),
}, t => [index("idx_legacy_vehicle_prices_training").on(t.trainingId), index("idx_legacy_vehicle_prices_student").on(t.studentId)]);

export const legacyInvoices = sqliteTable("legacy_invoices", {
  id: text("id").primaryKey(), studentId: text("student_id").notNull(), invoiceNo: text("invoice_no").notNull(),
  issueDate: text("issue_date").notNull().default(""), amountCents: integer("amount_cents").notNull().default(0), openCents: integer("open_cents").notNull().default(0),
  paid: integer("paid", { mode: "boolean" }).notNull().default(false), cancelled: integer("cancelled", { mode: "boolean" }).notNull().default(false),
  cancellationReason: text("cancellation_reason").notNull().default(""), correctionNo: text("correction_no").notNull().default(""), correctionDate: text("correction_date").notNull().default(""),
}, t => [index("idx_legacy_invoices_student").on(t.studentId), index("idx_legacy_invoices_number").on(t.invoiceNo)]);

export const legacyPayments = sqliteTable("legacy_payments", {
  id: text("id").primaryKey(), studentId: text("student_id").notNull(), bookingDate: text("booking_date").notNull().default(""),
  amountCents: integer("amount_cents").notNull().default(0), description: text("description").notNull().default(""),
}, t => [index("idx_legacy_payments_student").on(t.studentId)]);

export const communicationMessages = sqliteTable("communication_messages", {
  providerMessageId: text("provider_message_id").notNull().default(""),
  deliveredAt: text("delivered_at").notNull().default(""),
  deliveryCheckedAt: text("delivery_checked_at").notNull().default(""),
  relatedInvoiceId: text("related_invoice_id").notNull().default(""),
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  channel: text("channel").notNull().default("email"),
  direction: text("direction").notNull().default("ausgehend"),
  recipient: text("recipient").notNull().default(""),
  subject: text("subject").notNull().default(""),
  body: text("body").notNull().default(""),
  status: text("status").notNull().default("entwurf"),
  relatedContractId: text("related_contract_id").notNull().default(""),
  sentAt: text("sent_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_communication_student_created").on(table.studentId, table.createdAt),
  index("idx_communication_status_created").on(table.status, table.createdAt),
]);

export const studentContracts = sqliteTable("student_contracts", {
  id: text("id").primaryKey(),
  contractNo: text("contract_no").notNull().unique(),
  studentId: text("student_id").notNull(),
  contractType: text("contract_type").notNull().default("Ausbildungsvertrag"),
  status: text("status").notNull().default("entwurf"),
  licenseClass: text("license_class").notNull().default("B"),
  validFrom: text("valid_from").notNull().default(""),
  validUntil: text("valid_until").notNull().default(""),
  amountCents: integer("amount_cents").notNull().default(0),
  note: text("note").notNull().default(""),
  sentAt: text("sent_at").notNull().default(""),
  signedAt: text("signed_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_student_contracts_student_created").on(table.studentId, table.createdAt),
  index("idx_student_contracts_status").on(table.status),
]);

export const ftgReceipts=sqliteTable('ftg_receipts',{id:text('id').primaryKey(),owner:text('owner').notNull(),filename:text('filename').notNull(),mime:text('mime').notNull(),sha:text('sha').notNull(),status:text('status').notNull().default('draft'),data:text('data').notNull(),createdAt:text('created_at').notNull(),revision:integer('revision').notNull().default(0)},t=>[uniqueIndex('ftgReceipts_owner_sha').on(t.owner,t.sha),index('ftgReceipts_owner_created').on(t.owner,t.createdAt)]);
export const ftgReceiptEvents=sqliteTable('ftg_receipt_events',{id:text('id').primaryKey(),receiptId:text('receipt_id').notNull().references(()=>ftgReceipts.id),owner:text('owner').notNull(),action:text('action').notNull(),data:text('data').notNull(),createdAt:text('created_at').notNull()});

export const datevCashPackages = sqliteTable("datev_cash_packages", {
  id: text("id").primaryKey(), packageNo: text("package_no").notNull().unique(),
  periodFrom: text("period_from").notNull(), periodTo: text("period_to").notNull(),
  cashName: text("cash_name").notNull(), expectedCount: integer("expected_count").notNull(),
  verified: integer("verified").notNull().default(0), totalCents: integer("total_cents").notNull(),
  status: text("status").notNull().default("prepared"), objectKey: text("object_key").notNull(),
  sha256: text("sha256").notNull(), snapshot: text("snapshot").notNull(),
  createdAt: text("created_at").notNull(), createdBy: text("created_by").notNull(),
  confirmedAt: text("confirmed_at").notNull().default(""), confirmedBy: text("confirmed_by").notNull().default(""), confirmation: text("confirmation").notNull().default(""),
},t=>[check("datev_cash_package_verified",sql`${t.verified} >= 0`)]);
export const datevCashItems = sqliteTable("datev_cash_items", {
  cashId: text("cash_id").primaryKey(), packageId: text("package_id").notNull().references(()=>datevCashPackages.id),
},t=>[index("idx_datev_cash_package").on(t.packageId)]);

export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  action: text("action").notNull(),
  summary: text("summary").notNull(),
  details: text("details").notNull().default("{}"),
  actor: text("actor").notNull().default("Verwaltung"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, t => [index("idx_audit_entity").on(t.entityType, t.entityId), index("idx_audit_created").on(t.createdAt)]);

// Monthly analysis facts derived from the immutable DEGENER source. Identical
// activity in student, instructor and vehicle exports remains in separate scopes.
export const legacyMetrics = sqliteTable('legacy_metrics', {
  id:text('id').primaryKey(), runId:text('run_id').notNull(), sourceKind:text('source_kind').notNull(), sourceKey:text('source_key').notNull(),
  month:text('month').notNull().default(''), branch:text('branch').notNull().default(''), licenseClass:text('license_class').notNull().default(''),
  staffSourceId:text('staff_source_id').notNull().default(''), vehicleSourceId:text('vehicle_source_id').notNull().default(''),
  metric:text('metric').notNull(), label:text('label').notNull().default(''), count:integer('count').notNull().default(0),
  minutes:integer('minutes').notNull().default(0), amountCents:integer('amount_cents').notNull().default(0), openCents:integer('open_cents').notNull().default(0),
},t=>[index('idx_legacy_metrics_month').on(t.month,t.metric),index('idx_legacy_metrics_source').on(t.sourceKind,t.sourceKey),index('idx_legacy_metrics_dimensions').on(t.staffSourceId,t.vehicleSourceId,t.licenseClass)]);

// Shared Ausbildungsdiagrammkarte, separate from billable driving lessons.
export const trainingDiagramCounters = sqliteTable('training_diagram_counters', {
  id: text('id').primaryKey(), studentId: text('student_id').notNull().references(()=>students.id,{onDelete:'cascade'}),
  profile: text('profile').notNull(), itemKey: text('item_key').notNull(), count: integer('count').notNull().default(0),
},t=>[uniqueIndex('idx_diagram_counter_student_profile_item').on(t.studentId,t.profile,t.itemKey),check('diagram_count_valid',sql`${t.count} BETWEEN 0 AND 9999`)]);
export const trainingDiagramNotes = sqliteTable('training_diagram_notes', {
  id: text('id').primaryKey(), studentId: text('student_id').notNull().references(()=>students.id,{onDelete:'cascade'}),
  profile: text('profile').notNull(), note: text('note').notNull().default(''), revision: integer('revision').notNull().default(0),
},t=>[uniqueIndex('idx_diagram_notes_student_profile').on(t.studentId,t.profile)]);
export const trainingDiagramEvents = sqliteTable('training_diagram_events', {
  id: text('id').primaryKey(), studentId: text('student_id').notNull().references(()=>students.id,{onDelete:'cascade'}),
  profile: text('profile').notNull(), itemKey: text('item_key').notNull(), action: text('action').notNull(), delta: integer('delta').notNull().default(0),
  beforeValue: text('before_value').notNull(), afterValue: text('after_value').notNull(), actor: text('actor').notNull(), staffId: text('staff_id').notNull().default(''), createdAt: text('created_at').notNull(),
},t=>[index('idx_diagram_events_student_created').on(t.studentId,t.createdAt)]);

export const diagramMaterials = sqliteTable('diagram_materials', {
 key:text('key').primaryKey(), info:text('info').notNull().default(''), images:text('images').notNull().default('[]'), locations:text('locations').notNull().default('[]'), videos:text('videos').notNull().default('[]'),revision:integer('revision').notNull().default(0),updatedAt:text('updated_at').notNull().default(''),actor:text('actor').notNull().default(''),
});
export const diagramPositions = sqliteTable('diagram_positions', {
 id:text('id').primaryKey(),profile:text('profile').notNull(),sectionId:text('section_id').notNull(),label:text('label').notNull(),archived:integer('archived').notNull().default(0),createdAt:text('created_at').notNull(),
});
export const diagramReports = sqliteTable('diagram_reports', {
 id:text('id').primaryKey(),studentId:text('student_id').notNull().references(()=>students.id),profile:text('profile').notNull(),language:text('language').notNull(),day:text('day').notNull(),text:text('text').notNull(),html:text('html').notNull(),email:text('email').notNull(),status:text('status').notNull().default('draft'),createdAt:text('created_at').notNull(),
});

export const diagramGrants = sqliteTable('diagram_grants', {id:text('id').primaryKey(),studentId:text('student_id').notNull().references(()=>students.id),staffId:text('staff_id').notNull().references(()=>staffMembers.id),grantedBy:text('granted_by').notNull().default(''),createdAt:text('created_at').notNull()},t=>[uniqueIndex('idx_diagram_grants_student_staff').on(t.studentId,t.staffId)]);

// Receipts make retransmission safe after a lost mobile connection.
export const mobileSyncReceipts = sqliteTable('mobile_sync_receipts', {
 key:text('key').primaryKey(),deviceId:text('device_id').notNull(),requestId:text('request_id').notNull(),
 fingerprint:text('fingerprint').notNull(),state:text('state').notNull(),status:integer('status').notNull().default(202),
 result:text('result').notNull().default('{}'),createdAt:text('created_at').notNull(),
},t=>[index('idx_mobile_sync_device').on(t.deviceId,t.createdAt)]);

export const lessonQrTokens = sqliteTable('lesson_qr_tokens', {tokenHash:text('token_hash').primaryKey(),appointmentId:text('appointment_id').notNull(),expiresAt:text('expires_at').notNull()}, t=>[index('idx_lesson_qr_appointment').on(t.appointmentId)]);

export const lessonQrSessions=sqliteTable('lesson_qr_sessions',{appointmentId:text('appointment_id').primaryKey(),firstScannedAt:text('first_scanned_at').notNull().default(''),expiresAt:text('expires_at').notNull().default('')});

export const datevPdfPackages = sqliteTable('datev_pdf_packages', {
 format:text('format').notNull().default('pdf'),
 id:text('id').primaryKey(),packageNo:text('package_no').notNull().unique(),periodFrom:text('period_from').notNull(),periodTo:text('period_to').notNull(),
 objectKey:text('object_key').notNull(),sha256:text('sha256').notNull(),invoiceCount:integer('invoice_count').notNull(),totalCents:integer('total_cents').notNull(),
 status:text('status').notNull().default('exported'),createdAt:text('created_at').notNull(),createdBy:text('created_by').notNull(),confirmedAt:text('confirmed_at').notNull().default(''),confirmation:text('confirmation').notNull().default(''),confirmedBy:text('confirmed_by').notNull().default(''),
});
export const datevPdfItems = sqliteTable('datev_pdf_items', {
 invoiceId:text('invoice_id').primaryKey().references(()=>invoices.id),packageId:text('package_id').notNull().references(()=>datevPdfPackages.id),invoiceNo:text('invoice_no').notNull(),grossCents:integer('gross_cents').notNull(),
},t=>[index('idx_datev_pdf_items_package').on(t.packageId)]);

// Separate collection workflow; invoice principal and allocations are never changed here.
export const dunningCases = sqliteTable("dunning_cases", {
 invoiceId:text("invoice_id").primaryKey(), holdUntil:text("hold_until").notNull().default(""), holdReason:text("hold_reason").notNull().default(""), disputed:integer("disputed",{mode:"boolean"}).notNull().default(false), checkedOn:text("checked_on").notNull().default(""), checkedToken:text("checked_token").notNull().default(""), updatedAt:text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
export const dunningLetters = sqliteTable("dunning_letters", {
 id:text("id").primaryKey(), invoiceId:text("invoice_id").notNull(), stage:text("stage").notNull(), deadline:text("deadline").notNull(), snapshot:text("snapshot").notNull(), status:text("status").notNull().default("prepared"), recipientEmail:text("recipient_email").notNull().default(""), sentOn:text("sent_on").notNull().default(""), deliveryNote:text("delivery_note").notNull().default(""), providerMessageId:text("provider_message_id").notNull().default(""), createdAt:text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`), updatedAt:text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
},t=>[index("idx_dunning_letters_invoice").on(t.invoiceId),index("idx_dunning_letters_status").on(t.status),uniqueIndex("idx_dunning_one_open_letter").on(t.invoiceId).where(sql`${t.status} IN ('prepared','sending','unclear')`)]);

// Separate review metadata only. No business records are changed by decisions.
export const masterDataReviews=sqliteTable('master_data_reviews',{
 id:text('id').primaryKey(),domain:text('domain').notNull(),ftgId:text('ftg_id').notNull(),remoteId:text('remote_id').notNull(),state:text('state').notNull(),ftgHash:text('ftg_hash').notNull(),remoteHash:text('remote_hash').notNull(),sourceHash:text('source_hash').notNull(),sourceCapturedAt:text('source_captured_at').notNull(),revision:integer('revision').notNull(),reason:text('reason').notNull(),actor:text('actor').notNull(),updatedAt:text('updated_at').notNull(),mutationId:text('mutation_id').notNull(),
},t=>[uniqueIndex('idx_master_confirmed_ftg').on(t.domain,t.ftgId).where(sql`${t.state} = 'confirmed'`),uniqueIndex('idx_master_confirmed_remote').on(t.domain,t.remoteId).where(sql`${t.state} = 'confirmed'`)]);
export const masterDataReviewEvents=sqliteTable('master_data_review_events',{
 id:text('id').primaryKey(),reviewId:text('review_id').notNull(),revision:integer('revision').notNull(),requestHash:text('request_hash').notNull(),beforeState:text('before_state').notNull(),afterState:text('after_state').notNull(),actor:text('actor').notNull(),createdAt:text('created_at').notNull(),
},t=>[uniqueIndex('idx_master_review_event_revision').on(t.reviewId,t.revision)]);
