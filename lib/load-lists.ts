import { supabase } from "@/lib/supabase";
import type { Page, Rows } from "./local-data";

function rows(result:{data:any[] | null; error:unknown}) {
  if (result.error || !Array.isArray(result.data)) throw new Error("查詢失敗");
  return result.data;
}

export async function loadLists(page:Page,signal:AbortSignal): Promise<Rows> {
  if (page==='interactions' || page==='shop') {
    const response=await fetch(page==='shop'?'/api/shop-items':'/api/interactions',{cache:'no-store',signal});
    if(!response.ok) throw new Error('讀取失敗');
    const json=await response.json();
    return page==='shop'?{items:json}:{updates:json.updates};
  }
  if (page==='notes') {
    const notes=await supabase.from('notes').select('*')
      .order('sort_order').order('created_at',{ascending:false}).abortSignal(signal);
    return {notes:rows(notes)};
  }
  if (page==='tasks') {
    const [tasks,chains]=await Promise.all([
      supabase.from('tasks').select('*, task_comments(content,user_name,created_at)')
        .order('sort_order').abortSignal(signal),
      supabase.from('task_chains').select('*').order('created_at',{ascending:false}).abortSignal(signal)
    ]);
    return {tasks:rows(tasks),chains:rows(chains)};
  }
  if (page==='home') {
    const [tasks,wallets]=await Promise.all([
      supabase.from('tasks').select('id,title,status,assign_to,reward,task_comments(content)')
        .in('status',['等待核可','已退回']).order('created_at',{ascending:false}).abortSignal(signal),
      supabase.from('wallets').select('user_name,balance').abortSignal(signal)
    ]);
    return {tasks:rows(tasks),wallets:rows(wallets)};
  }
  const [wallets,transactions]=await Promise.all([
    supabase.from('wallets').select('*').order('id').abortSignal(signal),
    supabase.from('wallet_transactions').select('*').order('created_at',{ascending:false}).abortSignal(signal)
  ]);
  return {wallets:rows(wallets),transactions:rows(transactions)};
}
