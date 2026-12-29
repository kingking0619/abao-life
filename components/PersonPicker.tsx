"use client";
import {Portrait} from "./Portrait";
import type {User} from "@/lib/duo";

export const displayOrder = ["阿寶","國王老師"] as const;

export function PersonPicker({value,onPick}:{value:User;onPick:(name:User)=>void}) {
  return <div className="my-2 grid grid-cols-2 gap-2">
    {displayOrder.map(name=>{
      const selected = name === value;
      return <button key={name} type="button" aria-pressed={selected}
        onClick={()=>onPick(name)}
        className="flex min-h-12 items-center justify-center gap-1 whitespace-nowrap rounded-2xl px-1 py-2 text-sm font-bold"
        style={{background:selected?"#49372c":"#f3f4f6",color:selected?"white":"#31281e",paddingInline:4}}>
        <span aria-hidden="true" className="inline-flex shrink-0 rounded-full bg-white p-1 text-base">
          <Portrait name={name}/>
        </span>
        {name}
      </button>
    })}
  </div>
}
