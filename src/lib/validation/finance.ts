import { z } from "zod";
import { validDay } from "@/lib/finance/engine";
const id=z.uuid();
const amount=z.string().max(15).regex(/^-?\d+$/).refine(value => /^-?\d+$/.test(value)&&BigInt(value)>=BigInt(-1000000000000)&&BigInt(value)<=BigInt(1000000000000));
export const walletInput=z.object({id:id.optional(),version:z.number().int().positive().optional(),name:z.string().trim().min(1).max(60),type:z.enum(["cash","mobile","bank","savings","other"]),opening_balance:amount.refine(value=>/^-?\d+$/.test(value)&&BigInt(value)>=BigInt(0)),include_in_total:z.boolean(),color:z.string().regex(/^#[\da-fA-F]{6}$/)}).strict();
export const entryInput=z.object({id:id.optional(),version:z.number().int().positive().optional(),kind:z.enum(["income","expense","transfer","refund","adjustment"]),wallet_id:id,destination_wallet_id:id.nullable(),category_id:id.nullable(),refund_of:id.nullable(),amount,description:z.string().trim().min(1).max(140),notes:z.string().max(1000),occurred_on:z.string().refine(validDay)}).strict().superRefine((data,ctx)=>{
  if(!/^-?\d+$/.test(data.amount))return;
  if (BigInt(data.amount)===BigInt(0) || (data.kind!=="adjustment"&&BigInt(data.amount)<BigInt(0))) ctx.addIssue({code:"custom",message:"Invalid amount",path:["amount"]});
  if ((data.kind==="transfer") !== !!data.destination_wallet_id || data.wallet_id===data.destination_wallet_id) ctx.addIssue({code:"custom",message:"Invalid transfer"});
  if ((data.kind==="refund") !== !!data.refund_of) ctx.addIssue({code:"custom",message:"Refund requires original expense"});
  if (["income","expense","refund"].includes(data.kind) !== !!data.category_id) ctx.addIssue({code:"custom",message:"Invalid category"});
});
export const mutationSchema=z.discriminatedUnion("operation",[
  z.object({operation:z.literal("wallet.create"),payload:walletInput,request_key:id}).strict(),
  z.object({operation:z.literal("wallet.update"),payload:walletInput.required({id:true,version:true}),request_key:id}).strict(),
  z.object({operation:z.literal("wallet.archive"),payload:z.object({id,version:z.number().int().positive(),archived:z.boolean()}).strict(),request_key:id}).strict(),
  z.object({operation:z.literal("wallet.delete"),payload:z.object({id,version:z.number().int().positive()}).strict(),request_key:id}).strict(),
  z.object({operation:z.literal("entry.save"),payload:entryInput,request_key:id}).strict(),
  z.object({operation:z.literal("entry.delete"),payload:z.object({id,version:z.number().int().positive()}).strict(),request_key:id}).strict(),
]);
