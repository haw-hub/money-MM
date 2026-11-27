import type {Entry} from "./types";
export interface RecordFilters { search:string;wallet:string;category:string;kind:string;from:string;to:string;sort:string }
export function filterRecords(entries:Entry[],filters:RecordFilters){
  const result=entries.filter(tx=>(!filters.search||`${tx.description} ${tx.notes}`.toLocaleLowerCase().includes(filters.search.toLocaleLowerCase()))&&(!filters.wallet||tx.wallet_id===filters.wallet||tx.destination_wallet_id===filters.wallet)&&(!filters.category||tx.category_id===filters.category)&&(!filters.kind||tx.kind===filters.kind)&&(!filters.from||tx.occurred_on>=filters.from)&&(!filters.to||tx.occurred_on<=filters.to));
  return result.sort((a,b)=>filters.sort==="amount"?(BigInt(a.amount)>BigInt(b.amount)?-1:BigInt(a.amount)<BigInt(b.amount)?1:a.id.localeCompare(b.id)):filters.sort==="oldest"?a.occurred_on.localeCompare(b.occurred_on)||a.id.localeCompare(b.id):b.occurred_on.localeCompare(a.occurred_on)||b.id.localeCompare(a.id));
}
export function csvCell(value:string){const safe=/^[=+\-@\t\r\n]|^\s+[=+\-@]/.test(value)?`'${value}`:value;return `"${safe.replaceAll('"','""')}"`;}
export function recordsCsv(entries:Entry[],walletNames:Map<string,string>,categoryNames:Map<string,string>){
  return "\uFEFF"+[["Date","Type","Wallet","Destination","Category","Amount MMK","Description","Notes"],...entries.map(tx=>[tx.occurred_on,tx.kind,walletNames.get(tx.wallet_id)??"",walletNames.get(tx.destination_wallet_id??"")??"",categoryNames.get(tx.category_id??"")??"",tx.amount,tx.description,tx.notes])].map(row=>row.map(csvCell).join(",")).join("\r\n");
}
