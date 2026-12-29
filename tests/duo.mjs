import assert from 'node:assert/strict'
import {applyAction,calculate,split,taipei,users} from '../lib/duo.ts'
const [king,abao]=users, from='2026-12-01',to='2026-12-29';
assert.equal(taipei(new Date('2026-12-28T16:02Z')),'2026-12-29T00:02');
assert.equal(split(101,king),50);assert.equal(split(101,abao),51);
const book={expenses:[],settlements:[]};
const run=a=>applyAction('ledger',book,king,a,'2026-12-29T01:00Z');
const calc=(open=true)=>calculate(book,from,to,open);
const item={type:'expense',at:to+'T09:00',title:'早餐',amount:101,payer:king,mode:'half'};
run(item);run({...item,payer:abao});run({...item,amount:500,mode:'self'});
assert.deepEqual(calc().paid,[601,101]);assert.deepEqual(calc().burden,[602,100]);assert.equal(calc().net,-1);
const settle=()=>run({type:'settle',from,to,net:calc().net,open:true});
settle();assert.throws(settle);assert.equal(calc(false).net,0);
const id=book.expenses[0].id;
run({...item,id,amount:301});assert.equal(calc().net,100);
run({...item,payer:abao,amount:100,mode:'custom',share:60});assert.equal(calc().net,40);
assert.equal(calc().changes.length,1);settle();assert.equal(calc().net,0);
run({type:'remove',id});assert.equal(calc().net,-150);settle();assert.equal(calc().net,0);
assert.equal(book.settlements[0].net,-1);
assert.throws(()=>run({...item,mode:'custom',share:150}));
const board={items:[]};const post=a=>applyAction('reports',board,abao,a);
post({type:'replace',content:'a\nb\nc'});const [a,b,c]=board.items;
post({type:'reply',drafts:{[a.id]:'reply 1',[b.id]:'reply 2'}});
post({type:'sort',ids:[c.id,a.id,b.id]});assert.equal(board.items[0],c);
post({type:'edit',id:a.id,title:'new'});assert.equal(a.replies.length,1);
post({type:'finish',id:a.id,reply:'ok'});post({type:'replace',content:'later'});
assert.equal(board.items.length,2);assert(a.done.at);assert.equal(a.replies.length,2);
post({type:'undo',id:a.id});assert(!a.done);assert.equal(a.title,'new');assert.equal(board.items[1].replies.length,2);
console.log('PASS Taipei time, odd splits, expenses, corrections, archive, batch, sorting, restore')
