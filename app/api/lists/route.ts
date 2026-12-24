import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"private, no-store"};
type Result = {data:unknown; error:unknown};
const visible:Record<string,string> = {
  tasks:"id title status chain_id chain_step completed_at completed_sort_order due_at assign_to is_daily is_locked penalty reward task_comments sort_order created_at",
  chains:"id title assign_to completed_at completed_sort_order created_at",
  notes:"id title content created_by created_at is_pinned sort_order",
  transactions:"id user_name description transaction_type amount created_at"
};
async function read(name:string, query:PromiseLike<Result>) {
  try {
    const {data,error}=await query;
    if (!error && Array.isArray(data)) {
      const fields=visible[name]?.split(" ");
      if(!fields) return data;
      return data.map(row=>Object.fromEntries(fields.map(key=>[key,row[key]])));
    }
    console.warn("list read failed",name,(error as {code?:string})?.code ?? "missing data");
  } catch {
    console.warn("list unavailable",name);
  }
  return null;
}

export async function GET(request:Request) {
  const page=new URL(request.url).searchParams.get("page");
  const reply=(data:object,status=200)=>Response.json(data,{headers,status});
  const failed=()=>reply({error:"unavailable"},503);
  const descending={ascending:false};
  if(page==="home"){
    const [tasks,wallets]=await Promise.all([
      read("summary",supabase.from("tasks")
        .select("id,title,status,assign_to,reward,task_comments(content)")
        .in("status",["等待核可","已退回"]).order("created_at",descending)),
      read("balances",supabase.from("wallets").select("user_name,balance"))
    ]);
    if(!tasks && !wallets) return failed();
    return reply({...(tasks && {tasks}),...(wallets && {wallets})});
  }
  if(page==="tasks"){
    const [tasks,chains]=await Promise.all([
      read("tasks",supabase.from("tasks")
        .select("*,task_comments(content,user_name,created_at)").order("sort_order")),
      read("chains",supabase.from("task_chains").select("*").order("created_at",descending))
    ]);
    return tasks && chains ? reply({tasks,chains}) : failed();
  }
  if(page==="notes"){
    const notes=await read("notes",supabase.from("notes").select("*")
      .order("sort_order").order("created_at",descending));
    return notes ? reply({notes}) : failed();
  }
  if(page==="wallet"){
    const [wallets,transactions]=await Promise.all([
      read("wallets",supabase.from("wallets").select("id,user_name,balance").order("id")),
      read("transactions",supabase.from("wallet_transactions")
        .select("*").order("created_at",descending))
    ]);
    return wallets && transactions ? reply({wallets,transactions}) : failed();
  }
  return reply({error:"unknown list"},400);
}
