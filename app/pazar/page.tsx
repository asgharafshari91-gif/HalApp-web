import PazarClient from "./ui/pazar-client";

export const dynamic = "force-dynamic";

export default async function PazarPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const initialQuery = typeof q === "string" ? q.trim().slice(0, 100) : "";
  return <PazarClient key={initialQuery} initialQuery={initialQuery} />;
}
