"use client";

import { Camera, ArrowUpRight } from "lucide-react";
import { useAppLanguage } from "@/components/HaLocale";
import { OFFICIAL_SOCIAL_PROFILES } from "@/lib/seo";

const labels = {
  tr: "Bizi takip edin",
  en: "Follow us",
  ar: "تابعونا",
  ru: "Следите за нами",
} as const;

const linkStyle =
  "group inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-emerald-800/15 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 shadow-sm transition-colors hover:border-emerald-700/40 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-white/15 dark:bg-white/5 dark:text-white/90 dark:hover:border-emerald-400/50 dark:hover:bg-emerald-500/10";

export default function SocialChannels() {
  const language = useAppLanguage();
  const label = labels[language];

  return (
    <nav aria-label={label} className="flex flex-col gap-2">
      <div className="text-xs font-semibold text-black/70 dark:text-white/75">{label}</div>
      <div className="flex flex-wrap gap-2">
        <a
          href={OFFICIAL_SOCIAL_PROFILES.instagram}
          target="_blank"
          rel="noopener noreferrer"
          className={linkStyle}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-600 via-pink-600 to-orange-500 text-white">
            <Camera aria-hidden="true" className="h-4 w-4" />
          </span>
          Instagram
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
        </a>
        <a
          href={OFFICIAL_SOCIAL_PROFILES.facebook}
          target="_blank"
          rel="noopener noreferrer"
          className={linkStyle}
        >
          <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1877f2] text-lg font-bold leading-none text-white">f</span>
          Facebook
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
        </a>
      </div>
    </nav>
  );
}
