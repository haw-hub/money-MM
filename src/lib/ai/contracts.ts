import {z} from 'zod';
import {entryInput} from '@/lib/validation/finance';
import {planInput} from '@/lib/validation/planning';
import {validDay} from '@/lib/finance/engine';
import {commandConfirmation} from './command-contracts';
export type ProviderName='gemini'|'groq';
export type Task='extract'|'chat'|'budget'|'command';
export const positiveMoney=z.string().max(13).regex(/^[1-9]\d*$/).refine(s=>/^[1-9]\d*$/.test(s)&&BigInt(s)<=BigInt('1000000000000'));
const day=z.string().refine(s=>validDay(s)&&s>='1900-01-01');
const proposedEntry=z.object({kind:z.enum(['income','expense','transfer']),amount:positiveMoney,currency:z.literal('MMK'),wallet:z.string().max(60).nullable(),destination:z.string().max(60).nullable(),category:z.string().max(60).nullable(),description:z.string().min(1).max(140),date:day.nullable()}).strict();
export const extractionSchema=z.object({needs_clarification:z.boolean(),question:z.string().max(500),transactions:z.array(proposedEntry).max(20)}).strict();
export const budgetSchema=z.object({needs_clarification:z.boolean(),question:z.string().max(500),budgets:z.array(z.object({category:z.string().max(60),amount:positiveMoney,month:z.string().regex(/^\d{4}-\d{2}$/),reason:z.string().min(1).max(400)}).strict()).max(20)}).strict();
export const factKeys=['total','income','expense','spendable','protected','shortfall','todayExpense','dailyAllowance','remainingToday','budgetAllocated','expectedIncome'] as const;
// Monetary facts are rendered by deterministic code, never model arithmetic.
export const chatSchema=z.object({explanation:z.string().trim().min(1).max(3000)
 .regex(/^[^0-9၀-၉]*$/,'Use fact keys, not numeric claims')
 .refine(s=>!s.replace(/\{\{([a-zA-Z]+)\}\}/g,(token,key)=>factKeys.includes(key)?'':token).match(/[{}]/),'Only allowlisted fact placeholders are supported'),facts:z.array(z.enum(factKeys)).max(11)}).strict();
export const preferencesSchema=z.object({allow_gemini:z.boolean(),allow_groq:z.boolean(),share_summary:z.boolean(),save_history:z.boolean()}).strict();
export const recentMessageSchema=z.object({role:z.enum(['user','assistant']),content:z.string().trim().min(1).max(400)}).strict();
export const requestSchema=z.object({task:z.enum(['extract','chat','budget','command']),text:z.string().trim().min(1).max(3000),language:z.enum(['my','en']),request_key:z.uuid(),conversation:z.uuid().nullable(),preferred_wallet:z.uuid().optional(),selected_record:z.uuid().optional(),share_recent:z.boolean().optional(),recent_messages:z.array(recentMessageSchema).max(4).optional()}).strict().refine(p=>!p.recent_messages?.length||(p.task==='chat'&&p.share_recent===true),'Recent context requires explicit chat-only sharing');
const confirmedEntry=entryInput.refine(p=>!p.id&&!p.version&&['income','expense','transfer'].includes(p.kind));
const confirmedBudget=planInput.refine(p=>p.kind==='budget');
const legacyConfirmation=z.object({draft_id:z.uuid(),confirmed:z.literal(true),request_key:z.uuid(),kind:z.enum(['extract','budget']),items:z.array(z.union([confirmedEntry,confirmedBudget])).min(1).max(20)}).strict().superRefine((p,c)=>{
 if(p.items.some(i=>p.kind==='extract'?!['income','expense','transfer'].includes(i.kind):i.kind!=='budget'))c.addIssue({code:'custom',message:'Wrong draft kind'});
 const keys=p.items.map(i=>JSON.stringify(i));if(new Set(keys).size!==keys.length)c.addIssue({code:'custom',message:'Duplicate items'});
});
export const confirmSchema=z.union([legacyConfirmation,commandConfirmation]);
export interface AIState{preferences:z.infer<typeof preferencesSchema>;used:number;limit:number;command_version?:number;conversations:{id:string;title:string;created_at:string}[]}
export type EditableEntry=z.infer<typeof entryInput>;
export type EditableBudget=Omit<z.infer<typeof planInput>,'kind'>&{kind:'budget'};
