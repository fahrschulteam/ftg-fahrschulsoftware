import type { Metadata } from "next";
import InstructorMobilePage from "./instructor-app";

// Mit ?install=<Code>: persönliches Manifest. Wird diese Seite auf den Home-Bildschirm gelegt,
// verbindet sich die installierte App beim ersten Öffnen selbst.
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const raw = (await searchParams).install; const code = typeof raw === "string" && /^[a-f0-9]{64}$/i.test(raw) ? raw.toLowerCase() : "";
  return code ? { manifest: `/fahrlehrer/manifest?code=${code}` } : {};
}

export default function Page() { return <InstructorMobilePage />; }
