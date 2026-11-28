import type {z} from 'zod';
import type {recentMessageSchema} from './contracts';

// A small, visible, per-request excerpt. Never fetch saved history implicitly.
export function recentChatMessages(messages:{role:string;content:string}[]):z.infer<typeof recentMessageSchema>[] {
 return messages.filter(m=>m.role==='user'||m.role==='assistant').slice(-4)
  .map(m=>({role:m.role as 'user'|'assistant',content:m.content.slice(0,400).trim()})).filter(m=>m.content.length>0);
}
