import Link from 'next/link';
import {loadFinance} from '@/lib/services/finance';
import {ReportsWorkspace} from '@/components/reports/workspace';
export default async function CalendarPage(){const data=await loadFinance();if(data.migrationRequired)return <main className="auth-panel card"><h1>Finance migration လိုအပ်ပါသည်</h1><Link href="/app">ပင်မ</Link></main>;return <ReportsWorkspace snapshot={data.snapshot} today={data.today} language={data.language} initialTab="calendar"/>;}
