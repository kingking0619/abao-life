import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";


type UserName =
  | "國王老師"
  | "阿寶";


export async function POST(
  request: Request
) {

  try {

    const body =
      await request.json();


    const {
      item_id,
      user_name,
      content,
    } = body as {
      item_id?: number;
      user_name?: UserName;
      content?: string;
    };


    // =========================
    // 驗證資料
    // =========================

    if (
      !item_id ||
      !Number.isFinite(
        Number(item_id)
      )
    ) {

      return NextResponse.json(
        {
          error:
            "互動項目 ID 錯誤",
        },
        {
          status: 400,
        }
      );

    }


    if (
      user_name !== "國王老師" &&
      user_name !== "阿寶"
    ) {

      return NextResponse.json(
        {
          error:
            "回覆者身分錯誤",
        },
        {
          status: 400,
        }
      );

    }


    const text =
      String(
        content ?? ""
      ).trim();


    if (!text) {

      return NextResponse.json(
        {
          error:
            "請輸入回覆內容",
        },
        {
          status: 400,
        }
      );

    }



    // =========================
    // 確認 item 存在
    // =========================

    const {
      data: item,
      error: itemError,
    } = await supabase
      .from(
        "interaction_items"
      )
      .select(
        "id, update_id, content"
      )
      .eq(
        "id",
        item_id
      )
      .single();


    if (
      itemError ||
      !item
    ) {

      return NextResponse.json(
        {
          error:
            "找不到這個互動項目",
        },
        {
          status: 404,
        }
      );

    }



    // =========================
    // 建立回覆
    // =========================

    const {
      data: reply,
      error: replyError,
    } = await supabase
      .from(
        "interaction_replies"
      )
      .insert([
        {
          item_id:
            Number(item_id),

          user_name,

          content:
            text,
        },
      ])
      .select()
      .single();


    if (
      replyError ||
      !reply
    ) {

      return NextResponse.json(
        {
          error:
            replyError?.message ??
            "回覆失敗",
        },
        {
          status: 500,
        }
      );

    }



    return NextResponse.json(
      {
        success: true,
        reply,
      },
      {
        status: 201,
      }
    );


  } catch (error) {

    console.error(
      "互動回覆失敗:",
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