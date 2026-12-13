type Order = {
  order_id: string;
  code: string;
  currency_code: string;
  amount_due: number;
  state: string;
};
function cents(s: string) {
  const v = s.trim().replace(/^\+/, "");
  if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{0,2})?$/.test(v)) return -1;
  const [units, f = ""] = v.replaceAll(".", "").split(",");
  const n = Number(units) * 100 + Number(f.padEnd(2, "0"));
  return Number.isSafeInteger(n) ? n : -1;
}
function csv(s: string) {
  const cols: string[] = [];
  let v = "",
    quoted = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '"') {
      if (quoted && s[i + 1] === '"') {
        v += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && s[i] === ";") {
      cols.push(v.trim());
      v = "";
    } else v += s[i];
  }
  if (quoted) throw Error();
  return [...cols, v.trim()];
}
export function reconcile(text: string, orders: Order[]) {
  if (text.length > 4000000) throw Error();
  const lines = text.replace(/\r\n?/g, "\n").trim();
  const entries: { amount: number; memo: string; ref: string }[] = [];
  if (/^:61:/m.test(lines)) {
    const openings = [...lines.matchAll(/^:60[FM]:[CD]\d{6}([A-Z]{3})/gm)];
    if (
      openings.length !== 1 ||
      openings[0][1] !== "TRY" ||
      !/^:62[FM]:[CD]\d{6}TRY/m.test(lines) ||
      lines.match(/^:25:/gm)?.length !== 1
    )
      throw Error();
    for (const s of lines.split(/^:61:/m).slice(1)) {
      const [line, ...info] = s.split(/\n(?=:\d\d[A-Z]?:)/);
      const m = line.match(
        /^\d{6}(?:\d{4})?C[A-Z]?(\d+,\d{0,2})[A-Z][A-Z0-9]{3}([^\n]*)(?:\n[\s\S]*)?$/,
      );
      if (!m) continue;
      const ref = m[2].split("//")[1]?.trim() || "";
      entries.push({
        amount: cents(m[1]),
        memo:
          m[2].split("//")[0] +
          " " +
          (info[0]?.startsWith(":86:") ? info[0].slice(4) : ""),
        ref,
      });
    }
  } else {
    const [head, ...body] = lines.split("\n");
    const names = csv(head).map((v) => v.toLocaleLowerCase("tr-TR"));
    const col = (...keys: string[]) => names.findIndex((v) => keys.includes(v));
    const a = col("alacak", "alacak tutarı"),
      b = col("açıklama", "işlem açıklaması"),
      c = col("referans", "işlem referansı", "referans no"),
      d = col("para birimi", "döviz cinsi", "döviz");
    if (Math.min(a, b, c, d) < 0) throw Error();
    for (const str of body) {
      if (!str.trim()) continue;
      const v = csv(str);
      if (v.length !== names.length) throw Error();
      if (["TRY", "TL"].includes(v[d].toUpperCase()))
        entries.push({ amount: cents(v[a]), memo: v[b], ref: v[c] });
    }
  }
  const counts = new Map<string, number>(),
    candidates = new Map<string, string[]>();
  const pending = orders.filter(
    (o) =>
      o.currency_code === "TRY" &&
      ["pending", "reported"].includes(o.state) &&
      o.code?.length >= 4,
  );
  for (const e of entries) {
    const ref = e.ref.toUpperCase();
    if (
      !/^[A-Z0-9./_-]{6,80}$/.test(ref) ||
      /^(NONREF|NOTPROVIDED|0+)$/.test(ref) ||
      e.amount <= 0
    )
      continue;
    counts.set(ref, (counts.get(ref) || 0) + 1);
    const tokens = e.memo.toUpperCase().split(/[^A-Z0-9_-]+/);
    const hits = pending.filter((o) => tokens.includes(o.code.toUpperCase()));
    if (
      hits.length !== 1 ||
      e.amount !== Math.round(Number(hits[0].amount_due) * 100)
    )
      continue;
    const id = hits[0].order_id;
    candidates.set(id, [...(candidates.get(id) || []), ref]);
  }
  return Object.fromEntries(
    [...candidates]
      .filter(([, refs]) => refs.length === 1 && counts.get(refs[0]) === 1)
      .map(([id, [ref]]) => [id, ref]),
  );
}
