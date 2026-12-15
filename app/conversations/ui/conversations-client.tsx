"use client";
import ChatTools from "@/components/ChatTools";;
import {HaWord,useHaLabel} from "@/components/HaLocale";


import dynamic from "next/dynamic";
import {
  Archive,
  Search,
  Pin,
  BellOff,
  MessageCircle,
  MoreHorizontal,
  Store,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
const ChatClient = dynamic(
  () => import("@/app/chat/user/[userId]/ui/chat-client"),
  { ssr: false, loading: () => <p><HaWord label={"Sohbet açılıyor…"}/></p> },
);
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { useToast } from "@/components/ui/toast";

import { groupThreads } from "@/lib/group-threads";

type VConv = {
  blocked?:boolean;
  conversation_id: string;
  viewer_id: string;
  peer_id: string | null;
  pinned: boolean | null;
  archived: boolean | null;
  muted: boolean | null;
  title: string | null;
  avatar_url: string | null;
  listing_id: string | null;
  updated_at: string | null;
  peer_full_name: string | null;
  peer_company_name: string | null;
  peer_avatar_url: string | null;
  peer_is_online: boolean | null;
  peer_last_seen_at: string | null;
  last_message_id: number | null;
  last_body: string | null;
  last_type: string | null;
  last_media_url: string | null;
  last_created_at: string | null;
  unread_count: number | null;
};

type ProfileAccess = {
  kyc_status: string | null;
  verified: boolean | null;
  is_admin: boolean | null;
};

function isUuid(v?: string | null) {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(v).trim(),
  );
}

function safeStr(v: unknown) {
  return String(v ?? "").trim();
}

function isKycApproved(profile?: ProfileAccess | null) {
  return profile?.kyc_status === "approved" || profile?.verified === true;
}

function canUseMessages(profile?: ProfileAccess | null) {
  return profile?.is_admin === true || isKycApproved(profile);
}

function initials(name?: string | null) {
  const v = safeStr(name);
  if (!v) return "HA";

  return (
    v
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "HA"
  );
}

function timeAgoShort(iso?: string | null) {
  if (!iso) return "";

  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";

  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  const hr = Math.floor(min / 60);
  const day = Math.floor(hr / 24);

  if (day > 0) return `${day}g`;
  if (hr > 0) return `${hr}s`;
  if (min > 0) return `${min}dk`;
  return "az önce";
}

function previewText(row: VConv) {
  const t = safeStr(row.last_type || "text").toLowerCase();

  if (t === "image") return "📷 Fotoğraf";
  if (t === "video") return "🎬 Video";
  if (t === "audio" || t === "voice" || row.last_body === "[voice]")
    return "🎤 Ses";
  if (t === "file") return "📎 Dosya";

  return safeStr(row.last_body) || "Henüz mesaj yok";
}

function peerName(row: VConv) {
  return (
    safeStr(row.peer_company_name) ||
    safeStr(row.peer_full_name) ||
    safeStr(row.title) ||
    "Kullanıcı"
  );
}

