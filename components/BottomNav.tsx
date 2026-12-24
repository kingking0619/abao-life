import Link from "next/link";

export default function BottomNav() {
  return (
    <nav className="fixed bottom-5 left-1/2 flex w-[90%] max-w-md -translate-x-1/2 justify-around rounded-3xl bg-white p-4 shadow-lg">

      <Link prefetch={true} href="/">
        <div className="flex flex-col items-center">
          <span>🏠</span>
          <small>首頁</small>
        </div>
      </Link>


      <Link prefetch={true} href="/tasks">
        <div className="flex flex-col items-center">
          <span>📋</span>
          <small>任務</small>
        </div>
      </Link>


      <Link prefetch={true} href="/interactions">
        <div className="flex flex-col items-center">
          <span>💬</span>
          <small>回報</small>
        </div>
      </Link>


      <Link prefetch={true} href="/notes">
        <div className="flex flex-col items-center">
          <span>📝</span>
          <small>記事</small>
        </div>
      </Link>


      <Link prefetch={true} href="/shop">
        <div className="flex flex-col items-center">
          <span>🛍️</span>
          <small>商城</small>
        </div>
      </Link>

    </nav>
  );
}