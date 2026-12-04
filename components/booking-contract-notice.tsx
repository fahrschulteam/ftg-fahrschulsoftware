import { contractStart } from "@/lib/price-change";

type BookingStudent = { firstName: string; lastName: string; data?: Record<string, unknown> | null };

export default function BookingContractNotice({ student, day }: { student?: BookingStudent; day: string }) {
  if (!student) return null;
  const signed = contractStart(student.data ?? {});
  if (signed && (!day || signed <= day)) return null;
  return <p role="status" className="booking-contract-notice">
    <strong>{student.firstName} {student.lastName}: {signed ? "Vertragsdatum liegt nach dem Termin." : "Vertragsdatum fehlt."}</strong>{" "}
    Der Termin kann vereinbart werden. Für die Unterschrift zur Fahrstunde muss das Büro das tatsächliche Vertragsdatum oben in der Schülerakte erfassen. Es muss spätestens der Tag der Fahrt sein.
  </p>;
}
