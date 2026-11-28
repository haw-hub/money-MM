import { requireUser } from "@/lib/auth/session";
import {Suspense} from 'react';
import {AppShell} from '@/components/navigation/app-shell';
import {AccountIdentity} from '@/components/navigation/account-identity';
export const dynamic = "force-dynamic";
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <AppShell><Suspense fallback={null}><AccountIdentity/></Suspense>{children}</AppShell>;
}
