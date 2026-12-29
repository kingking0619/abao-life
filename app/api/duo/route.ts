import {NextRequest,NextResponse} from 'next/server';
import {applyAction,users} from '@/lib/duo';
import {supabase} from '@/lib/supabase';

function send(body:unknown,status=200){
  return NextResponse.json(body,{status,headers:{'Cache-Control':'private,no-store'}});
}
export async function POST(req:NextRequest){
  if(!req.headers.get('content-type')?.startsWith('application/json') ||
    (req.headers.get('sec-fetch-site') && req.headers.get('sec-fetch-site')!=='same-origin'))return send({},403);
  const body=await req.json().catch(()=>null);
  const book=body?.book;
  if(!['ledger','reports'].includes(book))return send({},400);
  const code=String(body.code||req.cookies.get('duo_key')?.value||'').trim().toLowerCase();
  if(!/^[a-f0-9]{24}$/.test(code))return send({},401);
  const args={book,access_code:code};
  const {data:current,error}=await supabase.rpc('abao_duo_v1',args);
  if(error||!current)return send({},503);
  if(current.error)return send({},401);
  if(!body.action) {
    if(!body.code && body.known===current.rev) return new NextResponse(null,{status:204,headers:{'Cache-Control':'private,no-store'}});
    const res=send(current);
    if(body.code)res.cookies.set('duo_key',code,{httpOnly:true,secure:true,sameSite:'lax',path:'/api/duo',maxAge:31536000});
    return res;
  }
  if(current.rev!==body.rev)return send({},409);
  if(!users.includes(body.by))return send({},400);
  let proposed;
  try{proposed=applyAction(book,current.data,body.by,body.action)}
  catch{return send({},422)}
  const {data,error:writeError}=await supabase.rpc('abao_duo_v1',{...args,expected:current.rev,proposed});
  if(writeError||!data)return send({},503);
  if(data.error)return send({},409);
  return send(data);
}
