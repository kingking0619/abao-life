import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";


type UserName =
  | "國王老師"
  | "阿寶";


// =========================
// GET
// 取得最近 30 份互動清單
// 畫面按照 舊 → 新 顯示
// =========================

export async function GET() {

  try {

    const {
      data,
      error,
    } = await supabase
      .from("interaction_updates")
      .select(`
        id,
        created_by,
        created_at,

        interaction_items (
          id,
          content,
          sort_order,
          created_at,

          interaction_replies (
            id,
            user_name,
            content,
            created_at
          )
        )
      `)

      // 先抓最新的 30 次
      .order(
        "created_at",
        {
          ascending: false,
        }
      )

      .limit(30);


    if (error) {

      return NextResponse.json(
        {
          error: error.message,
        },
        {
          status: 500,
        }
      );

    }


    // =========================
    // 整理資料
    //
    // Supabase 抓回來：
    // 新 → 舊
    //
    // reverse 後：
    // 舊 → 新
    //
    // 讓最新清單出現在最下面
    // =========================

    const updates =
      [...(data ?? [])]
        .reverse()
        .map(
          (update) => {

            // 每份清單
            // 按原本貼上的順序排列

            const items =
              [
                ...(update.interaction_items ?? []),
              ]
                .sort(
                  (a, b) =>
                    Number(a.sort_order) -
                    Number(b.sort_order)
                )
                .map(
                  (item) => ({

                    ...item,

                    // 回覆按照時間
                    // 舊 → 新
                    interaction_replies:
                      [
                        ...(item.interaction_replies ?? []),
                      ].sort(
                        (a, b) =>
                          new Date(
                            a.created_at
                          ).getTime() -
                          new Date(
                            b.created_at
                          ).getTime()
                      ),

                  })
                );


            return {

              ...update,

              interaction_items:
                items,

            };

          }
        );


    return NextResponse.json({

      updates,

    });


  } catch (error) {

    console.error(
      "取得互動清單失敗:",
      error
    );


    return NextResponse.json(
      {
        error:
          String(error),
      },
      {
        status: 500,
      }
    );

  }

}



// =========================
// POST
// 建立一份新的互動清單
// =========================

export async function POST(
  request: Request
) {

  try {

    const body =
      await request.json();


    const {
      created_by,
      content,
    } = body as {
      created_by?: UserName;
      content?: string;
    };


    // =========================
    // 驗證建立者
    // =========================

    if (
      created_by !== "國王老師" &&
      created_by !== "阿寶"
    ) {

      return NextResponse.json(
        {
          error:
            "建立者身分錯誤",
        },
        {
          status: 400,
        }
      );

    }



    // =========================
    // 將整份文字依換行拆開
    // 空白行自動忽略
    // =========================

    const items =
      String(content ?? "")
        .split(/\r?\n/)
        .map(
          (line) =>
            line.trim()
        )
        .filter(
          (line) =>
            line.length > 0
        );


    if (
      items.length === 0
    ) {

      return NextResponse.json(
        {
          error:
            "請輸入清單內容",
        },
        {
          status: 400,
        }
      );

    }



    // =========================
    // 建立一次清單更新
    // =========================

    const {
      data: update,
      error: updateError,
    } = await supabase
      .from(
        "interaction_updates"
      )
      .insert([
        {
          created_by,
        },
      ])
      .select()
      .single();


    if (
      updateError ||
      !update
    ) {

      return NextResponse.json(
        {
          error:
            updateError?.message ??
            "建立清單失敗",
        },
        {
          status: 500,
        }
      );

    }



    // =========================
    // 建立每一個清單項目
    // =========================

    const rows =
      items.map(
        (
          item,
          index
        ) => ({

          update_id:
            update.id,

          content:
            item,

          sort_order:
            index,

        })
      );


    const {
      data: createdItems,
      error: itemsError,
    } = await supabase
      .from(
        "interaction_items"
      )
      .insert(rows)
      .select();


    if (itemsError) {

      // 如果項目建立失敗
      // 刪除剛建立的整份 update
      //
      // 因為資料庫有 cascade
      // 所以相關資料會一起清掉

      await supabase
        .from(
          "interaction_updates"
        )
        .delete()
        .eq(
          "id",
          update.id
        );


      return NextResponse.json(
        {
          error:
            itemsError.message,
        },
        {
          status: 500,
        }
      );

    }



    // =========================
    // 只保留最近 30 次清單更新
    // =========================

    const {
      data: allUpdates,
      error: cleanupQueryError,
    } = await supabase
      .from(
        "interaction_updates"
      )
      .select(
        "id, created_at"
      )
      .order(
        "created_at",
        {
          ascending: false,
        }
      );


    if (cleanupQueryError) {

      // 清理失敗不影響
      // 剛剛建立的新清單

      console.error(
        "互動清單清理查詢失敗:",
        cleanupQueryError
      );

    } else {

      // 前 30 筆是最新資料
      // 第 31 筆開始全部屬於舊資料

      const oldUpdates =
        (allUpdates ?? [])
          .slice(30);


      if (
        oldUpdates.length > 0
      ) {

        const oldIds =
          oldUpdates.map(
            (item) =>
              item.id
          );


        const {
          error: deleteError,
        } = await supabase
          .from(
            "interaction_updates"
          )
          .delete()
          .in(
            "id",
            oldIds
          );


        if (deleteError) {

          console.error(
            "刪除舊互動清單失敗:",
            deleteError
          );

        }

      }

    }



    // =========================
    // 完成
    // =========================

    return NextResponse.json(
      {
        success: true,

        update,

        items:
          createdItems ?? [],
      },
      {
        status: 201,
      }
    );


  } catch (error) {

    console.error(
      "建立互動清單失敗:",
      error
    );


    return NextResponse.json(
      {
        error:
          String(error),
      },
      {
        status: 500,
      }
    );

  }

}