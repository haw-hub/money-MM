"use client";
import { ThemeProvider } from "next-themes";
import { ServiceWorkerRegistration } from "@/components/service-worker";
export function Providers({ children,nonce }: { children: React.ReactNode;nonce?:string }) { return <ThemeProvider nonce={nonce} attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>{children}<ServiceWorkerRegistration /></ThemeProvider>; }
