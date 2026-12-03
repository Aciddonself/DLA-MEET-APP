import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DLA-Meet — Meet. Learn. Make it happen.",
  description: "Open-source, embeddable video meetings, study materials, and collaborative whiteboards for classrooms, organizations, and teams.",
  applicationName: "DLA-Meet",
};

export const viewport: Viewport = { themeColor: "#f6f5ef", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
