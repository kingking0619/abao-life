"use client";
import {useEffect,useState} from "react";
export default function Capacity(){
  const [mb,set]=useState<number>();
  useEffect(()=>{
    async function check(){
      try{
        const old=JSON.parse(localStorage.getItem("abao.capacity")||"null");
        if(old?.bytes>0 && Date.now()-old.time<86400000){set(old.bytes/1e6);return}
      }catch{}
      try{
        const res=await fetch("/api/capacity");
        const record=await res.json();
        if(record.bytes>0){
          set(record.bytes/1e6);
          localStorage.setItem("abao.capacity",JSON.stringify(record));
        }
      }catch{}
    }
    void check(); const timer=setInterval(check,86400000);return ()=>clearInterval(timer);
  },[]);
  const left=mb===undefined?undefined:Math.max(0,100-mb/5);
  return <section className="mt-5 rounded-2xl bg-white p-4 text-xs text-stone-600 shadow-sm">
    <div className="flex justify-between"><span>☁️ Supabase 資料庫</span>
    <strong style={{color:left===undefined?'inherit':left<=10?'#bd3636':left<=30?'#936100':'#267054'}}>
    {left===undefined?'暫無用量資料':'剩餘 '+left.toFixed(2)+'%'}</strong></div>
    {mb!==undefined && <p className="mt-2">已使用 {mb.toFixed(2)} / 500 MB · 每日更新</p>}
  </section>
}
