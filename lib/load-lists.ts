import type { Page, Rows } from "./local-data";

export class ListError extends Error {}
const required: Record<Page,string[]> = {
  home:[], tasks:["tasks","chains"],notes:["notes"],wallet:["wallets","transactions"],
  interactions:["updates"],shop:["items"]
};

export async function loadLists(page:Page,signal:AbortSignal): Promise<Rows> {
  const path=page==="interactions"?"/api/interactions":
    page==="shop"?"/api/shop-items":"/api/lists?page="+page;
  for(let attempt=0;attempt<2;attempt++){
    try {
      const response=await fetch(path,{cache:"no-store",signal});
      if (!response.ok) throw new ListError("伺服器讀取失敗（"+response.status+"）");
      const json=await response.json();
      const data=page==="shop"?{items:json}:json;
      if(!data || !required[page].every(k=>Array.isArray(data[k])) ||
        (page==="home" && !Array.isArray(data.tasks) && !Array.isArray(data.wallets))) {
        throw new ListError("資料格式異常");
      }
      return data;
    } catch(error) {
      if(signal.aborted || !navigator.onLine || attempt===1) throw error;
      await new Promise(resolve=>setTimeout(resolve,450));
      if(signal.aborted) throw error;
    }
  }
  throw new ListError("請重新整理");
}
