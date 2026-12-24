import type { Page, Rows } from "./local-data";
export async function loadLists(page:Page,signal:AbortSignal): Promise<Rows> {
  const url=page==='shop'?'/api/shop-items':page==='interactions'?'/api/interactions':'/api/lists?page='+encodeURIComponent(page);
  const response=await fetch(url,{cache:'no-store',signal});
  if(!response.ok) throw new Error('讀取失敗: '+response.status);
  const json=await response.json();
  return page==='shop'?{items:json}:page==='interactions'?{updates:json.updates}:json;
}
