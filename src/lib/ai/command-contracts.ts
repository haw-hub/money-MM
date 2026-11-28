import {z} from 'zod';
import {mutationSchema} from '@/lib/validation/finance';
import {planningMutation} from '@/lib/validation/planning';
import {validDay} from '@/lib/finance/engine';

const whole=(v:string)=>/^-?\d+$/.test(v);
const money=z.string().max(14).regex(/^-?\d+$/).refine(v=>whole(v)&&BigInt(v)>=BigInt('-1000000000000')&&BigInt(v)<=BigInt('1000000000000'));
const label=z.string().trim().max(140).nullable();
const date=z.string().refine(validDay).nullable();
export const commandIntents=['expense','income','transfer','save','release_savings','refund','adjust','edit_entry','delete_entry','create_wallet','edit_wallet','archive_wallet','restore_wallet','delete_wallet','budget','goal','bill','reservation','recurring','edit_plan','cancel_plan','resume_plan','pay_bill','fulfill_reservation','run_rule'] as const;
export const interpretedCommand=z.object({
 intent:z.enum(commandIntents),amount:money.nullable(),match_amount:money.nullable(),wallet:label,destination:label,category:label,target:label,name:label,
 date,match_date:date,frequency:z.enum(['daily','weekly','monthly','yearly','custom']).nullable(),interval_days:z.number().int().min(1).max(3660).nullable(),wallet_type:z.enum(['cash','bank','mobile','savings','other']).nullable(),
}).strict();
export const commandOutputSchema=z.object({needs_clarification:z.boolean(),question:z.string().max(400),commands:z.array(interpretedCommand).max(5)}).strict();
const financeActions=mutationSchema.options.map(s=>s.omit({request_key:true}));
const planningActions=planningMutation.options.map(s=>s.omit({request_key:true}));
const savingAction=z.object({operation:z.literal('saving.deposit'),payload:z.object({wallet_id:z.uuid(),destination_wallet_id:z.uuid().nullable(),amount:money.refine(v=>whole(v)&&BigInt(v)>BigInt(0)),occurred_on:z.string().refine(validDay),name:z.string().trim().min(1).max(60)}).strict()}).strict();
export const commandActionSchema=z.union([...financeActions,...planningActions,savingAction]);
export const commandConfirmation=z.object({kind:z.literal('command'),draft_id:z.uuid(),confirmed:z.literal(true),request_key:z.uuid(),actions:z.array(commandActionSchema).min(1).max(5)}).strict();
export type InterpretedCommand=z.infer<typeof interpretedCommand>;
export type CommandAction=z.infer<typeof commandActionSchema>;
export interface CommandPreview {actions:CommandAction[];summaries:string[];assumptions:string[];question:string;choices?:{id:string;label:string}[]}
