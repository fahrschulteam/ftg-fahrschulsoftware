type DashboardStudent = {
  id: string;
  status: string;
};

type DashboardService = {
  studentId: string;
  status: string;
  invoiceId?: string | null;
  quantity: number;
  unitPriceCents: number;
  taxRate: number;
};

export function activeUnbilledServices(students: DashboardStudent[], services: DashboardService[]) {
  const activeStudentIds = new Set(
    students.filter((student) => student.status !== "archiviert").map((student) => student.id),
  );
  const rows = services.filter(
    (service) => activeStudentIds.has(service.studentId) && service.status === "offen" && !service.invoiceId,
  );

  return {
    count: rows.length,
    grossCents: rows.reduce(
      (sum, service) => sum + Math.round(service.quantity * service.unitPriceCents * (1 + service.taxRate / 100)),
      0,
    ),
  };
}
