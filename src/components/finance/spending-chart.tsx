'use client';
import {Area,AreaChart,ResponsiveContainer,Tooltip,XAxis} from 'recharts';
import {formatMoney} from '@/lib/finance/engine';

export default function SpendingChart({week}:{week:{date:string;amount:string}[]}){
 return <div className="live-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={week.map(point=>({...point,plot:Number(point.amount),day:point.date.slice(5)}))}><defs><linearGradient id="actual-spending" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7567F8" stopOpacity={0.3}/><stop offset="100%" stopColor="#7567F8" stopOpacity={0}/></linearGradient></defs><XAxis dataKey="day" axisLine={false} tickLine={false} fontSize={12}/><Tooltip formatter={(_value,_name,item)=>formatMoney((item.payload as {amount:string}).amount)}/><Area type="monotone" dataKey="plot" stroke="#7567F8" strokeWidth={3} fill="url(#actual-spending)"/></AreaChart></ResponsiveContainer></div>;
}
