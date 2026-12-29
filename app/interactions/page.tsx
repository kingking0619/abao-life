"use client";
import {Portrait} from "@/components/Portrait";
import Link from 'next/link';
import {useEffect,useState,useLayoutEffect,useRef} from 'react';
import {DndContext,closestCenter,PointerSensor,KeyboardSensor,useSensor,useSensors} from '@dnd-kit/core';
import {SortableContext,arrayMove,useSortable,sortableKeyboardCoordinates,verticalListSortingStrategy} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {Shell,useBook} from '@/components/Duo';
import {taipei,type Item,type Reports,type User} from '@/lib/duo';

const local=(iso:string)=>taipei(new Date(iso)).replace('T',' ');
type Drafts=Record<string,string>;
function Chat({item,user}:{item:Item;user:User}){
  return item.replies.map((r,i)=><div key={i} className={'bubble'+(r.by===user?' mine':'')}>
    <small><Portrait name={r.by}/> {r.by} · {local(r.at)}</small>{r.text}
  </div>);
}
function Card({item,user,busy,draft,write,run}:{item:Item;user:User;busy:boolean;draft:string;write:(s:string)=>void;run:(a:unknown)=>Promise<boolean>}){
  const replyBox=useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(()=>{
    const box=replyBox.current;
    if(!box || window.CSS?.supports('field-sizing','content')) return;
    function resize(){
      if(!box) return;
      box.style.height='auto';
      if(box.value)box.style.height=(box.scrollHeight+2)+'px';
    }
    resize();
    if(!draft)return;
    window.addEventListener('resize',resize);
    return ()=>window.removeEventListener('resize',resize);
  },[draft]);
  const {attributes,listeners,setNodeRef,transform,transition,isDragging}=useSortable({id:item.id,disabled:busy});
  return <article className="panel" ref={setNodeRef} style={{transform:CSS.Transform.toString(transform),transition,position:'relative',zIndex:isDragging?30:undefined}}>
    <div className="line">
      <button className="grip" {...attributes} {...listeners} aria-label={'拖曳 '+item.title}>⠿</button>
      <b className="flex-1">{item.title}</b>
      <button className="bare shrink-0" disabled={busy} onClick={()=>{
        const title=prompt('編輯回報主題',item.title)?.trim();
        if(title && title!==item.title)void run({type:'edit',id:item.id,title});
      }}>編輯</button>
      <button className="good compact shrink-0" disabled={busy} onClick={async()=>{
        const reply=draft.trim();
        if(reply&&!confirm('一起送出此條草稿並標示完成？'))return;
        if(await run({type:'finish',id:item.id,reply}))write('');
      }}>完成</button>
    </div>
    <Chat item={item} user={user}/>
    <textarea ref={replyBox} className="reply-box" rows={1} maxLength={4000} disabled={busy} placeholder="輸入回覆…" aria-label={'回覆 '+item.title} value={draft} onChange={e=>write(e.target.value)}/>
  </article>;
}

