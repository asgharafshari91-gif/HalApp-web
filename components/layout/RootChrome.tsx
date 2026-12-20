"use client";;
import {HaWord} from "@/components/HaLocale";


import { usePathname } from "next/navigation";
import Link from "next/link";
import { PLAY_STORE } from "@/lib/play-store";
import Navbar from "@/components/layout/Navbar";
import SocialChannels from "@/components/layout/SocialChannels";
import CookieConsent from "@/components/CookieConsent";
import MobileWebNotice from "@/components/MobileWebNotice";

export default function RootChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isCleanPage = pathname?.startsWith("/qr-login");

  if (isCleanPage) {
    return <>{children}</>;
  }

  return (
    <>
      {pathname === "/" && <MobileWebNotice />}
      <Navbar />

      <main className="ha-frame relative mx-auto w-full min-w-0 max-w-6xl overflow-x-clip px-4 pb-12 pt-4 sm:pt-6">
        {children}
      </main>

      <footer className="w-full max-w-full overflow-x-clip border-t border-black/10 bg-white/50 dark:border-white/10 dark:bg-black/30">
        <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-7 text-sm text-black/60 dark:text-white/60">
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="font-semibold text-black/80 dark:text-white/80">
              HalApp
            </div>
            <div className="shrink-0">
              © {new Date().getFullYear()} <HaWord label={"HalApp • Tüm hakları saklıdır."}/>
            </div>
          </div>

          <nav aria-label="HalApp keşif bağlantıları" className="mt-4 flex flex-wrap gap-x-5 gap-y-3 border-t border-emerald-700/10 pt-4 text-xs font-semibold dark:border-white/10">
            <Link prefetch={false} href="/pazar"><HaWord label="Pazar"/></Link>
            <Link prefetch={false} href="/map"><HaWord label="Harita"/></Link>
            <Link prefetch={false} href="/hal-fiyatlari"><HaWord label="Hal Fiyatları"/></Link>
            <Link prefetch={false} href="/signals"><HaWord label="Piyasa Zekası"/></Link>
            <Link prefetch={false} href="/features"><HaWord label="Özellikler"/></Link>
            <Link prefetch={false} href="/academy"><HaWord label="Akademi"/></Link>
            <Link prefetch={false} href="/tv" className="font-extrabold text-emerald-800 dark:text-emerald-300">HalApp TV</Link>
            <Link prefetch={false} href="/blog">Blog</Link>
          </nav>
          <div className="mt-5 border-t border-emerald-700/10 pt-4 dark:border-white/10">
            <SocialChannels />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs">
            <a href={PLAY_STORE} className="font-bold text-emerald-800 dark:text-emerald-300"><HaWord label={"Android uygulamasını indir"}/></a>
            <Link prefetch={false} href="/hakkimizda" className="font-bold"><HaWord label="Hakkımızda"/></Link>
            <Link prefetch={false} href="/support" className="font-bold"><HaWord label={"Destek"}/></Link>
            <button onClick={() => window.dispatchEvent(new Event("halapp-open-cookie-consent"))} className="font-bold"><HaWord label={"Çerez tercihleri"}/></button>
            <Link prefetch={false} href="/privacy" className="font-extrabold text-black/70 hover:text-black dark:text-white/70 dark:hover:text-white">
              KVKK & Çerez Politikası
            </Link>
            <Link prefetch={false} href="/terms" className="font-extrabold text-black/70 hover:text-black dark:text-white/70 dark:hover:text-white">
              <HaWord label={"Kullanım Koşulları"}/>
            </Link>
          </div>
        </div>
      </footer>

      <CookieConsent />
    </>
  );
}
