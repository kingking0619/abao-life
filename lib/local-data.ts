// Only confirmed server reads are persisted. Never queue or replay a write.
export type Page = "home" | "tasks" | "notes" | "interactions" | "shop" | "wallet";
export type Rows = Record<string, any[]>;
export type Snapshot = {
  data?: Rows;
  time: number;
  syncing: boolean;
  failed: boolean;
  reason?: string;
  local: boolean;
  memoryOnly?: boolean;
};
export const initial: Snapshot = {time:0, syncing:false, failed:false, local:true};
type Entry = { value:Snapshot; listeners:Set<()=>void>; sequence:number; job?:Promise<void> };
const entries = new Map<string,Entry>();
const day = 86400000;
// Persist only inside the Android WebView. Shared desktop browsers stay memory-only.
const persistent = (page:Page) => page !== 'wallet' && page !== 'shop' &&
  /Android.+; wv\)/.test(navigator.userAgent);
let opened: Promise<IDBDatabase> | undefined;
function database() {
  if (!opened) {
    opened = new Promise<IDBDatabase>((resolve,reject)=>{
      const request = indexedDB.open('abao-data-v1',1);
      request.onupgradeneeded = () => request.result.createObjectStore('lists');
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opened=undefined; };
        resolve(db);
      };
      request.onblocked = request.onerror = () => reject(new Error('storage unavailable'));
    });
    opened.catch(()=>{opened=undefined});
  }
  return opened;
}
async function read(key:string): Promise<{time:number; data:Rows} | undefined> {
  const db = await database();
  return new Promise((resolve,reject)=>{
    const request = db.transaction('lists').objectStore('lists').get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function save(key:string, data:Rows, time:number, valid:()=>boolean) {
  const db = await database();
  if (!valid()) return;
  await new Promise<void>((resolve,reject)=>{
    const tx = db.transaction('lists','readwrite');
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error);
    tx.objectStore('lists').put({data,time},key);
  });
}
function entry(key:string) {
  let value=entries.get(key);
  if (!value) {
    value={value:initial,sequence:0,listeners:new Set()};
    entries.set(key,value);
  }
  return value;
}
function update(e:Entry, patch:Partial<Snapshot>) {
  e.value={...e.value,...patch};
  e.listeners.forEach(fn=>fn());
}
export function snapshot(key:string) {return entry(key).value}
export function subscribe(key:string,fn:()=>void) {
  const e=entry(key);
  e.listeners.add(fn);
  return ()=>{
    e.listeners.delete(fn);
    if (!e.listeners.size && key.endsWith('/home') && e.value.data?.tasks) {
      e.value={...e.value,local:true,data:{tasks:e.value.data.tasks}};
    }
    if (!e.listeners.size && (key.endsWith('/wallet') || key.endsWith('/shop'))) {
      e.sequence++;
      e.job=undefined;
      e.value=initial;
    }
  };
}
export function forget() {
  entries.forEach(e=>{
    e.sequence++;
    e.job=undefined;
    e.value=initial;
    e.listeners.forEach(fn=>fn());
  });
  database().then(db=>db.transaction('lists','readwrite').objectStore('lists').clear()).catch(()=>{});
}
export function synchronize(user:string,page:Page,load:(p:Page, signal:AbortSignal)=>Promise<Rows>,force=false) {
  const key=user+'/'+page;
  const e=entry(key);
  if (!force && e.job) return e.job;
  const seq=++e.sequence;
  const valid=()=>e.sequence===seq && localStorage.getItem('currentUser')===user;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  update(e,{syncing:true,failed:false,reason:undefined});
  let confirmed=false;
  if (e.value.time && Date.now()-e.value.time>day) update(e,{data:undefined,time:0,local:true});
  if (!e.value.data && persistent(page)) {
    read(key).then(saved=>{
      if (!valid() || confirmed || !saved || Date.now()-saved.time>day || saved.time>Date.now()) return;
      if (Object.values(saved.data).every(Array.isArray)) {
        update(e,{time:saved.time,data:saved.data,local:true});
      }
    }).catch(()=>{if(valid())update(e,{memoryOnly:true})});
  }
  const job=(async()=>{
    try {
      const data=await load(page,controller.signal);
      if (!valid() || controller.signal.aborted) throw new Error('obsolete');
      if (!Object.values(data).every(Array.isArray)) throw new Error('invalid rows');
      confirmed=true;
      const partial=page==='home' && (!data.tasks || !data.wallets);
      if (partial && !data.tasks && e.value.data?.tasks) {
        update(e,{data:{tasks:e.value.data.tasks,wallets:data.wallets},failed:true,
          local:false,reason:"任務更新失敗，顯示上次任務"});
        return;
      }
      const time=Date.now();
      const same=e.value.data && JSON.stringify(data)===JSON.stringify(e.value.data);
      update(e,{time,data:same?e.value.data:data,failed:partial,local:false,
        reason:partial?(data.tasks?"餘額暫時無法更新":"任務暫時無法更新"):undefined});
      if (persistent(page) && (page!=="home" || data.tasks)) {
        const stored=page==='home'?{tasks:data.tasks}:data;
        save(key,stored,time,valid).catch(()=>{if(valid())update(e,{memoryOnly:true})});
      }
    } catch (error) {
      const reason=!navigator.onLine?"目前離線":controller.signal.aborted?"連線逾時":
        error instanceof Error && /^伺服器讀取失敗（[0-9]{3}）$/.test(error.message)?error.message:
        error instanceof SyntaxError?"收到的資料格式錯誤":"無法連線至網站";
      if(valid()) update(e,{failed:true,local:true,reason});
    } finally {
      clearTimeout(timer);
      if(e.sequence===seq) {
        e.job=undefined;
        update(e,{syncing:false});
      }
    }
  })();
  e.job=job;
  return job;
}

// Let the original mutation handler process the response before re-reading.
export async function saveList(url:string, init:RequestInit) {
  try {
    return await fetch(url,init);
  } finally {
    setTimeout(()=>window.dispatchEvent(new Event('abao:updated')),150);
  }
}
