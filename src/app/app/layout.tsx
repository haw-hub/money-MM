import { requireUser } from "@/lib/auth/session";
export const dynamic = "force-dynamic";
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <div className="protected-root">{children}</div>;
}
