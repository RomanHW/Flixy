import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProviders } from "@/components/app-providers";
import { Navbar } from "@/components/navbar";
import { PwaRegister } from "@/components/pwa-register";
import { ProfileGate } from "@/components/profile-gate";

export const metadata: Metadata = {
  title: "Flixy — Movies, Shows & Anime",
  description: "Discover what to watch next. Your personal streaming catalog for movies, series and anime.",
  applicationName: "Flixy",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Flixy" },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppProviders>
          <Navbar />
          <ProfileGate />
          <PwaRegister />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
