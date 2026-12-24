"use client";
import {useCallback, useEffect, useSyncExternalStore} from 'react';
import {useUser} from './UserContext';
import {initial, snapshot, subscribe, synchronize, type Page} from '@/lib/local-data';
import {loadLists} from '@/lib/load-lists';
import BottomNav from './BottomNav';

const server = () => initial;
export function useList(page: Page) {
  const {currentUser:user} = useUser();
  const key = user+'/'+page;
  const state=useSyncExternalStore(
    useCallback((notify:()=>void)=>subscribe(key,notify),[key]),
    ()=>snapshot(key),server
  );
  const refresh=useCallback((force=true)=>{
    if (user && localStorage.getItem('currentUser')===user) {
      return synchronize(user,page,loadLists,force);
    }
  },[page,user]);
  useEffect(()=>{
    if (!user) return;
    const wake=()=>{if (!document.hidden) void refresh(false)};
    const changed=()=>{void refresh(true)};
    wake();
    const timer=setInterval(()=>{
      if (!navigator.onLine) return;
      if (document.hidden) {
        // Android may suspend our timers. Always recheck on resume as well.
        if (page!=='wallet' && page!=='shop' && /Android.+; wv\)/.test(navigator.userAgent)
            && Date.now()-snapshot(user+'/'+page).time>=300000) void refresh(false);
        return;
      }
      if (!document.querySelector('input:focus,textarea:focus,[aria-pressed=true]')) wake();
    },60000);
    window.addEventListener('online',wake);
    document.addEventListener('visibilitychange',wake);
    window.addEventListener('abao:updated',changed);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener('online',wake);
      document.removeEventListener('visibilitychange',wake);
      window.removeEventListener('abao:updated',changed);
    };
  },[user,refresh]);
  const ready=!!state.data;
  // Prime other common lists in sequence, only after the current page has data.
  useEffect(()=>{
    if (!user || page!=='home' || !ready) return;
    let stopped=false;
    const warm=async()=>{
      for(const p of ['tasks','notes','interactions'] as const) {
        if(stopped || document.hidden || !navigator.onLine || localStorage.getItem('currentUser')!==user) break;
        if(Date.now()-snapshot(user+'/'+p).time>60000) await synchronize(user,p,loadLists);
      }
    };
    const id=setTimeout(()=>void warm(),1600);
    const repeat=setInterval(()=>void warm(),300000);
    return ()=>{stopped=true; clearTimeout(id);clearInterval(repeat)};
  },[page,user,ready]);
  return {...state,refresh};
}
export function SyncLine({list}:{list:ReturnType<typeof useList>}) {
  const time=list.time?new Date(list.time).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  const text=list.failed ? (list.data?'更新失敗，顯示上次資料':'目前無法取得資料') :
    !list.time && !list.failed?'正在讀取…':list.local && list.data?'本機資料 · 更新中':list.syncing?'同步中…':list.memoryOnly?'僅暫存於記憶體':'已同步';
  return <div className="mb-3 flex items-center justify-between text-xs text-stone-600">
    <span role="status">{text} {time}{list.failed && list.error ? `（${list.error}）` : ""}</span>
    <button type="button" className="rounded-full bg-white px-3 py-2 shadow-sm" disabled={list.syncing}
      onClick={()=>void list.refresh()}>{list.failed?'重試':'重新整理'}</button>
  </div>;
}
export function Waiting({list}:{list:ReturnType<typeof useList>}) {
  return <main className="min-h-screen bg-[#fffaf2] p-5"><div className="mx-auto max-w-md">
    <SyncLine list={list}/>{!list.failed && <div className="h-32 animate-pulse rounded-3xl bg-white"/>}
  </div><BottomNav/></main>;
}
