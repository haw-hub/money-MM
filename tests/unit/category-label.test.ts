import {it,expect} from 'vitest';
import {categoryLabel} from '@/lib/finance/category-label';
import {resolveExtraction,resolveBudgets} from '@/lib/ai/domain';
import type {PlanningSnapshot} from '@/lib/finance/planning';
const food={id:'c',name:'Food & Drinks',type:'expense' as const,is_default:true};
it('translates seeded categories for display without mutating the canonical name',()=>{
 expect(categoryLabel(food,'my')).toBe('အစားအသောက်');expect(categoryLabel(food,'en')).toBe('Food & Drinks');expect(food.name).toBe('Food & Drinks');
});
it('preserves user-created, renamed and unmarked category labels',()=>{
 for(const category of [{...food,is_default:false},{id:'c',name:'Food & Drinks',type:'expense' as const},...['My lunch','__proto__','constructor','toString'].map(name=>({...food,name}))])expect(categoryLabel(category,'my')).toBe(category.name);
});
const snapshot:PlanningSnapshot={wallets:[{id:'w',name:'Cash',type:'cash',currency:'MMK',opening_balance:'0',include_in_total:true,archived:false,color:'#7567F8',version:1}],categories:[food],transactions:[],plans:[],funds:[],occurrences:[],reads:[]};
it('resolves translated default names from AI to the same owner category ID',()=>{
 const result=resolveExtraction({needs_clarification:false,question:'',transactions:[{kind:'expense',amount:'5000',currency:'MMK',wallet:'Cash',destination:null,category:'အစားအသောက်',description:'Lunch',date:'2026-11-28'}]},snapshot,'2026-11-28','ဒီနေ့ Cash အစားအသောက် 5000 ကျပ်');
 expect(result.items[0].category_id).toBe('c');
 const budget=resolveBudgets({needs_clarification:false,question:'',budgets:[{category:'အစားအသောက်',amount:'5000',month:'2026-11',reason:'Test'}]},snapshot);expect(budget.items[0]).toMatchObject({category_id:'c',name:'Food & Drinks'});
});
it('does not guess between a translated default label and an identically named custom category',()=>{
 expect(()=>resolveBudgets({needs_clarification:false,question:'',budgets:[{category:'အစားအသောက်',amount:'5000',month:'2026-11',reason:'Test'}]},{...snapshot,categories:[food,{id:'other',name:'အစားအသောက်',type:'expense'}]})).toThrow('AI_CLARIFICATION_REQUIRED');
});
