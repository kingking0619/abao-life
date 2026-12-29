import {supabase} from "@/lib/supabase";
export const dynamic="force-dynamic";
export async function GET(){
  const {data,error}=await supabase.rpc("abao_capacity_v1");
  if(error||!Number(data)) return Response.json({error:true},{status:503});
  return Response.json({bytes:Number(data),time:Date.now()},{headers:{"Cache-Control":"public, max-age=3600, s-maxage=86400"}});
}
