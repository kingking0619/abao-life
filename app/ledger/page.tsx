"use client";
import {Portrait} from "@/components/Portrait";
import {useEffect,useState,useRef} from "react";
import {Shell,useBook} from "@/components/Duo";
import {users,money,other,split,calculate,direction,taipei,type User,type Expense,type Ledger,type Adjustment} from "@/lib/duo";

const modes={self:'自己出',half:'平均分帳',custom:'自訂分帳'};
function Changes({lines}:{lines:Adjustment[]}){
  return <div className="alert">
    <strong>過往結清金額有異動</strong>
    {lines.map(l=><p key={l.id}>{l.title} · {l.previous}<br/>
      原分帳 {direction(l.before)}<br/>調整後 {direction(l.after)}<br/>
      <b>補計 {direction(l.after-l.before)}</b></p>)}
  </div>
}
function Expenses({book,by,run,busy,rev}:{book:Ledger;by:User;run:(a:unknown)=>Promise<boolean>;busy:boolean;rev?:number}){
  const [date,setDate]=useState(()=>taipei());
  useEffect(()=>{const t=setInterval(()=>setDate(taipei()),15000);return()=>clearInterval(t)},[]);
  const today=date.slice(0,10),last=book.settlements.at(-1);
  const first=book.expenses.filter(e=>!e.removed).map(e=>e.at.slice(0,10)).sort()[0];
  const [range,choose]=useState<string[]|null>(null);
  const [from,to]=range??[last?.to??(first&&first<today?first:today),today];
  const result=calculate(book,from,to,!range);
  const [showBurden,toggle]=useState(false),[confirming,confirmAt]=useState<number>(),[notice,notify]=useState('');
  const [id,edit]=useState(''),[payer,pick]=useState(by),[title,name]=useState(''),[value,amount]=useState('');
  const [mode,select]=useState<Expense['mode']>('self'),[custom,share]=useState(''),[time,when]=useState('');
  const [editRev,version]=useState<number>();
  const form=useRef<HTMLFormElement>(null);
  const total=Number(value),due=mode==='self'?0:mode==='half'?split(total,payer):Number(custom);
  const valid=!!title.trim()&&Number.isSafeInteger(total)&&total>0&&total<=999999999&&Number.isInteger(due)&&due>=0&&due<=total&&(mode!=='custom'||custom!=='');
  function fill(e?:Expense){
    edit(e?.id??'');version(e?rev:undefined);pick(e?.payer??by);name(e?.title??'');amount(e?String(e.amount):'');
    select(e?.mode??'self');share(e?String(e.share):'');when(e?.at??'');
    if(e)form.current?.scrollIntoView({behavior:'smooth',block:'start'});
  }
  const mismatch=!!id&&editRev!==rev;
  async function save(){
    if(!valid||mismatch)return;
    const at=time||taipei();
    if(at.slice(0,10)>today){notify('消費日期不能晚於今天');return}
    if(await run({type:'expense',id,title,payer,amount:total,mode,share:due,at})){
      notify((id?'已修改 ':'已新增 ')+title+' · '+money(total));
      if(at.slice(0,10)<from || at.slice(0,10)>to)choose([at.slice(0,10),at.slice(0,10)]);
      fill();
    }
  }
  const firstOpen=result.late.map(e=>e.at.slice(0,10)).sort()[0];
  return <>
    <section className="panel">
      <div className="line"><h2>{range?'自訂期間':'本期未結清'}</h2>
        <button className="compact" onClick={()=>choose(range?null:[from,to])}>{range?'回到本期':'查看區間'}</button></div>
      <div className="cols dates">
        <label>起始日<input type="date" value={from} max={to} onChange={e=>e.target.value&&choose([e.target.value,to])}/></label>
        <label>結束日<input type="date" value={to} min={from} max={today} onChange={e=>e.target.value&&choose([from,e.target.value])}/></label>
      </div>
      <div className="line"><b>{showBurden?'實際負擔':'實際付款'}</b>
        <button className="compact" onClick={()=>toggle(!showBurden)}>⇄ 看{showBurden?'付款':'負擔'}</button></div>
      <div className="cols">{users.map((u,i)=><div key={u}><Portrait name={u}/> {u}
        <div className="sum">{money((showBurden?result.burden:result.paid)[i])}</div>
        <small>應付{other(u)} {money(result.owed[i])}</small></div>)}</div>
      {range&&<p className="subtle">統計包含已結清的消費，結清只計入未付項目與歷史差額。</p>}
      {firstOpen&&<button className="compact" onClick={()=>choose([firstOpen,to])}>另有 {result.late.length} 筆較早的未結消費 · 展開區間</button>}
      {!!result.changes.length&&<Changes lines={result.changes}/>}
      <p className="text-center font-bold">{result.lines.length?direction(result.net):'目前沒有待結清項目'}</p>
      <button className="primary" disabled={busy||!result.lines.length||from>to||to>today} onClick={()=>confirmAt(rev)}>結清本期</button>
      <details className="mt-3"><summary>結清紀錄 · {book.settlements.length}</summary>
        {book.settlements.slice().reverse().map(s=><details className="row" key={s.id}>
          <summary>{s.from} ～ {s.to}<br/>{direction(s.net)}<small>{s.by} · {taipei(new Date(s.at)).replace('T',' ')}</small></summary>
          {s.lines.map(l=><div className="line" key={l.id}><span>{l.previous?'補計 · ':''}{l.title}</span><small>{direction(l.after-l.before)}</small></div>)}
        </details>)}
      </details>
    </section>
    {confirming!==undefined&&<div className="overlay"><section className="sheet" role="dialog" aria-label="確認結清">
      <h2>確認已完成付款？</h2><p>{from} ～ {to}</p>
      {!!result.changes.length&&<Changes lines={result.changes}/>}
      <p className="sum">{direction(result.net)}</p>
      <p>由 {by} 記錄結清。只記錄已付款的事實，不會自動轉帳。</p>
      {confirming!==rev&&<p className="alert">資料已更新，請關閉後重新確認。</p>}
      <div className="cols"><button disabled={busy} onClick={()=>confirmAt(undefined)}>取消</button>
      <button className="chosen" disabled={busy||confirming!==rev} onClick={async()=>{
        const ok=await run({type:'settle',from,to,net:result.net,open:!range});
        confirmAt(undefined);if(ok){choose(null);notify('已記錄結清，可在結清紀錄查看')}
      }}>已付款，結清</button></div>
    </section></div>}
    <form ref={form} className="panel scroll-mt-4" onSubmit={e=>{e.preventDefault();void save()}}>
      <fieldset disabled={busy}>
      <div className="line"><h2>{id?'編輯消費':'快速記帳'}</h2>{id&&<button type="button" onClick={()=>fill()}>取消編輯</button>}</div>
      {notice&&<p role="status" className="good rounded-xl p-2">{notice}</p>}
      {mismatch&&<p className="alert">清單已有變動，請重新選取要修改的消費。</p>}
      <p>誰付的錢？</p><div className="cols">{users.map(u=><button type="button" key={u} aria-pressed={payer===u} className={payer===u?'chosen':''} onClick={()=>pick(u)}><Portrait name={u}/> {u}</button>)}</div>
      <label>消費內容<input value={title} maxLength={120} placeholder="例如 晚餐、停車費" onChange={e=>{name(e.target.value);notify('')}} required/></label>
      <label>金額（NT$）<input inputMode="numeric" value={value} placeholder="0" onChange={e=>amount(e.target.value.replace(/\D/g,'').slice(0,9))} required/></label>
      <div className="modes">{(Object.keys(modes) as Expense['mode'][]).map(m=>
        <button type="button" key={m} className={mode===m?'chosen':''} onClick={()=>{select(m);if(m==='custom'&&!custom)share(String(split(total,payer)))}}>{modes[m]}</button>)}</div>
      {mode==='custom'&&<label>{other(payer)} 負擔金額<input inputMode="numeric" value={custom} onChange={e=>share(e.target.value.replace(/\D/g,'').slice(0,9))} required/></label>}
      {due>total?<p className="alert">分帳金額不能超過消費總額</p>:<p className="subtle">{payer} 負擔 {money(total-due)}　{other(payer)} 負擔 {money(due)}</p>}
      <label>消費時間 · 台灣<input type="datetime-local" max={today+"T23:59"} value={time||date} onChange={e=>when(e.target.value)} required/></label>
      <button className="primary" disabled={busy||!valid||mismatch}>{busy?'儲存中…':id?'儲存修改':'＋ 新增消費'}</button>
      </fieldset>
    </form>
    <section className="panel"><h2>消費紀錄 · {result.rows.length}</h2>
      {!result.rows.length&&<p className="subtle">這段期間沒有消費。可切換區間查看已結清紀錄。</p>}
      {result.rows.map(e=><div className="row" key={e.id}>
        <div className="line"><b><Portrait name={e.payer}/> {e.title}</b><strong>{money(e.amount)}</strong></div>
        <small>{e.at.replace('T',' ')} · {e.payer}付款 · {modes[e.mode]}</small>
        <div className="line"><small>{e.share?other(e.payer)+' 應付 '+money(e.share):'不分帳'}{result.previous.has(e.id)?' · 已結算':''}</small>
        <div><button className="bare" disabled={busy} onClick={()=>fill(e)}>編輯</button>
        <button className="bare" disabled={busy} onClick={async()=>{
          if(confirm('刪除「'+e.title+'」？'+(result.previous.has(e.id)?'已結清差額會在下次補計。':''))&&await run({type:'remove',id:e.id})&&id===e.id)fill()
        }}>刪除</button></div></div>
      </div>)}
    </section>
  </>;
}
export default function LedgerPage(){
  const ctl=useBook<Ledger>('ledger');
  return <Shell title="💰 雙人記帳" ctl={ctl}>
    {ctl.data&&<Expenses key={ctl.user} book={ctl.data} by={ctl.user} run={ctl.run} busy={ctl.busy} rev={ctl.rev}/>}
  </Shell>
}
