import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./noir.css";
export const metadata: Metadata = {
  title: "ScopeLens — Evidence before agreement",
  description:
    "An evidence-first project brief workspace by ByteCoders. Turn vague requests into confirmed scope, clear questions and reviewable briefs.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
