"use client";
import { ThemeProvider } from "next-themes";
import { ServiceWorkerRegistration } from "@/components/service-worker";
export function Providers({ children }: { children: React.ReactNode }) { return <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>{children}<ServiceWorkerRegistration /></ThemeProvider>; }
