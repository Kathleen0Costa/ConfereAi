import "@fontsource-variable/geist";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ConfereAI · Gestão patrimonial",
    template: "%s · ConfereAI",
  },
  description: "Gestão patrimonial da 1ª Unidade Regional – Belo Horizonte.",
  robots: { index: false, follow: false },
  icons: { icon: "/confere-192.png", apple: "/confere-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#F8F9FB",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
