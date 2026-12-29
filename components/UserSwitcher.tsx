"use client";
import {Portrait} from "@/components/Portrait";

import { useUser } from "@/components/UserContext";


export default function UserSwitcher() {

  const {
    currentUser,
    switchUser,
    loading,
  } = useUser();


  if (loading) {

    return (
      <div className="rounded-2xl bg-white px-3 py-2 text-sm text-gray-400 shadow">
        載入中...
      </div>
    );

  }


  if (!currentUser) {

    return null;

  }


  const nextUser =
    currentUser === "國王老師"
      ? "阿寶"
      : "國王老師";


  return (

    <button

      type="button"

      onClick={() =>
        switchUser(nextUser)
      }

      className="flex min-w-[68px] shrink-0 flex-col items-center gap-0.5 whitespace-nowrap rounded-2xl bg-white px-2 py-1.5 shadow active:scale-95"
    >
      <span className="flex text-xl" aria-hidden="true"><Portrait name={currentUser}/></span>
      <span className="text-[13px] font-bold leading-4">{currentUser}</span>
      <span className="text-[11px] leading-4 text-gray-500">點擊切換</span>
    </button>
  );
}
