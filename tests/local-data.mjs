import assert from 'node:assert/strict';
import {synchronize as sync,snapshot,subscribe,forget} from '../lib/local-data.ts';
const store = new Map(), tick=()=>new Promise(r=>setImmediate(r));
const req=result=>{const request={result};queueMicrotask(()=>request.onsuccess());return request};
const db={transaction(){
 const tx={objectStore:()=>({
  get:key=>req(store.get(key)),
  put:(value,key)=>{store.set(key,structuredClone(value));queueMicrotask(()=>tx.oncomplete())},
  clear:()=>store.clear()
 })};return tx
}};
globalThis.indexedDB={open:()=>req(db)};
let user='阿寶';
globalThis.localStorage={getItem:()=>user};
Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (Linux; Android 16; ASUS Build/AB1; wv) AppleWebKit'});
const key='阿寶/tasks';
store.set(key,{data:{tasks:[1]},time:Date.now()-5000});
let n=0, notifications=0;
const unsub=subscribe(key,()=>notifications++);
const delayed=Promise.withResolvers();
const load=()=>{n++;return delayed.promise};
const old=sync(user,'tasks',load);
await tick();
assert.deepEqual(snapshot(key).data.tasks,[1]);assert(snapshot(key).syncing);
assert.equal(sync(user,'tasks',load),old);assert.equal(n,1);
await sync(user,'tasks',async()=>({tasks:[2]}),true);
delayed.resolve({tasks:[3]});await old;await tick();
assert.deepEqual(snapshot(key).data.tasks,[2]);assert.deepEqual(store.get(key).data.tasks,[2]);
assert(notifications>=3);unsub();
await sync(user,'tasks',async()=>{throw Error('offline')});
assert(snapshot(key).failed);assert.deepEqual(snapshot(key).data.tasks,[2]);
await sync(user,'home',async()=>({tasks:[5],wallets:[{balance:300}]}));
await sync(user,'wallet',async()=>({transactions:[1]}));
await sync(user,'shop',async()=>({items:[1]}));await tick();
assert.deepEqual(store.get('阿寶/home').data,{tasks:[5]});assert(!store.has('阿寶/wallet')&&!store.has('阿寶/shop'));
const pending=Promise.withResolvers();
const request=sync(user,'notes',()=>pending.promise);
forget();user='國王老師';pending.resolve({notes:[1]});await request;await tick();
assert.equal(store.size,0);assert(!snapshot('阿寶/notes').data);assert(!snapshot('國王老師/tasks').data);
store.set('國王老師/tasks',{time:Date.now()-9e7,data:{tasks:[6]}});
await sync(user,'tasks',async()=>{throw Error()});await tick();assert(!snapshot('國王老師/tasks').data);
await sync(user,'tasks',async()=>({tasks:[7]}));await tick();assert.deepEqual(store.get('國王老師/tasks').data.tasks,[7]);
console.log('PASS - local before network, deduplication, stale responses, offline, balances, role switch, expiration and recovery');
