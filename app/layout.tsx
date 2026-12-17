import type { Metadata } from "next";
import { appIcons } from "@/lib/app-icons";
import ButtonIcons from "@/components/button-icons";
import "./globals.css";
import "./din-5008.css";
import "./dunning-detail.css";
import "./student-directory.css";
import "./compact-workspace.css";
import "./student-record.css";
import "./document-print.css";
import "./workspace-contrast.css";
import "./workspace-density.css";
import "./workspace-design.css";
import "./mobile-app-design.css";
import "./verwaltung-handy.css";
import "./help-portal.css";
// Design-System zuletzt: zentrale Größen, Ecken und Farben haben Vorrang
import "./design-system.css";
export const metadata: Metadata = {
  title: "FTG Fahrschulverwaltung",
  description: "Fahrschüler, Online-Anmeldungen, Abrechnung und DATEV-Vorbereitung für das Fahrschulteam Thorsten Gels.",
  manifest: "/manifest-v2.webmanifest",
  appleWebApp: { capable: true, title: "Schülerverwaltung", statusBarStyle: "default" },
  icons: appIcons('verwaltung'),
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="de"><body className="antialiased" data-ftg-density="compact">{children}<ButtonIcons /></body></html>;
}
