import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VScrap — Save the good stuff.",
  description:
    "Meet VScrap, your personal media companion. Save supported videos and audio, choose your quality, and keep your favorites in a local library.",
  applicationName: "VScrap",
  icons: { icon: "/logo.svg" },
  openGraph: {
    title: "VScrap — Save the good stuff.",
    description:
      "Your links. Your library. Your little corner of the internet.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