function Board({ctl}:{ctl:ReturnType<typeof useBook<Reports>>}){
  const {user,busy,run}=ctl;
  const key='duo.draft.v1.'+user;
  const [drafts,set]=useState<Drafts>(()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return {}}});
  const [replaceRev,setReplaceRev]=useState<number>();
  const [creating,show]=useState(false),[content,type]=useState(''),[msg,tell]=useState(''),[manual,copyText]=useState('');
  const [pending,order]=useState<Item[]|null>(null);
  const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:5}}),
    useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
  const items=ctl.data!.items;
  const active=pending??items.filter(i=>!i.done);
  const done=items.filter(i=>i.done).sort((a,b)=>b.done!.at.localeCompare(a.done!.at));
  const batch=Object.fromEntries(active.filter(i=>drafts[i.id]?.trim()).map(i=>[i.id,drafts[i.id].trim()]));
  const count=Object.keys(batch).length;
  const [dragStart,setStart]=useState<number>();
  const save=(next:Drafts)=>{
    set(next);try{localStorage.setItem(key,JSON.stringify(next))}catch{tell('草稿只會保留至離開頁面')}
  };
  useEffect(()=>{if(msg){const t=setTimeout(()=>tell(''),3500);return()=>clearTimeout(t)}},[msg]);
  async function exportList(){
    const value=active.map(i=>i.title.replace(/[\r\n]+/g,' ')).join('\n');
    try{await navigator.clipboard.writeText(value)}
    catch{
      const el=document.createElement('textarea');el.value=value;document.body.appendChild(el);el.select();
      let ok=false;try{ok=document.execCommand('copy')}catch{}finally{el.remove()}
      if(!ok){copyText(value);return}
    }
    tell('已複製 '+active.length+' 條回報');
  }
  return <>
    <div className="line report-actions"><h2>待處理 · {active.length}</h2>
      <button className="compact" disabled={busy} onClick={()=>{setReplaceRev(ctl.rev);show(!creating)}}>{creating?'收起':'＋ 發布新清單'}</button></div>
    {creating&&<section className="panel"><h2>發布新清單</h2>
      <textarea placeholder="一行一個主題" rows={6} maxLength={40000} value={content} disabled={busy} onChange={e=>type(e.target.value)}/>
      <p className="subtle">會替換未完成項目與對話，已完成區永久保留。</p>
      {replaceRev!==ctl.rev&&<p className="alert">清單剛有更新。請先收起並確認新內容後再覆蓋，輸入的文字會保留。</p>}
      <button className="primary" disabled={!content.trim()||busy||replaceRev!==ctl.rev} onClick={async()=>{
        if(!confirm('確定覆蓋 '+active.length+' 個未完成主題？這些主題的聊天與未送出草稿也會刪除，無法復原。'))return;
        if(await run({type:'replace',content})){show(false);type('');save({});tell('已發布新清單')}
      }}>確認覆蓋並發布</button></section>}
    {manual&&<section className="panel"><p>請長按全選並複製</p><textarea readOnly rows={6} value={manual} onFocus={e=>e.target.select()}/><button onClick={()=>copyText('')}>關閉</button></section>}
    {!active.length&&<p className="panel">目前沒有待處理的回報。</p>}
    <DndContext sensors={sensors} collisionDetection={closestCenter} autoScroll onDragStart={()=>setStart(ctl.rev)} onDragEnd={async({active:drag,over})=>{
      if(!over || over.id===drag.id || busy)return;
      if(dragStart!==ctl.rev){tell('清單已變動，請重新拖曳');return}
      const a=active.findIndex(i=>i.id===drag.id),b=active.findIndex(i=>i.id===over.id);
      if(a<0||b<0)return;
      const next=arrayMove(active,a,b);
      order(next);
      try{if(!await run({type:'sort',ids:next.map(i=>i.id)}))tell('排序未儲存，請重新整理')}
      finally{order(null)}
    }}>
      <SortableContext items={active.map(i=>i.id)} strategy={verticalListSortingStrategy}>
        {active.map(item=><Card key={item.id} item={item} user={user} busy={busy} run={run}
          draft={drafts[item.id]||''} write={s=>save({...drafts,[item.id]:s})}/>)}
      </SortableContext>
    </DndContext>
    <details className="panel mb-12"><summary>✅ 已完成（{done.length}）</summary>
      {done.map(item=><div key={item.id} className="row">
        <div className="line"><b className="line-through">{item.title}</b>
        <button disabled={busy} className="compact shrink-0" onClick={async()=>{
          if(await run({type:'undo',id:item.id}))tell('已復原至待處理區')
        }}>↩ 復原</button></div>
        <small>{item.done!.by} · {local(item.done!.at)} 完成</small>
        <details><summary>聊天紀錄（{item.replies.length}）</summary><Chat item={item} user={user}/></details>
      </div>)}
    </details>
    <div className="h-14"/>
    <div className="dock">
      {(msg||ctl.error)&&<small role="status" className="text-center">{msg||ctl.error}</small>}
      <div className="line"><button disabled={!active.length||busy} onClick={exportList}>📋 匯出</button>
      <button disabled={!count||busy} className="primary" onClick={async()=>{
        if(await run({type:'reply',drafts:batch})){save({});tell('已送出 '+count+' 則回覆')}
      }}>{busy?'儲存中…':'一鍵回報（'+count+'）'}</button></div>
    </div>
  </>
}
export default function InteractionsPage(){
  const ctl=useBook<Reports>('reports');
  return <Shell title="💬 回報" ctl={ctl} actions={<Link className="btn" href="/notes">📝 記事</Link>}>
    {ctl.data&&<Board ctl={ctl} key={ctl.user}/>}
  </Shell>;
}
