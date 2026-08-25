"use client";

import {
  useEffect,
  useState,
} from "react";

import Link from "next/link";
import BottomNav from "@/components/BottomNav";


type Reply = {
  id: number;
  user_name: string;
  content: string;
  created_at: string;
};


type Item = {
  id: number;
  content: string;
  sort_order: number;
  created_at: string;
  interaction_replies: Reply[];
};


type Update = {
  id: number;
  created_by: string;
  created_at: string;
  interaction_items: Item[];
};



function getIcon(name: string) {

  return name === "國王老師"
    ? "👑"
    : "🧸";

}



function formatTime(date: string) {

  return new Intl.DateTimeFormat(
    "zh-TW",
    {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }
  ).format(
    new Date(date)
  );

}



export default function InteractionHistoryPage() {

  const [
    updates,
    setUpdates,
  ] =
    useState<Update[]>([]);


  const [
    loading,
    setLoading,
  ] =
    useState(true);



  useEffect(() => {

    async function loadHistory() {

      try {

        const response =
          await fetch(
            "/api/interactions",
            {
              cache: "no-store",
            }
          );


        const data =
          await response.json();


        if (!response.ok) {

          console.error(data);

          return;

        }


        const allUpdates: Update[] =
          data.updates ?? [];


        // API 是 舊 → 新
        // 最後一份是目前主頁正在使用的最新清單
        // 履歷不重複顯示它
        const history =
          allUpdates.slice(0, -1);


        // 履歷改成 新 → 舊
        // 最近一次歷史紀錄放最上面
        setUpdates(
          [...history].reverse()
        );


      } catch (error) {

        console.error(
          "載入回報履歷失敗:",
          error
        );

      } finally {

        setLoading(false);

      }

    }


    loadHistory();

  }, []);



  return (

    <main className="min-h-screen bg-[#fffaf2] p-5 pb-32 text-gray-800">

      <div className="mx-auto max-w-md">


        {/* 標題 */}

        <div className="flex items-center justify-between gap-3">

          <div>

            <h1 className="text-3xl font-bold">
              🕘 回報履歷
            </h1>

            <p className="mt-1 text-sm text-gray-400">
              過去的清單與回覆
            </p>

          </div>


          <Link
            href="/interactions"
            className="
              shrink-0
              rounded-2xl
              bg-white
              px-4
              py-3
              text-sm
              font-bold
              shadow
              active:scale-95
            "
          >
            ← 回報
          </Link>

        </div>



        {/* 內容 */}

        {loading ? (

          <section className="mt-6 rounded-3xl bg-white p-5 text-gray-400 shadow">

            載入履歷中...

          </section>

        ) : updates.length === 0 ? (

          <section className="mt-6 rounded-3xl bg-white p-6 text-center shadow">

            <div className="text-4xl">
              🕘
            </div>

            <p className="mt-3 font-bold">
              還沒有舊的回報紀錄
            </p>

            <p className="mt-2 text-sm text-gray-400">
              發布下一份清單後，上一份就會出現在這裡
            </p>

          </section>

        ) : (

          <div className="mt-8 space-y-12">

            {updates.map(
              update => (

                <section
                  key={update.id}
                >

                  {/* 更新時間 */}

                  <div className="mb-5 flex items-center gap-3">

                    <div className="h-px flex-1 bg-gray-300" />

                    <div className="shrink-0 text-center">

                      <p className="text-xs font-bold text-gray-500">

                        {formatTime(
                          update.created_at
                        )}

                      </p>

                      <p className="mt-1 text-xs text-gray-400">

                        {getIcon(
                          update.created_by
                        )}

                        {" "}

                        {update.created_by}

                      </p>

                    </div>

                    <div className="h-px flex-1 bg-gray-300" />

                  </div>



                  {/* 清單 */}

                  <div className="space-y-5">

                    {update.interaction_items.map(
                      item => (

                        <div
                          key={item.id}
                        >

                          <div className="rounded-3xl bg-[#fff5dc] p-4">

                            <div className="flex items-start gap-2">

                              <span className="shrink-0">

                                {getIcon(
                                  update.created_by
                                )}

                              </span>

                              <p className="min-w-0 whitespace-pre-wrap break-words font-medium leading-6">

                                {item.content}

                              </p>

                            </div>

                          </div>



                          {/* 當時的回覆 */}

                          {item.interaction_replies.length > 0 && (

                            <div className="ml-6 mt-2 space-y-2">

                              {item.interaction_replies.map(
                                reply => (

                                  <div
                                    key={reply.id}
                                    className="rounded-2xl bg-[#eef2f7] p-3"
                                  >

                                    <div className="flex items-center justify-between gap-3">

                                      <p className="text-xs font-bold text-gray-500">

                                        {getIcon(
                                          reply.user_name
                                        )}

                                        {" "}

                                        {reply.user_name}

                                      </p>

                                      <p className="shrink-0 text-[11px] text-gray-400">

                                        {formatTime(
                                          reply.created_at
                                        )}

                                      </p>

                                    </div>

                                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">

                                      {reply.content}

                                    </p>

                                  </div>

                                )
                              )}

                            </div>

                          )}


                          <div className="mt-5 h-px bg-gray-200" />

                        </div>

                      )
                    )}

                  </div>

                </section>

              )
            )}

          </div>

        )}

      </div>


      <BottomNav />

    </main>

  );

}