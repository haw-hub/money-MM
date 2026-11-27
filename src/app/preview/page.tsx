import Link from "next/link";
import { Dashboard } from "@/components/dashboard/dashboard";
export default function Preview() { return <><div className="preview-ribbon"><span>UI နမူနာ · Preview only</span><Link href="/login">အကောင့်ဝင်ရန် / Sign in</Link></div><Dashboard/></>; }
