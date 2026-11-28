import type { Metadata, Viewport } from "next";
import { Manrope, Noto_Sans_Myanmar } from "next/font/google";
import { Providers } from "@/components/providers";
import { headers } from 'next/headers';
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
const myanmar = Noto_Sans_Myanmar({ subsets: ["myanmar"], variable: "--font-myanmar" });
export const metadata: Metadata = { title: "Money MM — AI Personal Finance", description: "Smart money. Better life.", applicationName: "Money MM", appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Money MM" }, icons: { icon: "/icons/icon.svg", apple: "/icons/icon.svg" } };
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F5F6FA" }, { media: "(prefers-color-scheme: dark)", color: "#0D0E14" }], width: "device-width", initialScale: 1, viewportFit: "cover" };
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { const nonce=(await headers()).get('x-nonce')??undefined; return <html lang="my" suppressHydrationWarning><body className={`${manrope.variable} ${myanmar.variable}`}><Providers nonce={nonce}>{children}</Providers></body></html>; }
