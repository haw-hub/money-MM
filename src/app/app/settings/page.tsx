import Link from "next/link";
import { getAccount } from "@/lib/services/account";
import { ProfileForm, type AccountValues } from "@/components/account/profile-form";
import { AccountActions } from "@/components/account/account-actions";
export default async function Settings() {
  const { profile, settings } = await getAccount();
  const defaults = { ...settings, display_name: profile.display_name, wallets: [] } as AccountValues;
  return <main className="settings-page settings-padded"><Link className="text-link" href="/app">{settings.language==='my'?'ပင်မစာမျက်နှာ':'Home'}</Link><ProfileForm defaults={defaults}/><Link className="text-link" href="/forgot-password">{settings.language==='my'?'စကားဝှက် ပြန်သတ်မှတ်ရန်':'Reset password'}</Link><AccountActions language={settings.language} deletion/></main>;
}
