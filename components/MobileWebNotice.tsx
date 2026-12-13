"use client";;
import {HaWord} from "@/components/HaLocale";


import { useEffect, useState } from "react";
import { X, Download } from "lucide-react";
import { PLAY_STORE } from "@/lib/play-store";

const DISMISSED = "halapp_play_notice_v1";

export default function MobileWebNotice() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      setHidden(sessionStorage.getItem(DISMISSED) === "1");
    } catch {
      /* Keep the banner dismissible when storage is disabled. */
    }
  }, []);
  if (hidden) return null;
  return (
    <aside
      aria-label="HalApp Android uygulaması"
      className="bg-[#103f32] text-white lg:hidden"
    >
      <div className="mx-auto flex max-w-xl items-center gap-2 px-3 py-2">
        <img
          src="/android-chrome-192x192.png"
          width="36"
          height="36"
          alt=""
          className="shrink-0 rounded-xl"
        />
        <a
          className="flex min-h-11 flex-1 items-center justify-between gap-2 text-xs font-bold"
          href={PLAY_STORE}
        >
          <span><HaWord label={"Android uygulamasını indir"}/></span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#dbf89d] px-3 py-2.5 text-[#123729]">
            <Download size={15} aria-hidden /> <HaWord label={"Google Play"}/>
          </span>
        </a>
        <button
          type="button"
          aria-label="İndirme önerisini kapat"
          className="grid h-11 w-10 shrink-0 place-items-center"
          onClick={() => {
            setHidden(true);
            try {
              sessionStorage.setItem(DISMISSED, "1");
            } catch {
              /* In-memory dismissal still works. */
            }
          }}
        >
          <X size={18} />
        </button>
      </div>
    </aside>
  );
}
