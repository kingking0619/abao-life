export const users=['國王老師','阿寶'] as const;
export type User=typeof users[number];
export const other=(u:User)=>u===users[0]?users[1]:users[0];
export const icon=(u:User)=>u===users[0]?'👑':'🧸';
export const money=(n:number)=>'$'+n.toLocaleString('en-US');
export function taipei(date=new Date()){
  return new Date(date.getTime()+8*3600000).toISOString().slice(0,16);
}
export type Expense={id:string;title:string;at:string;payer:User;amount:number;mode:'self'|'half'|'custom';share:number;removed?:boolean};
export type Adjustment={id:string;title:string;before:number;after:number;previous?:string};
export type Settlement={id:string;from:string;to:string;at:string;by:User;net:number;lines:Adjustment[]};
export type Ledger={expenses:Expense[];settlements:Settlement[]};
export type Reply={text:string;by:User;at:string};
export type Item={id:string;title:string;replies:Reply[];done?:{at:string;by:User}};
export type Reports={items:Item[]};
export const split=(amount:number,payer:User)=>payer===users[0]?Math.floor(amount/2):Math.ceil(amount/2);
export function signed(e:Expense){return e.removed?0:e.payer===users[0]?e.share:-e.share}
export function direction(n:number){
  return n===0?'雙方不用轉帳':(n>0?'阿寶 → 國王老師 ':'國王老師 → 阿寶 ')+money(Math.abs(n));
}
export function calculate(book:Ledger,from:string,to:string,open:boolean){
  const previous=new Map<string,{value:number;period:string}>();
  for(const s of book.settlements) for(const line of s.lines)
    previous.set(line.id,{value:line.after,period:s.from+' ～ '+s.to});
  const rows:Expense[]=[],lines:Adjustment[]=[],late:Expense[]=[];
  const paid=[0,0],owed=[0,0];
  for(const e of book.expenses){
    const prev=previous.get(e.id), day=e.at.slice(0,10), current=signed(e);
    if(prev && prev.value!==current)
      lines.push({id:e.id,title:e.title,before:prev.value,after:current,previous:prev.period});
    if(e.removed || (open && prev)) continue;
    if(day<from || day>to){
      if(open && !prev && day<from) late.push(e);
      continue;
    }
    rows.push(e);
    const i=e.payer===users[0]?0:1;
    paid[i]+=e.amount; owed[1-i]+=e.share;
    if(!prev) lines.push({id:e.id,title:e.title,before:0,after:current});
  }
  const burden=paid.map((v,i)=>v-owed[1-i]+owed[i]);
  return {rows:rows.reverse().sort((a,b)=>b.at.localeCompare(a.at)),paid,owed,burden,previous,lines,late,
    changes:lines.filter(l=>l.previous),net:lines.reduce((n,l)=>n+l.after-l.before,0)};
}
export function applyAction(kind:string,state:any,by:User,a:any,now= new Date().toISOString()){
  const text=(s:unknown,max=500)=>{
    if(typeof s!=='string'||!s.trim()||s.length>max)throw Error('文字長度不符');
    return s.trim();
  };
  const date=(s:string)=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||new Date(s).toISOString().slice(0,10)!==s)throw Error('日期錯誤');
    return s;
  };
  if(kind==='ledger'){
    const b=state as Ledger;
    const e=b.expenses.find(v=>v.id===a.id&&!v.removed);
    if(a.type==='settle'){
      const from=date(a.from),to=date(a.to);
      if(from>to||to>taipei(new Date(now)).slice(0,10))throw Error('區間錯誤');
      const {lines,net}=calculate(b,from,to,!!a.open);
      if(!lines.length || net!==a.net)throw Error('請重新確認金額');
      b.settlements.push({id:crypto.randomUUID(),at:now,by,from,to,lines,net});
    }else if(a.type==='remove'&&e){e.removed=true}
    else if(a.type==='expense'){
      const {payer,amount,mode,at}=a;
      if((a.id&&!e)||!users.includes(payer)||!Number.isSafeInteger(amount)||amount<1||amount>999999999 ||
        !['self','half','custom'].includes(mode)||typeof at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at)||
        at.slice(0,10)>taipei(new Date(now)).slice(0,10)||taipei(new Date(at+':00+08:00'))!==at)throw Error('格式錯誤');
      const share=mode==='self'?0:mode==='half'?split(amount,payer):a.share;
      if(!Number.isInteger(share)||share<0||share>amount)throw Error('分帳金額錯誤');
      const next={id:e?.id??crypto.randomUUID(),title:text(a.title,120),at,payer,amount,mode,share};
      if(e)Object.assign(e,next);else b.expenses.push(next);
    }else throw Error('找不到此筆消費');
    return b;
  }
  const b=state as Reports;
  const active=b.items.filter(i=>!i.done),done=b.items.filter(i=>i.done);
  const item=b.items.find(i=>i.id===a.id);
  function reply(i:Item,s:string){i.replies.push({text:text(s,4000),by,at:now})}
  if(a.type==='replace'){
    const titles=text(a.content,40000).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    if(!titles.length||titles.length>300)throw Error('清單長度錯誤');
    b.items=[...titles.map(t=>({id:crypto.randomUUID(),title:text(t),replies:[]})),...done];
  }else if(a.type==='sort'){
    const map=new Map(active.map(i=>[i.id,i]));
    if(!Array.isArray(a.ids)||a.ids.length!==active.length||new Set(a.ids).size!==active.length||a.ids.some((id:string)=>!map.has(id)))throw Error('排序錯誤');
    b.items=[...a.ids.map((id:string)=>map.get(id)!),...done];
  }else if(a.type==='reply'){
    const entries=Object.entries(a.drafts);
    if(!entries.length)throw Error('沒有回覆');
    for(const [id,t] of entries){
      const i=active.find(i=>i.id===id);
      if(!i)throw Error('項目已更新');
      reply(i,t as string);
    }
  }else if(item&&a.type==='edit'&&!item.done)item.title=text(a.title).replace(/[\r\n]+/g,' ');
  else if(item&&a.type==='finish'&&!item.done){
    if(a.reply)reply(item,a.reply);
    item.done={at:now,by};
  }else if(item&&a.type==='undo'&&item.done){
    delete item.done;b.items=[...active,item,...done.filter(i=>i!==item)];
  }else throw Error('無效操作');
  return b;
}