export default function ConversationsClient({
  initialTab = "active",
}: {
  initialTab?: "active" | "archived";
}) {
  const haLabel=useHaLabel();
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [myId, setMyId] = useState<string | null>(null);
  const [rows, setRows] = useState<(VConv & { threads: VConv[] })[]>([]);
  const [tab, setTab] = useState<"active" | "archived">(initialTab);
  const [selected, select] = useState<VConv | null>(null);
  const [menu, setMenu] = useState("");
  const [mode, filter] = useState("Tümü");
  const [q, setQ] = useState("");

  const chRef = useRef<RealtimeChannel | null>(null);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  function scheduleReload() {
    if (reloadTimerRef.current) return;

    reloadTimerRef.current = setTimeout(() => {
      reloadTimerRef.current = null;
      load();
    }, 350);
  }

  async function ensureSession(): Promise<string | null> {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id ?? null;

    if (!uid) {
      router.replace(`/auth?next=${encodeURIComponent("/conversations")}`);
      return null;
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("kyc_status, verified, is_admin")
      .eq("id", uid)
      .maybeSingle();

    if (error) {
      toast({
        variant: "error",
        title: "Profil kontrol edilemedi",
        message: error.message,
      });

      router.replace("/");
      return null;
    }

    if (!canUseMessages(profile as ProfileAccess | null)) {
      toast({
        variant: "error",
        title: "KYC gerekli",
        message: "Mesajlaşma için hesabınızı doğrulamanız gerekiyor.",
      });

      router.replace(
        `/profile?kyc=required&next=${encodeURIComponent("/conversations")}`,
      );

      return null;
    }

    setMyId(uid);
    return uid;
  }

  const generation = useRef(0);
  async function load() {
    const token = ++generation.current;
    try {
      const uid = await ensureSession();
      if (!uid || token !== generation.current) return;
      const data: VConv[] = [];
      for (let start = 0; ; start += 500) {
        const { data: batch, error } = await supabase
          .from("ha_web_threads")
          .select("*")
          .eq("viewer_id", uid)
          .order("last_created_at", { ascending: false, nullsFirst: false })
          .order("conversation_id")
          .order("peer_id")
          .range(start, start + 499);
        if (error) throw error;
        if (token !== generation.current || !mountedRef.current) return;
        data.push(...(batch ?? []));
        if (!batch || batch.length < 500) break;
      }
      const cleaned = (data ?? [])
        .map((r: any) => ({
          ...r,
          conversation_id: safeStr(r.conversation_id),
          peer_id: safeStr(r.peer_id) || null,
          pinned: !!r.pinned,
          archived: !!r.archived,
          muted: !!r.muted,
          peer_is_online: !!r.peer_is_online,
        }))
        .filter((r: any) => isUuid(r.peer_id));

      if (!mountedRef.current) return;
      setRows(groupThreads(cleaned as VConv[]));
    } catch (e: any) {
      toast({
        variant: "error",
        title: "Sohbetler yüklenemedi",
        message: e?.message ?? "Bir hata oluştu.",
      });
    } finally {
      if (mountedRef.current && token === generation.current) setLoading(false);
    }
  }

  useEffect(()=>{
    function refresh(){scheduleReload()}
    window.addEventListener("ha-inbox",refresh)
    return ()=>window.removeEventListener("ha-inbox",refresh)
  },[myId])
  async function upsertSetting(
    peerId: string,
    patch: Partial<Pick<VConv, "archived" | "pinned" | "muted">>,
  ) {
    const uid = myId;
    const pid = safeStr(peerId);

    if (!uid || !isUuid(pid)) return;

    const current = rows.find((x) => safeStr(x.peer_id) === pid);

    const next = {
      archived: patch.archived ?? current?.archived ?? false,
      pinned: patch.pinned ?? current?.pinned ?? false,
      muted: patch.muted ?? current?.muted ?? false,
    };

    setRows((prev) =>
      prev.map((r) =>
        safeStr(r.peer_id) === pid
          ? {
              ...r,
              archived: next.archived,
              pinned: next.pinned,
              muted: next.muted,
            }
          : r,
      ),
    );

    const { error } = await supabase.from("conversation_settings").upsert(
      {
        user_id: uid,
        peer_id: pid,
        archived: next.archived,
        pinned: next.pinned,
        muted: next.muted,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "user_id,peer_id",
      },
    );

    if (error) {
      toast({
        variant: "error",
        title: "Kaydedilemedi",
        message: error.message,
      });

      await load();
    }
  }

  function openChat(row: VConv) {
    const peerId = safeStr(row.peer_id);

    if (!isUuid(peerId)) {
      toast({
        variant: "error",
        title: "Sohbet açılamadı",
        message: "Karşı kullanıcı bilgisi geçersiz.",
      });
      return;
    }

    setMenu("");
    if (window.matchMedia("(min-width: 900px)").matches) {
      select(row);
      return;
    }
    router.push(
      `/chat/user/${encodeURIComponent(peerId)}?thread=${encodeURIComponent(row.conversation_id)}`,
    );
  }

  useEffect(() => {
    mountedRef.current = true;

    (async () => {
      const uid = await ensureSession();
      if (!uid || !mountedRef.current) return;

      if (chRef.current) {
        supabase.removeChannel(chRef.current);
      }

      const ch = supabase.channel("halapp-conversations-premium");

      ch.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
        },
        () => scheduleReload(),
      );

      ch.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversation_settings",
          filter: `user_id=eq.${uid}`,
        },
        () => scheduleReload(),
      );

      ch.subscribe();
      chRef.current = ch;
    })();

    return () => {
      mountedRef.current = false;

      if (chRef.current) {
        supabase.removeChannel(chRef.current);
      }

      chRef.current = null;

      if (reloadTimerRef.current) {
        clearTimeout(reloadTimerRef.current);
      }

      reloadTimerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr-TR");

    const base = rows.filter((r) =>
      tab === "archived" ? !!r.archived : !r.archived,
    );

    const visible = base.filter(
      (x) =>
        mode === "Tümü" ||
        (mode === "Okunmamış" ? Number(x.unread_count) > 0 : x.pinned),
    );
    const searched = !needle
      ? visible
      : visible.filter((r) => {
          const name = peerName(r).toLocaleLowerCase("tr-TR");
          const body = r.threads
            .map(previewText)
            .join(" ")
            .toLocaleLowerCase("tr-TR");
          return (
            name.includes(needle) ||
            safeStr(r.peer_full_name)
              .toLocaleLowerCase("tr-TR")
              .includes(needle) ||
            body.includes(needle)
          );
        });

    return searched.sort((a, b) => {
      const pinnedSort = Number(!!b.pinned) - Number(!!a.pinned);
      if (pinnedSort !== 0) return pinnedSort;

      const aTime = a.last_created_at
        ? new Date(a.last_created_at).getTime()
        : 0;
      const bTime = b.last_created_at
        ? new Date(b.last_created_at).getTime()
        : 0;

      return bTime - aTime;
    });
  }, [rows, tab, q, mode]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const move = () => {
      if (!mq.matches) select(null);
    };
    mq.addEventListener("change", move);
    const listener = supabase.auth.onAuthStateChange((_, session) => {
      if (myId && session?.user.id !== myId) {
        generation.current++;
        setRows([]);
        select(null);
        setMyId(null);
        router.replace("/auth?next=/conversations");
      }
    });
    return () => {
      mq.removeEventListener("change", move);
      listener.data.subscription.unsubscribe();
    };
  }, [myId, router]);
  const activeCount = rows.filter((r) => !r.archived).length;
  const archivedCount = rows.filter((r) => !!r.archived).length;
  const unreadTotal = rows.reduce(
    (sum, r) => sum + (r.archived ? 0 : Number(r.unread_count ?? 0)),
    0,
  );

  return (
    <section className="hx hx-inbox">
      <aside>
        <div className="hx-head">
          <div className="hx-row">
            <h1><HaWord label={"Mesajlar"}/></h1>
            <button aria-label="Sohbetleri yenile" onClick={() => load()}>
              <RefreshCw size={17} />
            </button>
          </div>
          <div className="hx-find">
            <Search size={19} />
            <input
              type="search"
              placeholder={haLabel("Kişi veya son mesaj ara")}
              aria-label="Sohbet ara"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="hx-tabs">
            {["Tümü", "Okunmamış", "Sabit"].map((x) => (
              <button
                key={x}
                onClick={() => {
                  filter(x);
                  setMenu("");
                  setTab("active");
                }}
                aria-pressed={tab === "active" && x === mode}
              >
                <HaWord label={String(x)} />
                {x === "Okunmamış" && unreadTotal ? " " + unreadTotal : ""}
              </button>
            ))}
          </div>
          <button
            className="hx-archive"
            onClick={() => {
              filter("Tümü");
              setMenu("");
              setTab(tab === "active" ? "archived" : "active");
            }}
          >
            <Archive size={16} />
            {tab === "active"
              ? "Arşiv (" + archivedCount + ")"
              : "Sohbetlere dön (" + activeCount + ")"}
          </button>
        </div>
        <div className="hx-list">
          {loading ? (
            <p role="status"><HaWord label={"Sohbetler yükleniyor…"}/></p>
          ) : filtered.length === 0 ? (
            <div className="hx-center">
              {q
                ? "Sonuç bulunamadı"
                : tab === "archived"
                  ? "Arşiv boş"
                  : mode === "Okunmamış"
                    ? "Tüm mesajlarını okudun"
                    : mode === "Sabit"
                      ? "Sabitlenmiş sohbet yok"
                      : "Henüz sohbet yok"}
              <Link className="hx-btn" href="/pazar">
                <Store size={16} /> <HaWord label={"Pazara git"}/> </Link>
            </div>
          ) : (
            filtered.map((r) => {
              const id = r.peer_id!,
                name = peerName(r),
                avatar = r.peer_avatar_url || r.avatar_url,
                unread = Number(r.unread_count || 0);
              return (
                <div
                  key={id}
                  className="hx-thread"
                  data-open={selected?.peer_id === id}
                >
                  <div className="hx-peer">
                    <button onClick={() => openChat(r)}>
                      <span className="hx-avatar">
                        {avatar ? (
                          <img loading="lazy" width={43} height={43} src={avatar} alt="" />
                        ) : (
                          initials(name)
                        )}
                        {r.peer_is_online && <i aria-label="Çevrimiçi" />}
                      </span>
                      <span className="hx-summary">
                        <b dir="auto">{name}</b>
                        <span dir="auto">{previewText(r)}</span>
                        {r.threads.length > 1 && (
                          <small>{r.threads.length} <HaWord label={"görüşme"}/></small>
                        )}
                      </span>
                      <span className="hx-time">
                        {timeAgoShort(r.last_created_at)}
                        <span>
                          {r.pinned && <Pin size={13} />}
                          {r.muted && <BellOff size={13} />}
                          {unread > 0 && <b>{unread}</b>}
                        </span>
                      </span>
                    </button>
                    <button
                      aria-label={name + " seçenekleri"}
                      aria-expanded={menu === id}
                      onClick={() => setMenu(menu === id ? "" : id)}
                    >
                      <MoreHorizontal size={19} />
                    </button>
                  </div>
                  {menu === id && (
                    <div className="hx-options">
                      <div className="hx-tabs">
                        <button
                          onClick={() =>
                            upsertSetting(id, { pinned: !r.pinned })
                          }
                        >
                          {r.pinned ? "Sabiti kaldır" : "Sabitle"}
                        </button>
                        <button
                          onClick={() => upsertSetting(id, { muted: !r.muted })}
                        >
                          {r.muted ? "Sesi aç" : "Sessize al"}
                        </button>
                        <button
                          onClick={() => {
                            setMenu("");
                            if (selected?.peer_id === id) select(null);
                            upsertSetting(id, { archived: !r.archived });
                          }}
                        >
                          {r.archived ? "Arşivden çıkar" : "Arşivle"}
                        </button>
                      </div>
                      {myId&&<ChatTools uid={myId} peer={id} blocked={r.blocked} threads={r.threads.map(t=>t.conversation_id)} changed={()=>{setMenu("");if(selected?.peer_id===id)select(null)}}/>}
                      {r.threads.length > 1 &&
                        r.threads.map((t) => (
                          <button
                            key={t.conversation_id}
                            onClick={() => openChat(t)}
                          >
                            <ArrowUpRight size={15} />
                            <span dir="auto">{previewText(t)}</span> ·{" "}
                            {timeAgoShort(t.last_created_at)}
                            {Number(t.unread_count) > 0 ? " •" : ""}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
      <div className="hx-reader">
        {selected ? (
          <ChatClient
            key={selected.conversation_id}
            userId={selected.peer_id!}
            thread={selected.conversation_id}
            embedded
            onClose={() => select(null)}
          />
        ) : (
          <div className="hx-welcome">
            <MessageCircle size={48} />
            <h2><HaWord label={"Görüşmelerin"}/></h2>
            <p><HaWord label={"Bir sohbet seç veya pazarda bir ilandan mesaj gönder."}/></p>
            <Link className="hx-btn" href="/pazar"> <HaWord label={"Pazarı keşfet"}/> <ArrowUpRight size={16} />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
