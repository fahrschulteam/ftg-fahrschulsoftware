import type { Metadata, Viewport } from "next";
import { appIcons } from "@/lib/app-icons";
import "./mobile.css";

export const metadata: Metadata = {
  title: "FTG Fahrlehrer-App",
  manifest: "/manifest-fahrlehrer.webmanifest",
  icons: appIcons('fahrlehrer'),
  appleWebApp: { capable: true, title: "FTG Fahrlehrer", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function FahrlehrerLayout({ children }: { children: React.ReactNode }) {
  return <div className="driver-fixed-viewport">{children}</div>;
}
