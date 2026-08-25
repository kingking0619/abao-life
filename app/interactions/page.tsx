"use client";

import {
  useEffect,
  useState,
} from "react";

import BottomNav from "@/components/BottomNav";
import { useUser } from "@/components/UserContext";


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



function getIcon(
  name: string
) {

  return name === "國王老師"
    ? "👑"
    : "🧸";

}



function formatTime(
  date: string
) {

  const d =
    new Date(date);


  return new Intl.DateTimeFormat(
    "zh-TW",
    {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }
  ).format(d);

}



export default function InteractionsPage() {

  const {
    currentUser,
    loading: userLoading,
  } = useUser();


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


  // 是否展開「更新清單」
  const [
    showCreate,
    setShowCreate,
  ] =
    useState(false);


  const [
    newList,
    setNewList,
  ] =
    useState("");


  const [
    creating,
    setCreating,
  ] =
    useState(false);


  const [
    replyTexts,
    setReplyTexts,
  ] =
    useState<Record<number, string>>({});


  const [
    sendingReply,
    setSendingReply,
  ] =
    useState<number | null>(null);



  // =========================
  // 載入互動紀錄
  // =========================

  async function loadUpdates() {

    setLoading(true);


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

        console.error(
          data
        );

        return;

      }


      setUpdates(
        data.updates ?? []
      );


    } catch (error) {

      console.error(
        "載入互動清單失敗:",
        error
      );

    } finally {

      setLoading(false);

    }

  }



  useEffect(() => {

    loadUpdates();

  }, []);



  // =========================
  // 發布新清單
  // =========================

  async function createList() {

    if (!currentUser) {

      alert(
        "請先選擇身分"
      );

      return;

    }


    if (
      !newList.trim()
    ) {

      alert(
        "請貼上清單內容"
      );

      return;

    }


    if (creating) {
      return;
    }


    setCreating(true);


    try {

      const response =
        await fetch(
          "/api/interactions",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            body:
              JSON.stringify({

                created_by:
                  currentUser,

                content:
                  newList,

              }),
          }
        );


      const data =
        await response.json();


      if (!response.ok) {

        alert(
          data.error ??
          "建立清單失敗"
        );

        return;

      }


      // 清空輸入
      setNewList("");


      // 發布後自動收起
      setShowCreate(false);


      // 重新抓最新紀錄
      await loadUpdates();


    } catch (error) {

      console.error(
        error
      );

      alert(
        "建立清單失敗"
      );

    } finally {

      setCreating(false);

    }

  }



  // =========================
  // 回覆單一項目
  // =========================

  async function sendReply(
    itemId: number
  ) {

    if (!currentUser) {

      alert(
        "請先選擇身分"
      );

      return;

    }


    const text =
      replyTexts[itemId]
        ?.trim();


    if (!text) {
      return;
    }


    if (
      sendingReply !== null
    ) {
      return;
    }


    setSendingReply(
      itemId
    );


    try {

      const response =
        await fetch(
          "/api/interactions/replies",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            body:
              JSON.stringify({

                item_id:
                  itemId,

                user_name:
                  currentUser,

                content:
                  text,

              }),
          }
        );


      const data =
        await response.json();


      if (!response.ok) {

        alert(
          data.error ??
          "回覆失敗"
        );

        return;

      }


      setReplyTexts(
        current => ({
          ...current,
          [itemId]: "",
        })
      );


      await loadUpdates();


    } catch (error) {

      console.error(
        error
      );

      alert(
        "回覆失敗"
      );

    } finally {

      setSendingReply(
        null
      );

    }

  }



  return (

    <main className="min-h-screen bg-[#fffaf2] p-5 pb-32 text-gray-800">


      <div className="mx-auto max-w-md">


        {/* =====================
            標題
        ===================== */}

        <div className="flex items-center justify-between gap-3">


          <div>

            <h1 className="text-3xl font-bold">

              💬 回報

            </h1>

            <p className="mt-1 text-sm text-gray-400">

              清單與回覆紀錄

            </p>

          </div>



          <button
            type="button"
            onClick={() =>
              setShowCreate(
                current =>
                  !current
              )
            }
            className={`
              shrink-0
              rounded-2xl
              px-4
              py-3
              text-sm
              font-bold
              shadow
              active:scale-95
              ${
                showCreate
                  ? "bg-gray-200 text-gray-700"
                  : "bg-black text-white"
              }
            `}
          >

            {showCreate
              ? "收起"
              : "＋ 更新清單"}

          </button>


        </div>



        {/* =====================
            更新清單輸入區
        ===================== */}

        {showCreate && (

          <section className="mt-5 rounded-3xl bg-white p-5 shadow">


            <div className="flex items-center justify-between gap-3">


              <div>

                <h2 className="font-bold">

                  更新清單

                </h2>

                <p className="mt-1 text-xs text-gray-400">

                  每一行會自動拆成一個項目

                </p>

              </div>



              {!userLoading &&
                currentUser && (

                <div className="shrink-0 rounded-full bg-[#fff5dc] px-3 py-2 text-sm font-bold">

                  {getIcon(
                    currentUser
                  )}

                  {" "}

                  {currentUser}

                </div>

              )}


            </div>



            <textarea
              value={
                newList
              }
              onChange={(e) =>
                setNewList(
                  e.target.value
                )
              }
              rows={9}
              placeholder={`直接貼上整份清單，例如：

8/25 17.吉伊卡哇補貨
確認電影購票
確認集運地址
整理買買`}
              className="
                mt-4
                w-full
                resize-y
                rounded-2xl
                bg-gray-100
                p-4
                leading-6
                outline-none
              "
            />



            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">


              <button
                type="button"
                onClick={
                  createList
                }
                disabled={
                  creating ||
                  userLoading ||
                  !currentUser ||
                  !newList.trim()
                }
                className="
                  rounded-2xl
                  bg-black
                  p-3
                  font-bold
                  text-white
                  disabled:opacity-40
                "
              >

                {creating
                  ? "發布中..."
                  : "發布這份清單"}

              </button>



              <button
                type="button"
                onClick={() => {

                  setShowCreate(
                    false
                  );

                }}
                className="
                  rounded-2xl
                  bg-gray-100
                  px-4
                  py-3
                  font-bold
                  text-gray-500
                "
              >

                取消

              </button>


            </div>


          </section>

        )}



        {/* =====================
            紀錄
        ===================== */}

        {loading ? (

          <section className="mt-6 rounded-3xl bg-white p-5 text-gray-400 shadow">

            載入互動紀錄中...

          </section>

        ) : updates.length === 0 ? (

          <section className="mt-6 rounded-3xl bg-white p-6 text-center shadow">


            <div className="text-4xl">

              💬

            </div>


            <p className="mt-3 font-bold">

              還沒有回報紀錄

            </p>


            <p className="mt-2 text-sm text-gray-400">

              按右上角「＋ 更新清單」開始

            </p>


          </section>

        ) : (

          <div className="mt-8 space-y-12">


            {updates.map(
              (
                update,
                updateIndex
              ) => (

                <section
                  key={
                    update.id
                  }
                >


                  {/* =====================
                      每次更新的分隔
                  ===================== */}

                  <div className="mb-5">


                    <div className="flex items-center gap-3">


                      <div className="h-px flex-1 bg-gray-300" />


                      <div className="shrink-0 text-center">


                        <p className="text-xs font-bold text-gray-500">

                          {formatTime(
                            update.created_at
                          )}

                          {" "}

                          更新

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


                    {updateIndex ===
                      updates.length - 1 && (

                      <p className="mt-2 text-center text-[11px] font-bold text-gray-400">

                        最新清單

                      </p>

                    )}


                  </div>



                  {/* =====================
                      清單項目
                  ===================== */}

                  <div className="space-y-5">


                    {update.interaction_items.map(
                      item => (

                        <div
                          key={
                            item.id
                          }
                        >


                          {/* 原始清單 */}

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



                          {/* =====================
                              回覆紀錄
                          ===================== */}

                          {item.interaction_replies.length > 0 && (

                            <div className="ml-6 mt-2 space-y-2">


                              {item.interaction_replies.map(
                                reply => (

                                  <div
                                    key={
                                      reply.id
                                    }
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



                          {/* =====================
                              回覆輸入
                          ===================== */}

                          {!userLoading &&
                            currentUser && (

                            <div className="ml-6 mt-2 flex gap-2">


                              <input
                                value={
                                  replyTexts[
                                    item.id
                                  ] ?? ""
                                }
                                onChange={(e) =>
                                  setReplyTexts(
                                    current => ({
                                      ...current,

                                      [item.id]:
                                        e.target.value,
                                    })
                                  )
                                }
                                onKeyDown={(e) => {

                                  if (
                                    e.key === "Enter" &&
                                    !e.shiftKey
                                  ) {

                                    e.preventDefault();

                                    sendReply(
                                      item.id
                                    );

                                  }

                                }}
                                placeholder="回覆這一項..."
                                className="
                                  min-w-0
                                  flex-1
                                  rounded-2xl
                                  bg-white
                                  px-3
                                  py-2
                                  text-sm
                                  shadow-sm
                                  outline-none
                                "
                              />


                              <button
                                type="button"
                                onClick={() =>
                                  sendReply(
                                    item.id
                                  )
                                }
                                disabled={
                                  sendingReply ===
                                    item.id ||
                                  !replyTexts[
                                    item.id
                                  ]?.trim()
                                }
                                className="
                                  shrink-0
                                  rounded-2xl
                                  bg-black
                                  px-3
                                  py-2
                                  text-sm
                                  font-bold
                                  text-white
                                  disabled:opacity-30
                                "
                              >

                                {sendingReply ===
                                item.id
                                  ? "..."
                                  : "送出"}

                              </button>


                            </div>

                          )}



                          {/* 項目分隔 */}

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