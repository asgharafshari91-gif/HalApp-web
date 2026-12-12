type Thread = {
  peer_id: string | null;
  conversation_id: string;
  last_created_at: string | null;
  unread_count: number | null;
};
export function groupThreads<T extends Thread>(rows: T[]) {
  const groups = new Map<string, Map<string, T>>();
  for (const row of rows) {
    if (!row.peer_id || !row.conversation_id) continue;
    const group = groups.get(row.peer_id) ?? new Map<string, T>();
    group.set(row.conversation_id, row);
    groups.set(row.peer_id, group);
  }
  return Array.from(groups.values(), (g) => {
    const threads = Array.from(g.values()).sort(
      (a, b) =>
        (Date.parse(b.last_created_at || "") || 0) -
          (Date.parse(a.last_created_at || "") || 0) ||
        a.conversation_id.localeCompare(b.conversation_id),
    );
    return {
      ...threads[0],
      threads,
      unread_count: threads.reduce(
        (n, r) => n + Number(r.unread_count || 0),
        0,
      ),
    };
  });
}
