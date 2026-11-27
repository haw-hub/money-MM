import {z} from 'zod';
import {validDay} from '@/lib/finance/engine';
const id=z.uuid(),version=z.number().int().positive();
const amount=z.string().max(13).regex(/^\d+$/).refine(s=>/^\d+$/.test(s)&&BigInt(s)<=BigInt('1000000000000'));
const day=z.string().refine(s=>validDay(s)&&s>='1900-01-01');
export const planInput=z.object({id:id.optional(),version:version.optional(),kind:z.enum(['budget','reservation','goal','bill','rule']),name:z.string().trim().min(1).max(140),amount:amount.refine(s=>/^\d+$/.test(s)&&BigInt(s)>BigInt(0)),wallet_id:id.nullable(),category_id:id.nullable(),funding_id:id.nullable(),due_on:day,frequency:z.enum(['daily','weekly','monthly','yearly','custom']),interval_days:z.number().int().min(1).max(3660).optional(),notes:z.string().max(1000).optional(),priority:z.enum(['low','normal','high']).optional(),entry_kind:z.enum(['income','expense']),active:z.boolean()}).strict().superRefine((p,c)=>{
 if(p.id&&!p.version)c.addIssue({code:'custom',message:'Version required'});
 if(['bill','rule'].includes(p.kind)&&(!p.wallet_id||!p.category_id))c.addIssue({code:'custom',message:'Wallet and category required'});
 if(p.kind==='budget'&&!p.due_on.endsWith('-01'))c.addIssue({code:'custom',message:'Budget requires month start'});
 if(['budget','rule'].includes(p.kind)&&p.funding_id)c.addIssue({code:'custom',message:'Invalid funding'});
});
export const planningMutation=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('plan.save'),payload:planInput,request_key:id}).strict(),
 z.object({operation:z.literal('fund.save'),payload:z.object({id:id.optional(),version:version.optional(),wallet_id:id,amount}).strict().refine(p=>!p.id||!!p.version),request_key:id}).strict(),
 z.object({operation:z.enum(['bill.pay','reservation.fulfill','payment.restore','rule.run']),payload:z.object({id,version}).strict(),request_key:id}).strict(),
 z.object({operation:z.literal('notification.read'),payload:z.object({key:z.string().min(1).max(180)}).strict(),request_key:id}).strict(),
 z.object({operation:z.literal('period.save'),payload:z.object({until:day.nullable(),expected_until:day.nullable()}).strict(),request_key:id}).strict(),
 z.object({operation:z.literal('budget.template'),payload:z.object({total:amount.refine(s=>/^\d+$/.test(s)&&BigInt(s)>=BigInt(100)),due_on:day.refine(s=>s.endsWith('-01')),items:z.array(z.object({category_id:id,name:z.string().trim().min(1).max(140),percent:z.number().int().min(1).max(100)}).strict()).min(1).max(30)}).strict().refine(p=>p.items.reduce((s,i)=>s+i.percent,0)<=100&&new Set(p.items.map(i=>i.category_id)).size===p.items.length),request_key:id}).strict(),
]);
