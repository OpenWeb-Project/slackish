// In-browser stand-in for the small slice of the Supabase query builder the
// workspace handlers use. Tables live in memory and persist to localStorage, so
// the full workspace logic runs with no backend.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
type Result = { data: any; error: { message: string } | null };
export type Change = { table: string; type: "upsert" | "delete"; row: Row };

const PK: Record<string, string[]> = {
  workspaces: ["id"],
  profiles: ["id"],
  workspace_members: ["id"],
  workspace_roles: ["workspace_id", "member_id"],
  workspace_member_state: ["workspace_id", "member_id"],
  workspace_live: ["workspace_id", "member_id", "channel_id"],
  meta: ["k"],
  channels: ["workspace_id", "id"],
  messages: ["workspace_id", "id"],
  events: ["workspace_id", "id"],
  files: ["workspace_id", "id"],
  user_state: ["user_id"],
};

// Mirrors the database triggers that derive query columns from each JSON document.
function derive(table: string, row: Row): Row {
  const doc = row["doc"] ?? {};
  if (table === "messages")
    return { ...row, channel_id: doc.channelId, thread_id: doc.threadId ?? null, user_id: doc.userId, ts: doc.ts };
  if (table === "channels")
    return { ...row, kind: doc.kind, is_private: !!doc.isPrivate, members: doc.members ?? [] };
  return row;
}

export class LocalDb {
  tables: Record<string, Row[]> = {};
  files = new Map<string, string>();
  private listeners = new Set<(c: Change) => void>();
  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private key: string) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) this.tables = JSON.parse(raw);
      const files = localStorage.getItem(`${key}:files`);
      if (files) this.files = new Map(Object.entries(JSON.parse(files)));
    } catch {
      this.tables = {};
    }
  }

  get empty() {
    return !this.tables["workspaces"]?.length;
  }
  table(name: string) {
    return (this.tables[name] ??= []);
  }
  onChange(fn: (c: Change) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(c: Change) {
    for (const fn of this.listeners) fn(c);
  }
  persist() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 150);
  }
  flush() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.tables));
      localStorage.setItem(`${this.key}:files`, JSON.stringify(Object.fromEntries(this.files)));
    } catch {
      /* storage full: keep working in memory */
    }
  }
  from(table: string) {
    return new Query(this, table);
  }
  storage = {
    from: (_bucket: string) => ({
      upload: async (path: string, bytes: Uint8Array) => {
        let bin = "";
        for (const b of bytes) bin += String.fromCharCode(b);
        this.files.set(path, btoa(bin));
        this.persist();
        return { data: { path }, error: null };
      },
      remove: async (paths: string[]) => {
        for (const p of paths) this.files.delete(p);
        this.persist();
        return { data: null, error: null };
      },
    }),
  };
}

type Filter = (r: Row) => boolean;

class Query implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private action: "select" | "insert" | "upsert" | "update" | "delete" = "select";
  private payload: Row[] = [];
  private patch: Row = {};
  private opts: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private orders: { col: string; asc: boolean }[] = [];
  private span: [number, number] | null = null;
  private max: number | null = null;
  private one: "single" | "maybe" | null = null;

  constructor(
    private db: LocalDb,
    private name: string,
  ) {}

  select(_cols?: string) {
    return this;
  }
  eq(col: string, v: unknown) {
    this.filters.push((r) => r[col] === v);
    return this;
  }
  in(col: string, vs: unknown[]) {
    this.filters.push((r) => vs.includes(r[col]));
    return this;
  }
  gt(col: string, v: any) {
    this.filters.push((r) => r[col] > v);
    return this;
  }
  order(col: string, o: { ascending?: boolean } = {}) {
    this.orders.push({ col, asc: o.ascending !== false });
    return this;
  }
  range(from: number, to: number) {
    this.span = [from, to];
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  single() {
    this.one = "single";
    return this;
  }
  maybeSingle() {
    this.one = "maybe";
    return this;
  }
  insert(rows: Row | Row[]) {
    this.action = "insert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  upsert(rows: Row | Row[], opts: Query["opts"] = {}) {
    this.action = "upsert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    this.opts = opts;
    return this;
  }
  update(patch: Row) {
    this.action = "update";
    this.patch = patch;
    return this;
  }
  delete() {
    this.action = "delete";
    return this;
  }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, bad?: ((e: any) => B | PromiseLike<B>) | null) {
    return Promise.resolve()
      .then(() => this.run())
      .then(ok, bad);
  }

  private keyOf(r: Row) {
    const cols = this.opts.onConflict?.split(",").map((c) => c.trim()) ?? PK[this.name] ?? ["id"];
    return cols.map((c) => String(r[c])).join("\u0000");
  }

  private run(): Result {
    const rows = this.db.table(this.name);
    const match = (r: Row) => this.filters.every((f) => f(r));
    if (this.action === "select") {
      let out = rows.filter(match);
      for (const o of [...this.orders].reverse())
        out = [...out].sort((a, b) => (a[o.col] > b[o.col] ? 1 : a[o.col] < b[o.col] ? -1 : 0) * (o.asc ? 1 : -1));
      if (this.span) out = out.slice(this.span[0], this.span[1] + 1);
      if (this.max != null) out = out.slice(0, this.max);
      out = out.map((r) => structuredClone(r));
      if (this.one) {
        if (out.length > 1 || (this.one === "single" && !out.length))
          return { data: null, error: { message: "Expected one row" } };
        return { data: out[0] ?? null, error: null };
      }
      return { data: out, error: null };
    }
    const changed: Change[] = [];
    if (this.action === "insert" || this.action === "upsert") {
      for (const input of this.payload) {
        const row = derive(this.name, structuredClone(input));
        const k = this.keyOf(row);
        const at = rows.findIndex((r) => this.keyOf(r) === k);
        if (at >= 0) {
          if (this.action === "insert") return { data: null, error: { message: "duplicate key value" } };
          if (this.opts.ignoreDuplicates) continue;
          rows[at] = derive(this.name, { ...rows[at], ...row });
          changed.push({ table: this.name, type: "upsert", row: rows[at] });
        } else {
          rows.push(row);
          changed.push({ table: this.name, type: "upsert", row });
        }
      }
    } else if (this.action === "update") {
      rows.forEach((r, i) => {
        if (!match(r)) return;
        rows[i] = derive(this.name, { ...r, ...structuredClone(this.patch) });
        changed.push({ table: this.name, type: "upsert", row: rows[i] });
      });
    } else {
      const keep: Row[] = [];
      for (const r of rows) (match(r) ? changed.push({ table: this.name, type: "delete", row: r }) : keep.push(r));
      this.db.tables[this.name] = keep;
    }
    this.db.persist();
    for (const c of changed) this.db.emit(c);
    return { data: null, error: null };
  }
}
