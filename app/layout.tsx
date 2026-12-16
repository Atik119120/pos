import type { Metadata, Viewport } from "next";
import "./globals.css";
import { RestroProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Hunter Cafe — Restaurant POS & Management",
  description:
    "Clean, decoupled Restaurant Point of Sale, Kitchen Display, Tables, QR Self-Ordering, Inventory & Accounting system.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Hunter Cafe",
  },
};

export const viewport: Viewport = {
  themeColor: "#f97316",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <RestroProvider>{children}</RestroProvider>
      </body>
    </html>
  );
}
