"use client";
import {useState,useRef,useCallback,useEffect,ReactNode} from 'react';
import {useUser} from './UserContext';
import BottomNav from './BottomNav';
import './duo.css';

type RecordSet<T>={rev:number;data:T};
type Book='ledger'|'reports';
const memory=new Map<Book,RecordSet<unknown>>();
let opened:Promise<IDBDatabase>|undefined;
function db(){
  if(!opened)opened=new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('abao-pair-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('records');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=req.onblocked=()=>reject();
  });
  return opened;
}
async function cache(book:Book,value?:RecordSet<unknown>|null){
  const database=await db();
  const store=database.transaction('records',value===undefined?'readonly':'readwrite').objectStore('records');
  if(value===null){store.clear();return}
  return new Promise<RecordSet<unknown>|undefined>((resolve,reject)=>{
    const req=store.get(book);
    req.onsuccess=()=>{
      if(value && (!req.result||req.result.rev<=value.rev))store.put(value,book);
      resolve(req.result);
    };
    req.onerror=()=>reject();
  });
}
export function useBook<T>(book:Book){
  const {currentUser}=useUser();
  const [record,setRecord]=useState<RecordSet<T>|undefined>(()=>memory.get(book) as RecordSet<T>|undefined);
  const [locked,lock]=useState(false),[busy,setBusy]=useState(false),[error,warn]=useState('');
  const [status,note]=useState('同步中…');
  const seq=useRef(0),writing=useRef(false);
  const request=useCallback(async(action?:unknown,code?:string,rev?:number)=>{
    if(writing.current||!currentUser)return false;
    const index=++seq.current;
    const mutate=!!action||!!code;
    if(mutate){writing.current=true;setBusy(true)}
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),16000);
    try{
      const res=await fetch('/api/duo',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({book,by:currentUser,action,code,rev,known:memory.get(book)?.rev}),cache:'no-store',signal:controller.signal});
      if(index!==seq.current)return false;
      if(res.status===401){
        memory.clear();setRecord(undefined);lock(true);note('');
        void cache(book,null).catch(()=>{});
        try{localStorage.removeItem('duo.paired')}catch{}
        warn(code?'配對碼不正確，請再試一次':'');return false;
      }
      if(!res.ok)throw Error(res.status===409?'另一支手機已更新，請確認最新內容再送出':res.status===422?'資料已異動或格式錯誤，請確認內容':'同步失敗，請再試一次');
      const next:RecordSet<T>=res.status===204 ? memory.get(book) as RecordSet<T> : await res.json();
      if(!next)throw Error('請重新整理');
      if(index!==seq.current)return false;
      memory.set(book,next);setRecord(old=>old?.rev===next.rev?old:next);
      lock(false);note('已同步 '+new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Taipei'}));
      if(mutate)warn('');
      try{localStorage.setItem('duo.paired','1')}catch{}
      void cache(book,next).catch(()=>{});
      return true;
    }catch(e){
      if(index===seq.current){
        note('同步失敗 · 請重新整理');
        if(mutate)warn(e instanceof Error && !/^[a-z]/i.test(e.message)?e.message:'連線中斷，請先重新整理確認結果');
      }
      return false;
    }finally{
      clearTimeout(timeout);
      if(mutate){writing.current=false;setBusy(false)}
    }
  },[book,currentUser]);
  useEffect(()=>{
    let active=true;
    try{
      if(localStorage.getItem('duo.paired'))void cache(book).then(saved=>{
        if(active && saved && seq.current===1 && localStorage.getItem('duo.paired'))setRecord(old=>old||saved as RecordSet<T>);
      }).catch(()=>{});
    }catch{}
    const wake=()=>{if(!document.hidden)void request()};
    wake();const timer=setInterval(wake,60000);
    window.addEventListener('online',wake);document.addEventListener('visibilitychange',wake);
    return ()=>{active=false;seq.current++;clearInterval(timer);window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake)};
  },[request,book]);
  async function run(action:unknown){
    if(!record||writing.current)return false;
    const ok=await request(action,undefined,record.rev);
    if(!ok)void request();
    return ok;
  }
  return {data:record?.data,rev:record?.rev,busy,error,status,locked,run,refresh:()=>request(),pair:(s:string)=>request(undefined,s),user:currentUser!};
}
type Controller=ReturnType<typeof useBook>;
export function Shell({ctl,title,actions,children}:{ctl:Controller;title:string;actions?:ReactNode;children:ReactNode}){
  const [code,set]=useState('');
  return <main className="duo"><div className="wrap">
    <header><h1>{title}</h1>{actions}</header>
    {!ctl.locked && <div className="line subtle"><span role="status">{ctl.status}</span><button onClick={ctl.refresh} disabled={ctl.busy}>↻ 重新整理</button></div>}
    {ctl.error&&<p className="alert" role="alert">{ctl.error}</p>}
    {ctl.locked?<form className="panel" onSubmit={e=>{e.preventDefault();void ctl.pair(code.trim())}}>
      <h2>兩人的私人空間</h2><p>請輸入共用配對碼。這支手機配對一次後，記帳和回報都能使用。</p>
      <input type="password" aria-label="配對碼" placeholder="貼上配對碼" autoComplete="off" value={code} onChange={e=>set(e.target.value)} required/>
      <button className="primary" disabled={ctl.busy}>配對</button>
    </form>:ctl.data?children:<section className="panel">{ctl.status}</section>}
    </div><BottomNav/></main>
}
