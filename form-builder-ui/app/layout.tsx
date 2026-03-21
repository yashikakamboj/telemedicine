import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Telemedicine Patient Intake",
  description: "Portfolio landing, patient intake flows, and backend-driven form builder"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
