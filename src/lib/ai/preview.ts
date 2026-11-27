import type {PlanningSnapshot} from '@/lib/finance/planning';
import type {EditableBudget} from './contracts';
export function budgetPreview(items:EditableBudget[],snapshot:PlanningSnapshot){
 const edited=new Set(items.flatMap(i=>i.id?[i.id]:[]));
 return [...new Set(items.map(i=>i.due_on.slice(0,7)))].map(month=>{
  const current=snapshot.plans.filter(p=>p.active&&p.kind==='budget'&&p.category_id&&p.due_on.slice(0,7)===month);
  const sum=(rows:{amount:string}[])=>rows.filter(r=>/^\d+$/.test(r.amount)).reduce((n,r)=>n+BigInt(r.amount),BigInt(0));
  const proposed=sum(current.filter(p=>!edited.has(p.id)))+sum(items.filter(i=>i.category_id&&i.due_on.slice(0,7)===month));
  return {month,current:sum(current).toString(),proposed:proposed.toString(),difference:(proposed-sum(current)).toString(),expected:snapshot.expected_income??'0',overExpected:proposed>BigInt(snapshot.expected_income??'0')};
 });
}
