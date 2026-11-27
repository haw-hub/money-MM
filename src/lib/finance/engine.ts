import type { Entry, Protection, Snapshot, Wallet } from "./types";

const ZERO = BigInt(0);
export function money(value: string | number | bigint): bigint {
  if (typeof value === "number" && !Number.isSafeInteger(value)) throw new Error("Unsafe money input");
  if (!/^-?\d+$/.test(String(value))) throw new Error("Whole MMK required");
  return BigInt(value);
}
export function formatMoney(value: string | bigint) { return `${new Intl.NumberFormat("en-US").format(money(value))} MMK`; }
export function localDate(instant: Date, timezone = "Asia/Yangon") {
  if (!Number.isFinite(instant.getTime())) throw new Error("Invalid instant");
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)!.value).join("-");
}
export function validDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) === value;
}
export function addDays(day: string, count: number) { if (!validDay(day)) throw new Error("Invalid date"); const date = new Date(`${day}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + count); return date.toISOString().slice(0,10); }
export function planningDays(today: string, salaryDay: number | null) {
  if (!validDay(today)) throw new Error("Invalid date");
  const [year,month,day] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year,month,0)).getUTCDate();
  if (salaryDay == null) return lastDay - day + 1;
  if (!Number.isInteger(salaryDay) || salaryDay < 1 || salaryDay > 31) throw new Error("Invalid salary day");
  let next = new Date(Date.UTC(year,month-1,Math.min(salaryDay,lastDay)));
  const now = new Date(`${today}T00:00:00Z`);
  if (next <= now) next = new Date(Date.UTC(year,month,Math.min(salaryDay,new Date(Date.UTC(year,month+1,0)).getUTCDate())));
  return Math.max(1,Math.round((next.getTime()-now.getTime())/86400000));
}
export function walletBalances(wallets: Wallet[], entries: Entry[], asOf: string) {
  if(!validDay(asOf)||new Set(wallets.map(wallet=>wallet.id)).size!==wallets.length)throw new Error("Invalid wallet snapshot");
  const balances = new Map(wallets.map(wallet => [wallet.id,money(wallet.opening_balance)]));
  const change = (id:string, amount:bigint) => { if (!balances.has(id)) throw new Error("Unknown wallet"); balances.set(id,balances.get(id)!+amount); };
  for (const entry of entries) {
    if (!validDay(entry.occurred_on)) throw new Error("Invalid ledger date");
    if (entry.occurred_on > asOf) continue;
    const amount = money(entry.amount);
    if (amount===ZERO || (entry.kind !== "adjustment" && amount < ZERO)) throw new Error("Invalid ledger amount");
    if (entry.kind === "transfer") {
      if (!entry.destination_wallet_id || entry.destination_wallet_id === entry.wallet_id) throw new Error("Invalid transfer");
      change(entry.wallet_id,-amount); change(entry.destination_wallet_id,amount);
    } else change(entry.wallet_id,entry.kind === "expense" ? -amount : amount);
  }
  return balances;
}
function floorDivide(a:bigint,b:bigint) { return a >= ZERO ? a/b : -((-a+b-BigInt(1))/b); }
export function dailyAllowance(spendable: bigint, todayNetExpense: bigint, days: number) {
  if (!Number.isInteger(days)) throw new Error("Invalid horizon");
  const allowance = floorDivide(spendable + todayNetExpense, BigInt(Math.max(1,days)));
  return { allowance: allowance.toString(), remaining: (allowance - todayNetExpense).toString(), days:Math.max(1,days) };
}
function protectedBalance(snapshot:Snapshot,balances:Map<string,bigint>,protections:Protection[]){
  const eligible = new Set(snapshot.wallets.filter(wallet => wallet.include_in_total).map(wallet => wallet.id));
  const total = [...balances].filter(([id]) => eligible.has(id)).reduce((sum,[,amount])=>sum+amount,ZERO);
  // Savings wallets protect existing assets; linked allocations against the
  // same wallet must not subtract those assets a second time. Savings debt
  // remains visible and reduces spendable funds rather than becoming protection.
  let protectedFunds = snapshot.wallets.filter(wallet=>eligible.has(wallet.id)&&wallet.type==="savings").reduce((sum,wallet)=>sum+(balances.get(wallet.id)!>ZERO?balances.get(wallet.id)!:ZERO),ZERO);
  const dedicatedProtected=protectedFunds;
  const seen = new Map<string,Protection>();
  for (const allocation of protections) {
    if (money(allocation.amount) < ZERO || !balances.has(allocation.wallet_id)) throw new Error("Invalid protection");
    const previous = seen.get(allocation.funding_id);
    if (previous) { if (previous.wallet_id!==allocation.wallet_id || money(previous.amount)!==money(allocation.amount)) throw new Error("Conflicting funding allocation"); continue; }
    seen.set(allocation.funding_id,allocation);
    if (eligible.has(allocation.wallet_id)&&snapshot.wallets.find(wallet=>wallet.id===allocation.wallet_id)?.type!=="savings") protectedFunds += money(allocation.amount);
  }
  return {total,protectedFunds,dedicatedProtected};
}
export function summarize(snapshot: Snapshot, today: string, salaryDay: number | null = null, protections: Protection[] = []) {
  if (!validDay(today)) throw new Error("Invalid date");
  const balances = walletBalances(snapshot.wallets,snapshot.transactions,today);
  const {total,protectedFunds,dedicatedProtected}=protectedBalance(snapshot,balances,protections);
  let income=ZERO, expense=ZERO, todayExpense=ZERO;
  const categories = new Map<string,bigint>();
  const days = new Map(Array.from({length:7},(_,index)=>[addDays(today,index-6),ZERO] as const));
  for (const tx of snapshot.transactions) {
    if (tx.occurred_on > today) continue;
    const amount=money(tx.amount);
    const net = tx.kind==="expense" ? amount : tx.kind==="refund" ? -amount : ZERO;
    if (tx.occurred_on.slice(0,7)===today.slice(0,7)) {
      if (tx.kind==="income") income+=amount;
      expense+=net;
      if (tx.category_id && net!==ZERO) categories.set(tx.category_id,(categories.get(tx.category_id)??ZERO)+net);
    }
    if (tx.occurred_on===today) todayExpense+=net;
    if (days.has(tx.occurred_on)) days.set(tx.occurred_on,days.get(tx.occurred_on)!+net);
  }
  const spendable=total-protectedFunds;
  const beforeBalances=walletBalances(snapshot.wallets,snapshot.transactions.filter(tx=>tx.occurred_on!==today||!['expense','refund'].includes(tx.kind)),today);
  const before=protectedBalance(snapshot,beforeBalances,protections);
  const dailyConsumption=(before.total-before.protectedFunds)-spendable;
  return {
    total:total.toString(), income:income.toString(), expense:expense.toString(), todayExpense:todayExpense.toString(),
    protected:protectedFunds.toString(), liquid:(total-dedicatedProtected).toString(), spendable:spendable.toString(), shortfall:(spendable<ZERO?-spendable:ZERO).toString(),
    daily:dailyAllowance(spendable,dailyConsumption,planningDays(today,salaryDay)),
    balances:Object.fromEntries([...balances].map(([id,value])=>[id,value.toString()])),
    categories:[...categories].map(([id,amount])=>({id,amount:amount.toString()})),
    week:[...days].map(([date,amount])=>({date,amount:amount.toString()})),
  };
}
