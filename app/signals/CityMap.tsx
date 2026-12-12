"use client";
import { useEffect, useState } from "react";
import { geoIdentity, geoPath } from "d3";
import type { Rank } from "./brief";
function norm(s: string) {
  return s
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}
export default function CityMap({
  rows,
  choose,
}: {
  rows: Rank[];
  choose: (label: string) => void;
}) {
  const [shapes, setShapes] = useState<{ name: string; path: string }[]>([]);
  const [hover, setHover] = useState<Rank>();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/maps/turkey-provinces.json", { signal: controller.signal })
      .then((r) => r.json())
      .then((geo) => {
        const draw = geoPath(
          geoIdentity()
            .reflectY(true)
            .fitExtent(
              [
                [5, 5],
                [895, 326],
              ],
              geo,
            ),
        );
        setShapes(
          geo.features.map((f: any) => ({
            name: f.properties.name,
            path: draw(f),
          })),
        );
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const match = (name: string) =>
    rows.find((r) => r.n && norm(r.label) === norm(name));
  const high = Math.max(1, ...rows.map((r) => r.n));
  if (!shapes.some((x) => match(x.name))) return null;
  return (
    <figure className="my-4 rounded-2xl bg-emerald-600/5 p-3">
      <figcaption className="text-sm font-semibold" aria-live="polite">
        {hover
          ? hover.label + " · " + hover.n + " görüntüleme"
          : "Ziyaretçi ilgisi · Filtrelemek için renkli bir il seç"}
      </figcaption>
      <svg
        viewBox="0 0 900 330"
        className="w-full"
        aria-label="Türkiye ziyaretçi haritası"
      >
        {shapes.map(({ name, path }) => {
          const r = match(name);
          return (
            <path
              key={name}
              d={path}
              fill={r ? "#00996c" : "#acbdb7"}
              fillOpacity={r ? 0.4 + (0.6 * r.n) / high : 0.26}
              stroke={r === hover && r ? "#e99515" : "white"}
              strokeWidth={r && r === hover ? 3 : 1}
              role={r ? "button" : undefined}
              aria-label={r ? name + " " + r.n : undefined}
              tabIndex={r ? 0 : undefined}
              style={{ cursor: r ? "pointer" : "default" }}
              onMouseEnter={() => setHover(r)}
              onFocus={() => setHover(r)}
              onMouseLeave={() => setHover(undefined)}
              onBlur={() => setHover(undefined)}
              onClick={() => {
                if (r) {
                  choose(r.label);
                  setHover(undefined);
                }
              }}
              onKeyDown={(e) => {
                if (r && ["Enter", " "].includes(e.key)) {
                  e.preventDefault();
                  choose(r.label);
                  setHover(undefined);
                }
              }}
            />
          );
        })}
      </svg>
      <small>
        İlk 20 ziyaretçi şehrinin Türkiye’deki eşleşmeleri. Koyu yeşil daha
        fazla görüntüleme gösterir.
      </small>
    </figure>
  );
}
