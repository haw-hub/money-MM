import {FinancePage} from "@/components/finance/page";
export default async function Records({searchParams}:{searchParams:Promise<{wallet?:string}>}){const {wallet}=await searchParams;return <FinancePage tab="records" wallet={wallet}/>;}
