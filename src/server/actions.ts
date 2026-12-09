import "server-only";
import { id } from "@instantdb/admin";
import { adminDb } from "./admin";
import { runDraw, removeAfterDraw, addAfterDraw, checkRuleFairness, RULE_REASONS, type Pair, type Rule } from "@/lib/draw";
import { cleanUrl, isEmail, MAX_GIFTS, MAX_NOTES, MAX_PEOPLE, MAX_IMPORT } from "@/lib/format";
import { storeFromUrl } from "@/lib/parseList";
import { aiFindDeals, aiParseWishlist, aiSuggestGiftIdeas, checkAiRateLimit } from "./ai";
import { fetchPreview } from "./preview";

/* eslint-disable @typescript-eslint/no-explicit-any */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type Ctx = {
  user: { id: string; email: string | null } | null;
  origin: string;
  ip?: string;
};

const tx = adminDb.tx;
const now = () => Date.now();

function need(cond: unknown, status: number, msg: string): asserts cond {
  if (!cond) throw new ApiError(status, msg);
}

function str(v: unknown, max: number, field = "This field"): string {
  if (v == null) return "";
  if (typeof v !== "string") throw new ApiError(400, `${field} looks wrong.`);
  const s = v.trim().replace(/\s+/g, " ");
  if (s.length > max) throw new ApiError(400, `${field} is too long (max ${max} characters).`);
  return s;
}

function longStr(v: unknown, max: number, field: string): string {
  if (v == null) return "";
  if (typeof v !== "string") throw new ApiError(400, `${field} looks wrong.`);
  const s = v.replace(/\r\n?/g, "\n").trim();
  if (s.length > max) throw new ApiError(400, `${field} is too long (max ${max} characters).`);
  return s;
}

function cents(v: unknown, field = "Price"): number | null {
  if (v === "" || v == null) return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > 100000) throw new ApiError(400, `${field} should be between $0 and $100,000.`);
  return Math.round(n * 100);
}

// Prices from the browser come as cents already.
function centsInt(v: unknown, field = "Price"): number | null {
  if (v === "" || v == null) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 10_000_000) throw new ApiError(400, `${field} looks wrong.`);
  return n;
}

function httpsUrl(v: unknown, field = "Link"): string | null {
  if (v == null || v === "") return null;
  const u = cleanUrl(String(v));
  if (!u) throw new ApiError(400, `${field} isn't a valid web address.`);
  const parsed = new URL(u);
  if (parsed.username || parsed.password) throw new ApiError(400, `${field} isn't allowed.`);
  if (u.length > 2000) throw new ApiError(400, `${field} is too long.`);
  return u;
}

function idOf(v: unknown, field = "id"): string {
  need(typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v), 400, `Missing or bad ${field}.`);
  return v as string;
}

async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function newToken() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return Buffer.from(b).toString("base64url");
}

const SECRET_WORDS = [
  "SNOW",
  "PINE",
  "STAR",
  "BELL",
  "GIFT",
  "TREE",
  "SLED",
  "NOEL",
  "YULE",
  "MINT",
  "GOLD",
  "HOLLY",
  "FROST",
  "COCOA",
  "CIDER",
  "CANDY",
];

function newSecretCode() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  const word = SECRET_WORDS[buf[0] % SECRET_WORDS.length];
  const digits = 1000 + (buf[1] % 9000);
  return `${word}-${digits}`;
}

function normalizeSecretCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

const codeRateBuckets = new Map<string, number[]>();
function checkCodeRateLimit(ip: string) {
  const t = now();
  const prev = (codeRateBuckets.get(ip) ?? []).filter((x) => t - x < 5 * 60 * 1000);
  need(prev.length < 12, 429, "Too many code tries. Wait a couple minutes and try again.");
  prev.push(t);
  codeRateBuckets.set(ip, prev);
}

function syntheticEmailForMember(memberId: string) {
  return `member-${memberId.replace(/[^a-z0-9]/gi, "").slice(0, 16).toLowerCase()}@noemail.sealedsanta.com`;
}

function requireUser(ctx: Ctx) {
  need(ctx.user, 401, "Please sign in again.");
  return ctx.user!;
}

/* ---------- loaders ---------- */

async function loadExchange(exchangeId: string) {
  const r: any = await adminDb.query({
    exchanges: {
      $: { where: { id: exchangeId } },
      group: { admins: {}, members: { user: {} } },
      participants: { user: {} },
      exclusions: { from: {}, to: {} },
      assignments: { giver: {}, recipient: {} },
    },
  });
  const ex = r.exchanges?.[0];
  need(ex, 404, "That exchange doesn't exist anymore.");
  return ex;
}

function isAdmin(ex: any, userId: string) {
  return (ex.group?.admins ?? []).some((a: any) => a.id === userId);
}

function myGroupMember(group: any, userId: string) {
  return (group?.members ?? []).find((m: any) => m.user?.id === userId);
}

function myParticipant(ex: any, userId: string) {
  return (ex.participants ?? []).find((m: any) => m.user?.id === userId);
}

function requireAdmin(ex: any, ctx: Ctx) {
  const u = requireUser(ctx);
  need(isAdmin(ex, u.id), 403, "Only the organizer can do that.");
  return u;
}

function requireParticipant(ex: any, ctx: Ctx) {
  const u = requireUser(ctx);
  const me = myParticipant(ex, u.id);
  need(me, 403, "You're not part of this exchange.");
  return me;
}

function pairsOf(ex: any): (Pair & { aid: string })[] {
  return (ex.assignments ?? [])
    .filter((a: any) => a.giver && a.recipient)
    .map((a: any) => ({ aid: a.id, giver: a.giver.id, recipient: a.recipient.id }));
}

function rulesOf(ex: any): Rule[] {
  return (ex.exclusions ?? []).filter((e: any) => e.from && e.to).map((e: any) => ({ from: e.from.id, to: e.to.id }));
}

/* Write a new set of pairs, changing only what differs. */
function pairWrites(ex: any, next: Pair[], changedGivers: string[]) {
  const current = pairsOf(ex);
  const byGiver = new Map(current.map((p) => [p.giver, p]));
  const nextByGiver = new Map(next.map((p) => [p.giver, p]));
  const chunks: any[] = [];
  const t = now();
  for (const p of current) {
    if (!nextByGiver.has(p.giver)) chunks.push(tx.assignments[p.aid].delete());
  }
  for (const p of next) {
    const cur = byGiver.get(p.giver);
    if (!cur) {
      chunks.push(
        tx.assignments[id()]
          .update({ slot: `${ex.id}:${p.giver}`, createdAt: t, changedAt: changedGivers.includes(p.giver) ? t : undefined })
          .link({ exchange: ex.id, giver: p.giver, recipient: p.recipient }),
      );
    } else if (cur.recipient !== p.recipient) {
      chunks.push(
        tx.assignments[cur.aid].unlink({ recipient: cur.recipient }),
        tx.assignments[cur.aid].update({ changedAt: t, revealedAt: null as any }).link({ recipient: p.recipient }),
      );
    }
  }
  return chunks;
}

/* ---------- actions ---------- */

type Handler = (body: any, ctx: Ctx) => Promise<any>;

const createGroup: Handler = async (body, ctx) => {
  const u = requireUser(ctx);
  const groupName = str(body.groupName, 60, "Group name");
  const yourName = str(body.yourName, 40, "Your name");
  need(groupName, 400, "Give your group a name.");
  need(yourName, 400, "Enter your name.");
  const year = Number(body.year);
  need(Number.isInteger(year) && year >= 2020 && year <= 2100, 400, "Pick a year.");
  const budgetCents = cents(body.budget, "Budget");
  const mode = body.mode === "wishlist-only" ? "wishlist-only" : "secret-santa";
  const gid = id(),
    mid = id(),
    xid = id(),
    t = now();
  await adminDb.transact([
    tx.groups[gid].update({ name: groupName, createdAt: t }).link({ admins: u.id }),
    tx.members[mid]
      .update({ name: yourName, role: "organizer", email: u.email ?? undefined, joinedAt: t, createdAt: t })
      .link({ group: gid, user: u.id }),
    tx.exchanges[xid]
      .update({
        year,
        title: `${groupName} Christmas ${year}`,
        mode,
        budgetCents: budgetCents ?? undefined,
        status: "open",
        noSwapPairs: true,
        avoidLastYear: true,
        createdAt: t,
      })
      .link({ group: gid, participants: mid }),
  ]);
  return { exchangeId: xid, groupId: gid };
};

const addMember: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  const participants = ex.participants ?? [];
  need(participants.length < MAX_PEOPLE, 400, `An exchange can have up to ${MAX_PEOPLE} people.`);

  const wishlistOnly = !!body.wishlistOnly;
  const managed = body.managed !== undefined ? !!body.managed : wishlistOnly;
  let memberId: string;
  const writes: any[] = [];
  if (body.memberId) {
    // Bring back someone from an earlier year.
    memberId = idOf(body.memberId, "person");
    need((ex.group.members ?? []).some((m: any) => m.id === memberId), 404, "That person isn't in this group.");
    need(!participants.some((m: any) => m.id === memberId), 400, "They're already in this year's exchange.");
  } else {
    const name = str(body.name, 40, "Name");
    need(name, 400, "Enter a name.");
    const lower = name.toLowerCase();
    need(
      !(ex.group.members ?? []).some((m: any) => m.name.toLowerCase() === lower),
      400,
      `There's already someone named ${name} in this group. Add a last initial so people can tell them apart.`,
    );
    const email = managed ? "" : str(body.email, 120, "Email").toLowerCase();
    if (email) {
      need(isEmail(email), 400, "That email doesn't look right.");
      need(!(ex.group.members ?? []).some((m: any) => (m.email || "").toLowerCase() === email), 400, "Someone in this group already uses that email.");
    }
    const adminMember = myGroupMember(ex.group, ctx.user!.id);
    const managedByMemberId = managed
      ? (typeof body.managedByMemberId === "string" && (ex.group.members ?? []).some((m: any) => m.id === body.managedByMemberId)
          ? body.managedByMemberId
          : adminMember?.id)
      : undefined;
    memberId = id();
    writes.push(
      tx.members[memberId]
        .update({
          name,
          role: "member",
          email: email || undefined,
          wishlistOnly: wishlistOnly || undefined,
          managedByMemberId,
          createdAt: now(),
        })
        .link({ group: ex.group.id }),
    );
  }
  writes.push(tx.exchanges[ex.id].link({ participants: memberId }));

  const targetObj = (ex.group.members ?? []).find((m: any) => m.id === memberId);
  const skipDraw = wishlistOnly || !!targetObj?.wishlistOnly;

  let changed: string[] = [];
  if (ex.status === "drawn" && !skipDraw) {
    const res = addAfterDraw(pairsOf(ex), memberId, { exclusions: rulesOf(ex), noSwapPairs: ex.noSwapPairs });
    need(res.ok, 400, res.ok ? "" : res.reason);
    if (res.ok) {
      writes.push(...pairWrites(ex, res.pairs, res.changedGivers));
      changed = res.changedGivers;
    }
  }
  await adminDb.transact(writes);
  return { memberId, rewired: changed.length > 0 };
};

const addMembersBulk: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  need(Array.isArray(body.members), 400, "Send a list of people to add.");
  const rawList = body.members as any[];
  if (rawList.length === 0) return { added: 0, memberIds: [] };
  need(rawList.length <= MAX_PEOPLE, 400, `You can add up to ${MAX_PEOPLE} people at once.`);

  const participants = ex.participants ?? [];
  const participantIds = new Set(participants.map((p: any) => p.id as string));
  const participantNames = new Set(participants.map((p: any) => String(p.name || "").toLowerCase()));
  const groupMembersByLower = new Map<string, any>();
  for (const gm of ex.group.members ?? []) {
    groupMembersByLower.set(String(gm.name || "").toLowerCase(), gm);
  }
  const adminMember = myGroupMember(ex.group, ctx.user!.id);

  const seenInBatch = new Set<string>();
  const writes: any[] = [];
  const addedIds: string[] = [];
  let addedSlots = 0;

  for (const raw of rawList) {
    const name = str(raw?.name, 40, "Name");
    if (!name) continue;
    const lower = name.toLowerCase();
    need(
      !seenInBatch.has(lower),
      400,
      `You entered "${name}" twice — add a last initial so everyone can tell them apart.`,
    );
    seenInBatch.add(lower);

    // Already in this exchange — skip quietly so re-submitting the wizard step is safe.
    if (participantNames.has(lower)) continue;

    const wishlistOnly = ex.mode === "wishlist-only" ? true : !!raw?.wishlistOnly;
    const managed = raw?.managed !== undefined ? !!raw.managed : wishlistOnly;
    if (ex.status === "drawn" && !wishlistOnly) {
      throw new ApiError(400, "Names are already drawn — reset the pool first to add more draw players in bulk.");
    }

    addedSlots += 1;
    need(participants.length + addedSlots <= MAX_PEOPLE, 400, `An exchange can have up to ${MAX_PEOPLE} people.`);

    const existingGroupMember = groupMembersByLower.get(lower);
    if (existingGroupMember && !participantIds.has(existingGroupMember.id)) {
      writes.push(tx.exchanges[ex.id].link({ participants: existingGroupMember.id }));
      addedIds.push(existingGroupMember.id);
      participantIds.add(existingGroupMember.id);
      participantNames.add(lower);
      continue;
    }

    const memberId = id();
    writes.push(
      tx.members[memberId]
        .update({
          name,
          role: "member",
          wishlistOnly: wishlistOnly || undefined,
          managedByMemberId: managed ? adminMember?.id : undefined,
          createdAt: now(),
        })
        .link({ group: ex.group.id }),
      tx.exchanges[ex.id].link({ participants: memberId }),
    );
    addedIds.push(memberId);
    participantIds.add(memberId);
    participantNames.add(lower);
  }

  if (writes.length > 0) {
    await adminDb.transact(writes);
  }
  return { added: addedIds.length, memberIds: addedIds };
};

const updateMember: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  const mid = idOf(body.memberId, "person");
  const m = (ex.group.members ?? []).find((x: any) => x.id === mid);
  need(m, 404, "That person isn't in this group.");
  const patch: any = {};
  if (body.name !== undefined) {
    const name = str(body.name, 40, "Name");
    need(name, 400, "Enter a name.");
    need(
      !(ex.group.members ?? []).some((o: any) => o.id !== mid && o.name.toLowerCase() === name.toLowerCase()),
      400,
      `There's already someone named ${name}.`,
    );
    patch.name = name;
  }
  if (body.email !== undefined) {
    need(!m.user, 400, "They've already joined, so their email is set by their own sign-in.");
    const email = str(body.email, 120, "Email").toLowerCase();
    if (email) {
      need(isEmail(email), 400, "That email doesn't look right.");
      need(
        !(ex.group.members ?? []).some((o: any) => o.id !== mid && (o.email || "").toLowerCase() === email),
        400,
        "Someone in this group already uses that email.",
      );
    }
    patch.email = email || null;
  }
  if (body.wishlistOnly !== undefined) {
    need(ex.status !== "drawn", 400, "Names are already drawn — draw participation is locked.");
    patch.wishlistOnly = !!body.wishlistOnly;
  }
  if (body.managedByMemberId !== undefined) {
    need(!m.user, 400, "They already signed in with their own account.");
    if (body.managedByMemberId === null || body.managedByMemberId === "") {
      patch.managedByMemberId = null;
    } else {
      const mgrId = idOf(body.managedByMemberId, "manager");
      need(mgrId !== mid, 400, "Someone can't manage themselves.");
      const mgr = (ex.group.members ?? []).find((x: any) => x.id === mgrId);
      need(mgr && mgr.user, 400, "Pick someone who has already signed in to manage this profile.");
      patch.managedByMemberId = mgr.id;
    }
  } else if (body.managed !== undefined) {
    need(!m.user, 400, "They already signed in with their own email.");
    const adminMember = myGroupMember(ex.group, ctx.user!.id);
    patch.managedByMemberId = body.managed ? adminMember?.id ?? null : null;
  }
  const writes: any[] = [tx.members[mid].update(patch)];
  if (patch.name && patch.name !== m.name) {
    const groupEx: any = await adminDb.query({
      exchanges: { $: { where: { "group.id": ex.group.id } }, claimBuyers: {} },
    });
    for (const gx of groupEx.exchanges ?? []) {
      for (const row of gx.claimBuyers ?? []) {
        if (row.recipientId === mid) {
          writes.push(tx.claimBuyers[row.id].update({ recipientName: patch.name }));
        }
      }
    }
  }
  await adminDb.transact(writes);
  return {};
};

const removeMember: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const u = requireAdmin(ex, ctx);
  const mid = idOf(body.memberId, "person");
  const m = (ex.participants ?? []).find((x: any) => x.id === mid);
  need(m, 404, "That person isn't in this year's exchange.");
  need(m.user?.id !== u.id, 400, "You can't remove yourself while you're the organizer.");

  const writes: any[] = [tx.exchanges[ex.id].unlink({ participants: mid })];
  let changed: string[] = [];
  if (ex.status === "drawn" && !m.wishlistOnly && pairsOf(ex).some((p) => p.giver === mid || p.recipient === mid)) {
    const res = removeAfterDraw(pairsOf(ex), mid, { exclusions: rulesOf(ex), noSwapPairs: ex.noSwapPairs });
    need(res.ok, 400, res.ok ? "" : res.reason);
    if (res.ok) {
      writes.push(...pairWrites(ex, res.pairs, res.changedGivers));
      changed = res.changedGivers;
    }
  }
  // Their rules for this year go away.
  for (const e of ex.exclusions ?? []) if (e.from?.id === mid || e.to?.id === mid) writes.push(tx.exclusions[e.id].delete());

  // Their wishlist for this year, and their shopping: reservations are released, purchases stay marked.
  const r: any = await adminDb.query({
    gifts: { $: { where: { "exchange.id": ex.id, "owner.id": mid } }, claim: { buyerRow: {} } },
    claimBuyers: { $: { where: { "exchange.id": ex.id, "buyer.id": mid } }, claim: {} },
  });
  for (const g of r.gifts ?? []) {
    const buyerRow = g.claim?.buyerRow;
    if (buyerRow) {
      writes.push(
        tx.claimBuyers[buyerRow.id].update({
          status: buyerRow.status === "purchased" ? "purchased-removed" : "removed",
        }),
      );
    }
    if (g.claim) writes.push(tx.claims[g.claim.id].delete());
    writes.push(tx.gifts[g.id].delete());
  }
  for (const row of r.claimBuyers ?? []) {
    if (row.claim && row.status === "reserved") writes.push(tx.claims[row.claim.id].delete());
    writes.push(tx.claimBuyers[row.id].delete());
  }
  await adminDb.transact(writes);

  // Never joined and not in any other year: remove them from the group entirely.
  const left: any = await adminDb.query({ members: { $: { where: { id: mid } }, exchanges: {}, user: {} } });
  const lm = left.members?.[0];
  if (lm && !lm.user && (lm.exchanges ?? []).length === 0) await adminDb.transact(tx.members[mid].delete());
  return { rewired: changed.length > 0, changedCount: changed.length };
};

const createInvite: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  const mid = idOf(body.memberId, "person");
  const m = (ex.group.members ?? []).find((x: any) => x.id === mid);
  need(m, 404, "That person isn't in this group.");
  need(!m.user, 400, `${m.name} has already joined. Use "Secret sign-in code" from their menu if they need a quick login code.`);
  const old: any = await adminDb.query({ invites: { $: { where: { "member.id": mid } } } });
  const token = newToken();
  const code = newSecretCode();
  const [urlHash, codeHash] = await Promise.all([sha256(token), sha256(`code:${normalizeSecretCode(code)}`)]);
  await adminDb.transact([
    ...(old.invites ?? []).map((i: any) => tx.invites[i.id].delete()),
    tx.invites[id()].update({ hash: urlHash, createdAt: now() }).link({ member: mid }),
    tx.invites[id()].update({ hash: codeHash, createdAt: now() }).link({ member: mid }),
  ]);
  return {
    url: `${ctx.origin}/join/${token}`,
    code,
    loginUrl: `${ctx.origin}/login?code=${encodeURIComponent(code)}`,
    name: m.name,
    groupName: ex.group.name,
    year: ex.year,
  };
};

// Organizer-issued 1-time secret sign-in code for someone who already joined (valid 24 hours).
const createSignInCode: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const u = requireAdmin(ex, ctx);
  const mid = idOf(body.memberId, "person");
  const m = (ex.group.members ?? []).find((x: any) => x.id === mid);
  need(m, 404, "That person isn't in this group.");
  need(m.user, 400, `${m.name} hasn't joined yet — use Copy invite instead.`);
  need(m.user.id !== u.id, 400, "You're already signed in as yourself.");
  const old: any = await adminDb.query({ invites: { $: { where: { "member.id": mid } } } });
  const code = newSecretCode();
  const reloginHash = await sha256(`relogin:${normalizeSecretCode(code)}`);
  await adminDb.transact([
    ...(old.invites ?? []).map((i: any) => tx.invites[i.id].delete()),
    tx.invites[id()].update({ hash: reloginHash, createdAt: now() }).link({ member: mid }),
  ]);
  return {
    code,
    url: `${ctx.origin}/login?code=${encodeURIComponent(code)}`,
    name: m.name,
    groupName: ex.group.name,
    year: ex.year,
  };
};

const resetLogin: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const u = requireAdmin(ex, ctx);
  const mid = idOf(body.memberId, "person");
  const m = (ex.group.members ?? []).find((x: any) => x.id === mid);
  need(m, 404, "That person isn't in this group.");
  need(m.user, 400, "They haven't joined yet. Just send them an invite.");
  need(m.user.id !== u.id, 400, "You can't reset your own sign-in.");
  await adminDb.transact([tx.members[mid].unlink({ user: m.user.id }).update({ joinedAt: null as any, email: null as any })]);
  return {};
};

async function findInvite(token: unknown) {
  need(typeof token === "string" && token.length >= 20 && token.length < 100, 400, "This invite link is incomplete.");
  const hash = await sha256(token as string);
  const r: any = await adminDb.query({
    invites: {
      $: { where: { hash } },
      member: { user: {}, group: { exchanges: {} }, exchanges: {} },
    },
  });
  const inv = r.invites?.[0];
  need(inv && inv.member, 404, "This invite link isn't valid anymore. Ask your organizer for a new one.");
  return inv;
}

function latestExchangeId(member: any): string | null {
  const ex = (member.exchanges ?? []).slice().sort((a: any, b: any) => b.year - a.year)[0];
  return ex?.id ?? null;
}

const inviteInfo: Handler = async (body) => {
  const inv = await findInvite(body.token);
  const m = inv.member;
  const ex = (m.exchanges ?? []).slice().sort((a: any, b: any) => b.year - a.year)[0];
  return {
    name: m.name,
    groupName: m.group?.name ?? "",
    year: ex?.year ?? null,
    email: m.email ?? null,
    used: !!inv.usedAt || !!m.user,
  };
};

const claimInvite: Handler = async (body, ctx) => {
  const u = requireUser(ctx);
  const inv = await findInvite(body.token);
  const m = inv.member;
  if (m.user) {
    need(m.user.id === u.id, 409, "This invite was already used. If that wasn't you, tell your organizer.");
    return { exchangeId: latestExchangeId(m) };
  }
  need(!inv.usedAt, 409, "This invite was already used. Ask your organizer for a new one.");
  const email = (u.email || "").toLowerCase();
  if (m.email) {
    need(
      m.email.toLowerCase() === email,
      403,
      `This invite is for a different email address. Sign in with the email your organizer has on file, or ask them to change it.`,
    );
  }
  const g: any = await adminDb.query({ members: { $: { where: { "group.id": m.group.id, "user.id": u.id } } } });
  need(!(g.members ?? []).length, 409, `You're already in ${m.group.name} as ${g.members?.[0]?.name}. Each person needs their own email.`);
  await adminDb.transact([
    tx.members[m.id].update({ joinedAt: now(), email: email || undefined }).link({ user: u.id }),
    tx.invites[inv.id].update({ usedAt: now() }),
  ]);
  return { exchangeId: latestExchangeId(m) };
};

async function finishInstantMemberClaim(m: any, emailInput: string) {
  const rawEmail = emailInput.trim().toLowerCase();
  if (rawEmail) need(isEmail(rawEmail), 400, "Enter a valid email address (or leave it blank if you don't use email).");
  if (m.email) {
    need(
      rawEmail && m.email.toLowerCase() === rawEmail,
      403,
      "This invite is for a different email address. Enter the email your organizer has on file, or ask them to change it.",
    );
  }

  const effectiveEmail = rawEmail || syntheticEmailForMember(m.id);

  // If they entered a real email that already belongs to an active account in any group,
  // require Google or email-code verification so nobody can take over an existing multi-swap account.
  if (rawEmail) {
    const existingQ: any = await adminDb.query({
      $users: {
        $: { where: { email: rawEmail } },
        members: {},
        adminGroups: {},
      },
    });
    const existingUser = existingQ.$users?.[0];
    if (existingUser) {
      const alreadyActive = (existingUser.members?.length ?? 0) > 0 || (existingUser.adminGroups?.length ?? 0) > 0;
      if (alreadyActive) {
        return { instant: false as const, requiresVerification: true as const };
      }
    }
  }

  const refreshToken = await adminDb.auth.createToken({ email: effectiveEmail });
  const verified = await adminDb.auth.verifyToken(refreshToken);
  need(verified?.id, 500, "Could not start your session. Please try again.");

  const g: any = await adminDb.query({ members: { $: { where: { "group.id": m.group.id, "user.id": verified.id } } } });
  need(!(g.members ?? []).length, 409, `You're already in ${m.group.name} as ${g.members?.[0]?.name}. Each person needs their own spot.`);

  const allInv: any = await adminDb.query({ invites: { $: { where: { "member.id": m.id } } } });
  const stamped = now();
  await adminDb.transact([
    tx.members[m.id]
      .update({ joinedAt: stamped, email: rawEmail || undefined, managedByMemberId: null as any })
      .link({ user: verified.id }),
    ...(allInv.invites ?? []).map((i: any) => tx.invites[i.id].update({ usedAt: stamped })),
  ]);
  return { instant: true as const, token: refreshToken, exchangeId: latestExchangeId(m) };
}

// Instant 1-tap invite join: because the organizer already sent this secret one-time link directly
// to the invitee, first-time joiners can enter their email (or leave it blank if they have no email)
// and sign straight in without fighting spam folders or expired 6-digit email codes.
const instantClaimInvite: Handler = async (body) => {
  const inv = await findInvite(body.token);
  const m = inv.member;
  need(!m.user && !inv.usedAt, 409, "This invite was already used. Sign in with your email or ask your organizer for a secret sign-in code.");
  const email = body.email ? str(body.email, 120, "Email") : "";
  return finishInstantMemberClaim(m, email);
};

// Sign in or join directly using a short organizer-issued Secret Code (e.g. "SNOW-4829").
// Works for first-time joiners (with or without email!) AND 24-hour recovery codes for joined members.
const claimSecretCode: Handler = async (body, ctx) => {
  checkCodeRateLimit(ctx.ip || "local");
  const norm = normalizeSecretCode(body.code);
  need(norm.length >= 6 && norm.length <= 20, 400, "Enter the secret code your organizer texted you (like SNOW-4829).");

  const [inviteHash, reloginHash] = await Promise.all([sha256(`code:${norm}`), sha256(`relogin:${norm}`)]);
  const r: any = await adminDb.query({
    invites: {
      $: { where: { hash: { $in: [inviteHash, reloginHash] } } },
      member: { user: {}, group: { exchanges: {} }, exchanges: {} },
    },
  });
  const inv = r.invites?.[0];
  need(inv && inv.member, 404, "That secret code isn't valid anymore. Ask your organizer for a fresh code.");
  need(!inv.usedAt, 409, "That secret code was already used. Ask your organizer for a new code if you need to sign in again.");

  const m = inv.member;
  if (inv.hash === reloginHash) {
    need(m.user?.id, 400, "That sign-in code is no longer valid. Ask your organizer for a fresh invite.");
    need(now() - inv.createdAt < 24 * 60 * 60 * 1000, 410, "That sign-in code expired after 24 hours. Ask your organizer for a new one.");
    const refreshToken = await adminDb.auth.createToken({ id: m.user.id });
    await adminDb.transact(tx.invites[inv.id].update({ usedAt: now() }));
    return { instant: true as const, token: refreshToken, exchangeId: latestExchangeId(m) };
  }

  need(!m.user, 409, `${m.name} already joined! Ask your organizer for a fresh secret sign-in code.`);
  const email = body.email ? str(body.email, 120, "Email") : "";
  return finishInstantMemberClaim(m, email);
};

const addExclusion: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  need(ex.status !== "drawn", 400, "Names are already drawn, so the rules are locked.");
  const from = idOf(body.from, "person"),
    to = idOf(body.to, "person");
  need(from !== to, 400, "Pick two different people.");
  const drawMembers = (ex.participants ?? []).filter((m: any) => !m.wishlistOnly);
  const drawIds = drawMembers.map((m: any) => m.id as string);
  const ids = new Set(drawIds);
  need(ids.has(from) && ids.has(to), 400, "Both people need to be in the Secret Santa draw.");

  const rawReason = typeof body.reason === "string" ? body.reason.trim() : "";
  const reason = (RULE_REASONS as readonly string[]).includes(rawReason) ? rawReason : undefined;

  // Restrictions are strictly mutual (two-way) and visible to everyone so nobody can secretly cherry-pick or block one person.
  const existing = rulesOf(ex);
  const candidate: Rule[] = [...existing];
  const writes: any[] = [];
  const add = (a: string, b: string) => {
    if (!existing.some((r) => r.from === a && r.to === b)) {
      candidate.push({ from: a, to: b });
      writes.push(
        tx.exclusions[id()]
          .update({ ...(reason ? { reason } : {}), createdAt: now() })
          .link({ exchange: ex.id, from: a, to: b }),
      );
    }
  };
  add(from, to);
  add(to, from);
  need(writes.length, 400, "That pair is already restricted.");

  const nameOf = (mid: string) => drawMembers.find((m: any) => m.id === mid)?.name ?? "Someone";
  const fairness = checkRuleFairness(drawIds, candidate, !!ex.noSwapPairs, nameOf);
  need(fairness.ok, 400, fairness.ok ? "" : fairness.reason);

  await adminDb.transact(writes);
  return {};
};

const removeExclusion: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  need(ex.status !== "drawn", 400, "Names are already drawn, so the rules are locked.");

  let aId: string | null = null;
  let bId: string | null = null;
  let eid: string | null = null;
  if (body.from && body.to) {
    aId = idOf(body.from, "person");
    bId = idOf(body.to, "person");
  } else {
    eid = idOf(body.exclusionId, "rule");
    const target = (ex.exclusions ?? []).find((e: any) => e.id === eid);
    need(target, 404, "That rule is already gone.");
    aId = target.from?.id ?? null;
    bId = target.to?.id ?? null;
  }

  // Delete both directions of a mutual pair atomically so no one-way rule is left behind.
  const toDelete = (ex.exclusions ?? []).filter(
    (e: any) =>
      (eid && e.id === eid) ||
      (aId &&
        bId &&
        ((e.from?.id === aId && e.to?.id === bId) || (e.from?.id === bId && e.to?.id === aId))),
  );
  need(toDelete.length, 404, "That rule is already gone.");
  await adminDb.transact(toDelete.map((e: any) => tx.exclusions[e.id].delete()));
  return {};
};

const updateSettings: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  const patch: any = {};
  if (body.budget !== undefined) patch.budgetCents = cents(body.budget, "Budget");
  if (body.title !== undefined) {
    const t = str(body.title, 80, "Title");
    need(t, 400, "Enter a title.");
    patch.title = t;
  }
  if (body.mode !== undefined) {
    const m = body.mode === "wishlist-only" ? "wishlist-only" : "secret-santa";
    if (m === "wishlist-only") need(ex.status !== "drawn", 400, "Names are already drawn for this Secret Santa.");
    patch.mode = m;
  }
  for (const k of ["noSwapPairs", "avoidLastYear"] as const) {
    if (body[k] !== undefined) {
      need(ex.status !== "drawn", 400, "Names are already drawn, so the rules are locked.");
      patch[k] = !!body[k];
    }
  }
  await adminDb.transact(tx.exchanges[ex.id].update(patch));
  return {};
};

const draw: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  need(ex.status !== "drawn", 409, "Names were already drawn.");
  // Wishlist-only profiles (young kids / managed wishlists) stay in Family Lists and skip the Secret Santa ring.
  const ids: string[] = (ex.participants ?? []).filter((m: any) => !m.wishlistOnly).map((m: any) => m.id);

  let avoid: Rule[] = [];
  if (ex.avoidLastYear) {
    const r: any = await adminDb.query({
      exchanges: { $: { where: { "group.id": ex.group.id, year: ex.year - 1 } }, assignments: { giver: {}, recipient: {} } },
    });
    avoid = (r.exchanges?.[0]?.assignments ?? [])
      .filter((a: any) => a.giver && a.recipient)
      .map((a: any) => ({ from: a.giver.id, to: a.recipient.id }));
  }
  const res = runDraw(ids, { exclusions: rulesOf(ex), noSwapPairs: ex.noSwapPairs, avoid });
  if (!res.ok) {
    if (res.reason.startsWith("NOBODY:")) {
      const who = (ex.participants ?? []).find((m: any) => m.id === res.reason.slice(7))?.name ?? "Someone";
      throw new ApiError(400, `${who} is blocked from everyone. Remove one of ${who}'s rules.`);
    }
    throw new ApiError(400, res.reason);
  }
  const t = now();
  try {
    await adminDb.transact([
      ...res.pairs.map((p) =>
        tx.assignments[id()]
          .update({ slot: `${ex.id}:${p.giver}`, createdAt: t })
          .link({ exchange: ex.id, giver: p.giver, recipient: p.recipient }),
      ),
      tx.exchanges[ex.id].update({ status: "drawn", drawnAt: t }),
    ]);
  } catch (e: any) {
    // The unique slot means a double-click can never create two draws.
    if (/unique|already exists/i.test(String(e?.message ?? e?.body?.message ?? ""))) throw new ApiError(409, "Names were already drawn.");
    throw e;
  }
  return { avoidedLastYear: res.avoidedLastYear, hadLastYear: avoid.length > 0 };
};

const resetDraw: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  need(ex.status === "drawn", 400, "Names haven't been drawn yet.");
  const r: any = await adminDb.query({
    assignments: { $: { where: { "exchange.id": ex.id } } },
    secretQuestions: { $: { where: { "exchange.id": ex.id } } },
  });
  const writes: any[] = [
    ...(r.assignments ?? []).map((a: any) => tx.assignments[a.id].delete()),
    ...(r.secretQuestions ?? []).map((q: any) => tx.secretQuestions[q.id].delete()),
    tx.exchanges[ex.id].update({
      status: "open",
      drawnAt: null as any,
      sealOpen: false,
      sealOpenedAt: null as any,
      sealOpenedBy: null as any,
    }),
  ];
  await adminDb.transact(writes);
  return {};
};

const openSeal: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const u = requireAdmin(ex, ctx);
  need(ex.status === "drawn", 400, "There's nothing sealed yet. Names haven't been drawn.");
  if (ex.sealOpen) return {};
  const me = myGroupMember(ex.group, u.id);
  await adminDb.transact(tx.exchanges[ex.id].update({ sealOpen: true, sealOpenedAt: now(), sealOpenedBy: me?.name ?? "The organizer" }));
  return {};
};

const markRevealed: Handler = async (body, ctx) => {
  const u = requireUser(ctx);
  const aid = idOf(body.assignmentId, "match");
  const r: any = await adminDb.query({ assignments: { $: { where: { id: aid } }, giver: { user: {} } } });
  const a = r.assignments?.[0];
  need(a && a.giver?.user?.id === u.id, 404, "That match isn't yours.");
  if (!a.revealedAt) await adminDb.transact(tx.assignments[aid].update({ revealedAt: now(), changedAt: null as any }));
  return {};
};

// Lets an organizer or parent hand their phone to a kid/member who has NO email sign-in
// so that person can open their own Secret Santa envelope without breaking the seal for anyone else.
const revealNoEmailMatch: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const me = requireParticipant(ex, ctx);
  need(ex.status === "drawn", 400, "Names haven't been drawn yet.");
  const mid = idOf(body.memberId, "person");
  const target = (ex.participants ?? []).find((p: any) => p.id === mid);
  need(target, 404, "That person isn't in this exchange.");
  need(!target.user, 403, `${target.name} has their own email sign-in, so only they can open their envelope.`);
  need(
    isAdmin(ex, ctx.user!.id) || target.managedByMemberId === me.id,
    403,
    "Only the organizer or the parent managing this profile can open their pass-the-phone reveal.",
  );
  const a = (ex.assignments ?? []).find((x: any) => x.giver?.id === target.id);
  need(a && a.recipient, 404, `${target.name} isn't part of the Secret Santa draw.`);
  const recip = (ex.participants ?? []).find((p: any) => p.id === a.recipient.id) ?? a.recipient;
  if (!a.revealedAt) {
    await adminDb.transact(tx.assignments[a.id].update({ revealedAt: now(), changedAt: null as any }));
  }
  return {
    giverName: target.name,
    recipientId: recip.id,
    recipientName: recip.name,
    budgetCents: ex.budgetCents ?? null,
  };
};

function resolveOwner(ex: any, ctx: Ctx, targetMemberId?: unknown) {
  const me = requireParticipant(ex, ctx);
  if (!targetMemberId || targetMemberId === me.id) return me;
  const tid = idOf(targetMemberId, "person");
  const target = (ex.participants ?? []).find((p: any) => p.id === tid);
  need(
    target && !target.user && (target.managedByMemberId || target.wishlistOnly),
    403,
    "You can only manage your own list or a no-email / kid wishlist.",
  );
  need(isAdmin(ex, ctx.user!.id) || target.managedByMemberId === me.id, 403, "You don't manage that wishlist.");
  return target;
}

const saveNotes: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const owner = resolveOwner(ex, ctx, body.targetMemberId);
  const notes = longStr(body.notes, MAX_NOTES, "Notes");
  await adminDb.transact(tx.members[owner.id].update({ notes }));
  return {};
};

const AVATARS = ["reindeer", "snowman", "gingerbread", "penguin", "elf", "santa", "tree", "ornament", "polarbear", "star"];
const setAvatar: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const owner = resolveOwner(ex, ctx, body.targetMemberId);
  const avatar = str(body.avatar, 20, "Character");
  need(AVATARS.includes(avatar), 400, "Pick one of the characters.");
  await adminDb.transact(tx.members[owner.id].update({ avatar }));
  return {};
};

function giftImageValue(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string") throw new ApiError(400, "Invalid image link.");
  const s = v.trim();
  if (!s) return null;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    need(s.length <= 240_000, 400, "That uploaded photo is too large. Try a smaller image.");
    return s;
  }
  const u = httpsUrl(s, "Image link");
  if (u) need(u.startsWith("https://"), 400, "Image links need to start with https://");
  return u;
}

function giftFields(body: any) {
  const title = str(body.title, 140, "Gift name");
  need(title, 400, "Give the gift a name.");
  const url = httpsUrl(body.url);
  const imageUrl = giftImageValue(body.imageUrl);
  return {
    title,
    url: url ?? null,
    priceCents: centsInt(body.priceCents),
    store: str(body.store, 60, "Store") || (url ? storeFromUrl(url) : null) || null,
    size: str(body.size, 40, "Size") || null,
    color: str(body.color, 40, "Color") || null,
    imageUrl: imageUrl ?? null,
    note: longStr(body.note, 400, "Note") || null,
    ...(body.starred !== undefined ? { starred: !!body.starred } : {}),
  };
}

const saveGift: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const owner = resolveOwner(ex, ctx, body.targetMemberId);
  const fields = giftFields(body);
  if (body.giftId) {
    const gid = idOf(body.giftId, "gift");
    const r: any = await adminDb.query({ gifts: { $: { where: { id: gid } }, owner: {}, claim: { buyerRow: {} } } });
    const g = r.gifts?.[0];
    need(g && g.owner?.id === owner.id, 404, "That gift isn't on this list.");
    const writes: any[] = [tx.gifts[gid].update(fields)];
    const row = g.claim?.buyerRow;
    if (row) writes.push(tx.claimBuyers[row.id].update({ giftTitle: fields.title }));
    await adminDb.transact(writes);
    return { giftId: gid };
  }
  const count: any = await adminDb.query({ gifts: { $: { where: { "exchange.id": ex.id, "owner.id": owner.id } } } });
  need((count.gifts ?? []).length < MAX_GIFTS, 400, `Lists can hold up to ${MAX_GIFTS} items.`);
  const gid = id();
  await adminDb.transact(tx.gifts[gid].update({ ...fields, createdAt: now() }).link({ exchange: ex.id, owner: owner.id }));
  return { giftId: gid };
};

const toggleGiftStar: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const owner = resolveOwner(ex, ctx, body.targetMemberId);
  const gid = idOf(body.giftId, "gift");
  const r: any = await adminDb.query({ gifts: { $: { where: { id: gid } }, owner: {} } });
  const g = r.gifts?.[0];
  need(g && g.owner?.id === owner.id, 404, "That gift isn't on this list.");
  await adminDb.transact(tx.gifts[gid].update({ starred: !g.starred }));
  return { starred: !g.starred };
};

const deleteGift: Handler = async (body, ctx) => {
  const u = requireUser(ctx);
  const gid = idOf(body.giftId, "gift");
  const r: any = await adminDb.query({
    gifts: {
      $: { where: { id: gid } },
      exchange: { group: { admins: {} }, participants: { user: {} } },
      owner: { user: {} },
      claim: { buyerRow: {} },
    },
  });
  const g = r.gifts?.[0];
  need(g, 404, "That gift is already gone.");
  const me = (g.exchange?.participants ?? []).find((p: any) => p.user?.id === u.id);
  const isOwner = g.owner?.user?.id === u.id;
  const isKidManager =
    !g.owner?.user &&
    (g.owner?.managedByMemberId || g.owner?.wishlistOnly) &&
    (isAdmin(g.exchange, u.id) || (me && g.owner?.managedByMemberId === me.id));
  need(isOwner || isKidManager, 403, "You can only remove gifts from your own list.");
  const writes: any[] = [];
  const row = g.claim?.buyerRow;
  // The shopper keeps a record so their budget still adds up.
  if (row) writes.push(tx.claimBuyers[row.id].update({ status: row.status === "purchased" ? "purchased-removed" : "removed" }));
  if (g.claim) writes.push(tx.claims[g.claim.id].delete());
  writes.push(tx.gifts[gid].delete());
  await adminDb.transact(writes);
  return {};
};

const importGifts: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const owner = resolveOwner(ex, ctx, body.targetMemberId);
  need(Array.isArray(body.gifts), 400, "Nothing to import.");
  need(JSON.stringify(body.gifts).length < MAX_IMPORT * 3, 400, "That list is too big to import at once.");
  const rows = body.gifts.map((g: any, i: number) => {
    try {
      return giftFields(g);
    } catch (e: any) {
      throw new ApiError(400, `Row ${i + 1}: ${e.message}`);
    }
  });
  const count: any = await adminDb.query({ gifts: { $: { where: { "exchange.id": ex.id, "owner.id": owner.id } } } });
  const have = (count.gifts ?? []).length;
  need(have + rows.length <= MAX_GIFTS, 400, `Lists can hold up to ${MAX_GIFTS} items. You have room for ${MAX_GIFTS - have} more.`);
  const t = now();
  const writes: any[] = rows.map((f: any, i: number) =>
    tx.gifts[id()].update({ ...f, createdAt: t + i }).link({ exchange: ex.id, owner: owner.id }),
  );
  if (typeof body.avoid === "string" && body.avoid.trim()) {
    const merged = [owner.notes, body.avoid.trim()].filter(Boolean).join("\n");
    writes.push(tx.members[owner.id].update({ notes: longStr(merged.slice(0, MAX_NOTES), MAX_NOTES, "Notes") }));
  }
  if (writes.length) await adminDb.transact(writes);
  return { added: rows.length };
};

const shop: Handler = async (body, ctx) => {
  const u = requireUser(ctx);
  const gid = idOf(body.giftId, "gift");
  const action = String(body.action);
  need(["reserve", "purchase", "release", "price", "stage"].includes(action), 400, "Unknown shopping action.");
  const r: any = await adminDb.query({
    gifts: {
      $: { where: { id: gid } },
      owner: { user: {} },
      exchange: { participants: { user: {} } },
      claim: { buyerRow: { buyer: { user: {} } } },
    },
  });
  const g = r.gifts?.[0];
  need(g, 404, "That gift was removed from their list.");
  const ex = g.exchange;
  const me = (ex?.participants ?? []).find((m: any) => m.user?.id === u.id);
  need(me, 403, "You're not part of this exchange.");
  need(g.owner?.id !== me.id, 400, "That's your own list. Your family takes care of this part.");

  const claim = g.claim;
  const row = claim?.buyerRow;
  const mine = row && row.buyer?.id === me.id;
  if (claim && !mine) {
    throw new ApiError(409, claim.status === "purchased" ? "Someone already bought this one." : "Someone already has this one reserved.");
  }
  const t = now();
  const price = body.priceCents !== undefined ? centsInt(body.priceCents, "Price paid") : undefined;

  if (action === "release") {
    if (!claim) return {};
    await adminDb.transact([tx.claims[claim.id].delete(), ...(row ? [tx.claimBuyers[row.id].delete()] : [])]);
    return {};
  }
  if (action === "price") {
    need(row, 400, "Reserve this gift first.");
    await adminDb.transact(tx.claimBuyers[row.id].update({ priceCents: price ?? null, updatedAt: t }));
    return {};
  }
  if (action === "stage") {
    need(row, 400, "Reserve this gift first.");
    const stage = String(body.stage ?? "");
    need(["reserved", "ordered", "arrived", "wrapped"].includes(stage), 400, "Unknown shopping stage.");
    const nextStatus = stage === "reserved" ? "reserved" : "purchased";
    await adminDb.transact([
      tx.claims[claim.id].update({ status: nextStatus, updatedAt: t }),
      tx.claimBuyers[row.id].update({ status: nextStatus, stage, updatedAt: t }),
    ]);
    return {};
  }
  const status = action === "purchase" ? "purchased" : "reserved";
  const defaultStage = action === "purchase" ? "ordered" : "reserved";
  if (claim) {
    await adminDb.transact([
      tx.claims[claim.id].update({ status, updatedAt: t }),
      tx.claimBuyers[row.id].update({
        status,
        stage: row.stage && status === "purchased" && row.stage !== "reserved" ? row.stage : defaultStage,
        updatedAt: t,
        ...(price !== undefined ? { priceCents: price } : {}),
      }),
    ]);
    return {};
  }
  const cid = id();
  const buyerNameForOthers = ex.mode === "wishlist-only" ? me.name : undefined;
  try {
    await adminDb.transact([
      tx.claims[cid]
        .update({ giftSlot: gid, status, buyerName: buyerNameForOthers, updatedAt: t })
        .link({ gift: gid, exchange: ex.id }),
      tx.claimBuyers[id()]
        .update({
          status,
          stage: defaultStage,
          giftTitle: g.title,
          giftId: gid,
          recipientName: g.owner?.name ?? "",
          recipientId: g.owner?.id ?? "",
          priceCents: price ?? g.priceCents ?? null,
          updatedAt: t,
        })
        .link({ claim: cid, buyer: me.id, exchange: ex.id }),
    ]);
  } catch (e: any) {
    if (/unique|already/i.test(String(e?.message ?? e?.body?.message ?? ""))) throw new ApiError(409, "Someone grabbed this one a moment ago.");
    throw e;
  }
  return {};
};

const clearShoppingRow: Handler = async (body, ctx) => {
  const u = requireUser(ctx);
  const rid = idOf(body.rowId, "row");
  const r: any = await adminDb.query({ claimBuyers: { $: { where: { id: rid } }, buyer: { user: {} }, claim: {} } });
  const row = r.claimBuyers?.[0];
  need(row && row.buyer?.user?.id === u.id, 404, "That item isn't on your shopping list.");
  await adminDb.transact([...(row.claim ? [tx.claims[row.claim.id].delete()] : []), tx.claimBuyers[rid].delete()]);
  return {};
};

const previewHits = new Map<string, number[]>();
function checkPreviewRateLimit(key: string): boolean {
  const t = Date.now();
  const list = (previewHits.get(key) ?? []).filter((ts) => t - ts < 60_000);
  if (list.length >= 90) return false;
  list.push(t);
  previewHits.set(key, list);
  return true;
}

const preview: Handler = async (body, ctx) => {
  const key = ctx.user?.id ?? ctx.ip ?? "anon";
  need(checkPreviewRateLimit(key), 429, "Slow down a moment and try again.");
  const url = httpsUrl(body.url);
  need(url, 400, "Paste a link first.");
  return await fetchPreview(url!);
};

const newYear: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.fromExchangeId, "exchange"));
  requireAdmin(ex, ctx);
  const year = Number(body.year);
  need(Number.isInteger(year) && year > ex.year && year <= ex.year + 5, 400, "Pick a later year.");
  const r: any = await adminDb.query({ exchanges: { $: { where: { "group.id": ex.group.id, year } } } });
  need(!(r.exchanges ?? []).length, 409, `There's already a Christmas ${year} for this group.`);
  const keep: string[] = Array.isArray(body.memberIds)
    ? body.memberIds.filter((x: unknown) => (ex.participants ?? []).some((m: any) => m.id === x))
    : (ex.participants ?? []).map((m: any) => m.id);
  const organizer = myGroupMember(ex.group, ctx.user!.id);
  if (organizer && !keep.includes(organizer.id)) keep.push(organizer.id);
  const xid = id(),
    t = now();
  const writes: any[] = [
    tx.exchanges[xid]
      .update({
        year,
        title: ex.title.replace(String(ex.year), String(year)),
        budgetCents: ex.budgetCents ?? undefined,
        status: "open",
        noSwapPairs: ex.noSwapPairs ?? true,
        avoidLastYear: true,
        createdAt: t,
      })
      .link({ group: ex.group.id, participants: keep }),
  ];
  if (body.copyRules !== false) {
    for (const rule of rulesOf(ex)) {
      if (keep.includes(rule.from) && keep.includes(rule.to))
        writes.push(tx.exclusions[id()].update({ createdAt: t }).link({ exchange: xid, from: rule.from, to: rule.to }));
    }
  }
  await adminDb.transact(writes);
  return { exchangeId: xid };
};

const copyLastYearGifts: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const me = requireParticipant(ex, ctx);
  const r: any = await adminDb.query({
    gifts: { $: { where: { "owner.id": me.id, "exchange.group.id": ex.group.id } }, exchange: {} },
  });
  const all = r.gifts ?? [];
  const prevYear = Math.max(...all.filter((g: any) => g.exchange && g.exchange.year < ex.year).map((g: any) => g.exchange.year), -1);
  need(prevYear > 0, 400, "There's no earlier list to bring over.");
  const have = all.filter((g: any) => g.exchange?.id === ex.id);
  const titles = new Set(have.map((g: any) => g.title.toLowerCase()));
  const src = all.filter((g: any) => g.exchange?.year === prevYear && !titles.has(g.title.toLowerCase()));
  const room = MAX_GIFTS - have.length;
  const t = now();
  const chosen = src.slice(0, room);
  if (chosen.length)
    await adminDb.transact(
      chosen.map((g: any, i: number) =>
        tx.gifts[id()]
          .update({
            title: g.title,
            url: g.url ?? null,
            priceCents: g.priceCents ?? null,
            store: g.store ?? null,
            size: g.size ?? null,
            color: g.color ?? null,
            imageUrl: g.imageUrl ?? null,
            note: g.note ?? null,
            createdAt: t + i,
          })
          .link({ exchange: ex.id, owner: me.id }),
      ),
    );
  return { added: chosen.length, year: prevYear };
};

const backup: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  requireAdmin(ex, ctx);
  const r: any = await adminDb.query({
    groups: {
      $: { where: { id: ex.group.id } },
      members: {},
      exchanges: {
        participants: {},
        exclusions: { from: {}, to: {} },
        gifts: { owner: {}, claim: {} },
        assignments: { giver: {}, recipient: {} },
      },
    },
  });
  const g = r.groups[0];
  const nameOf = new Map<string, string>((g.members ?? []).map((m: any) => [m.id, m.name]));
  return {
    app: "Sealed Santa",
    exportedAt: new Date().toISOString(),
    note: "Who-drew-whom is only included for years where the organizer opened the sealed match list. Who bought what is never included.",
    group: { name: g.name },
    people: (g.members ?? []).map((m: any) => ({
      name: m.name,
      email: m.email ?? null,
      role: m.role,
      joined: m.joinedAt ? new Date(m.joinedAt).toISOString() : null,
      notes: m.notes ?? "",
    })),
    christmases: (g.exchanges ?? [])
      .sort((a: any, b: any) => a.year - b.year)
      .map((x: any) => ({
        year: x.year,
        title: x.title,
        budget: x.budgetCents != null ? x.budgetCents / 100 : null,
        status: x.status,
        drawnAt: x.drawnAt ? new Date(x.drawnAt).toISOString() : null,
        people: (x.participants ?? []).map((m: any) => m.name),
        rules: (x.exclusions ?? []).map((e: any) => ({ giver: nameOf.get(e.from?.id), cannotDraw: nameOf.get(e.to?.id) })),
        matches: x.sealOpen
          ? (x.assignments ?? []).map((a: any) => ({ giver: nameOf.get(a.giver?.id), shopsFor: nameOf.get(a.recipient?.id) }))
          : "sealed",
        wishlists: (x.participants ?? []).map((m: any) => ({
          person: m.name,
          gifts: (x.gifts ?? [])
            .filter((gift: any) => gift.owner?.id === m.id)
            .sort((a: any, b: any) => a.createdAt - b.createdAt)
            .map((gift: any) => ({
              title: gift.title,
              link: gift.url ?? null,
              price: gift.priceCents != null ? gift.priceCents / 100 : null,
              store: gift.store ?? null,
              size: gift.size ?? null,
              color: gift.color ?? null,
              note: gift.note ?? null,
              covered: gift.claim ? gift.claim.status : null,
            })),
        })),
      })),
  };
};

const aiParseList: Handler = async (body, ctx) => {
  const u = requireUser(ctx);
  need(checkAiRateLimit(u.id), 429, "Easy there, give the AI helper a minute and try again.");
  const text = typeof body.text === "string" ? body.text.slice(0, MAX_IMPORT) : "";
  const rawImages = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
  const images: Array<{ base64: string; mime: string }> = [];
  let totalImgChars = 0;
  for (const item of rawImages) {
    const base64 = typeof item?.base64 === "string" ? item.base64.trim() : "";
    const mime = typeof item?.mime === "string" ? item.mime.trim() : "";
    if (!base64) continue;
    need(/^image\/(jpeg|png|webp)$/i.test(mime), 400, "Choose JPG, PNG, or WebP screenshots or photos.");
    totalImgChars += base64.length;
    images.push({ base64, mime });
  }
  const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
  const imageMime = typeof body.imageMime === "string" ? body.imageMime.trim() : "";
  if (!images.length && imageBase64) {
    need(/^image\/(jpeg|png|webp)$/i.test(imageMime), 400, "Choose a JPG, PNG, or WebP image.");
    totalImgChars += imageBase64.length;
    images.push({ base64: imageBase64, mime: imageMime });
  }
  need(text.trim() || images.length > 0, 400, "Paste a list or upload a screenshot first.");
  need(totalImgChars < 8_500_000, 400, "Those photos are a bit too large together. Try 2 or 3 screenshots at a time.");
  try {
    return await aiParseWishlist({ text, images });
  } catch (e: any) {
    if (e?.message === "NO_AI_KEY") {
      throw new ApiError(503, "AI reading isn't turned on yet (add GEMINI_API_KEY to .env.local).");
    }
    console.error("[aiParseList]", e);
    throw new ApiError(502, "Couldn't read that list right now. Please try again in a moment.");
  }
};

const askSecretQuestion: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const me = requireParticipant(ex, ctx);
  need(ex.status === "drawn", 400, "Wait until names are drawn to send an anonymous note.");
  const myAssign = pairsOf(ex).find((p) => p.giver === me.id);
  need(myAssign, 400, "You don't have a Secret Santa match in this exchange.");
  const question = str(body.question, 240, "Question");
  need(question.length >= 3, 400, "Write a short question for your match.");
  const existing: any = await adminDb.query({
    secretQuestions: { $: { where: { "exchange.id": ex.id, "recipient.id": myAssign.recipient } } },
  });
  need((existing.secretQuestions ?? []).length < 10, 400, "You've reached the 10-question limit for this year.");
  const qid = id();
  await adminDb.transact(
    tx.secretQuestions[qid]
      .update({ askerUserId: ctx.user!.id, question, createdAt: now() })
      .link({ exchange: ex.id, recipient: myAssign.recipient }),
  );
  return { questionId: qid };
};

const answerSecretQuestion: Handler = async (body, ctx) => {
  const u = requireUser(ctx);
  const qid = idOf(body.questionId, "question");
  const answer = str(body.answer, 320, "Reply");
  need(answer, 400, "Type a reply first.");
  const r: any = await adminDb.query({
    secretQuestions: { $: { where: { id: qid } }, recipient: { user: {} } },
  });
  const q = r.secretQuestions?.[0];
  need(q && q.recipient?.user?.id === u.id, 404, "That question isn't yours.");
  await adminDb.transact(tx.secretQuestions[qid].update({ answer, answeredAt: now() }));
  return {};
};

const nudgeWishlist: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const me = requireParticipant(ex, ctx);
  need(ex.status === "drawn", 400, "Wait until names are drawn to nudge your match.");
  const myAssign = pairsOf(ex).find((p) => p.giver === me.id);
  need(myAssign, 400, "You don't have a match to nudge.");
  const target = (ex.participants ?? []).find((p: any) => p.id === myAssign.recipient);
  need(target, 404, "Couldn't find your match.");
  const cooldownMs = 48 * 60 * 60 * 1000;
  if (target.nudgedAt && now() - target.nudgedAt < cooldownMs) {
    throw new ApiError(429, "A gentle nudge was already sent recently. Give them a couple days!");
  }
  await adminDb.transact(tx.members[target.id].update({ nudgedAt: now() }));
  return {};
};

const aiSuggestGifts: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const me = requireParticipant(ex, ctx);
  need(checkAiRateLimit(ctx.user!.id), 429, "Easy there, give the gift helper a minute and try again.");
  const rid = idOf(body.recipientId, "person");
  const recipient = (ex.participants ?? []).find((p: any) => p.id === rid);
  need(recipient, 404, "That person isn't in this year's exchange.");
  need(recipient.id !== me.id, 400, "Use Paste a list on My List to add ideas for yourself.");
  const hint = str(body.hint, 200, "Hint");

  const r: any = await adminDb.query({
    gifts: { $: { where: { "exchange.id": ex.id, "owner.id": rid } } },
  });
  const existingGifts = (r.gifts ?? []).map((g: any) => ({
    title: String(g.title || ""),
    store: g.store ?? null,
    priceCents: g.priceCents ?? null,
  }));

  try {
    const ideas = await aiSuggestGiftIdeas({
      recipientName: recipient.name,
      budgetCents: ex.budgetCents ?? null,
      existingGifts,
      notes: recipient.notes ?? "",
      hint,
    });
    return { ideas };
  } catch (e: any) {
    if (e?.message === "NO_AI_KEY") {
      throw new ApiError(503, "Gift suggestions aren't turned on yet (add GEMINI_API_KEY to .env.local).");
    }
    console.error("[aiSuggestGifts]", e);
    throw new ApiError(502, "Couldn't brainstorm ideas right now. Please try again in a moment.");
  }
};

const findDeals: Handler = async (body, ctx) => {
  const rateKey = ctx.user ? `deal:u:${ctx.user.id}` : `deal:ip:${ctx.ip || "local"}`;
  const maxCalls = ctx.user ? 25 : 8;
  need(checkAiRateLimit(rateKey, maxCalls), 429, "Easy there — wait a few minutes before checking more deals.");

  const title = str(body.title, 140, "Gift name");
  need(title, 400, "Missing gift name to search.");
  const store = str(body.store, 60, "Store") || null;
  const size = str(body.size, 40, "Size") || null;
  const color = str(body.color, 40, "Color") || null;
  const priceCents = centsInt(body.priceCents);

  try {
    const res = await aiFindDeals({ title, priceCents, store, size, color });
    return res;
  } catch (e: any) {
    if (e?.message === "NO_AI_KEY") {
      throw new ApiError(503, "Deal finder isn't turned on yet (add GEMINI_API_KEY).");
    }
    console.error("[findDeals]", e);
    throw new ApiError(502, "Couldn't check store prices right now. Please try again in a moment.");
  }
};

const postGiftChat: Handler = async (body, ctx) => {
  const ex = await loadExchange(idOf(body.exchangeId, "exchange"));
  const me = requireParticipant(ex, ctx);
  const recipientId = idOf(body.recipientId, "person");
  const recipient = (ex.participants ?? []).find((p: any) => p.id === recipientId);
  need(recipient, 404, "That person isn't in this exchange.");
  need(recipient.id !== me.id, 400, "You can't peek at or post in your own gift chat.");
  const text = str(body.body, 400, "Message");
  need(text, 400, "Write a message first.");
  await adminDb.transact(
    tx.giftChats[id()]
      .update({
        authorId: me.id,
        authorName: me.name,
        authorAvatar: me.avatar ?? undefined,
        body: text,
        createdAt: now(),
      })
      .link({ exchange: ex.id, recipient: recipientId }),
  );
  return {};
};

// Local testing only: never active in production builds.
const devLogin: Handler = async (body) => {
  need(process.env.NODE_ENV === "development" && process.env.MM_DEV_LOGIN === "1", 404, "Unknown action.");
  const email = str(body.email, 120, "Email").toLowerCase();
  need(/@example\.com$/.test(email), 400, "Dev login only works for @example.com test accounts.");
  return { token: await adminDb.auth.createToken({ email }) };
};

export const handlers: Record<string, { handler: Handler; auth: boolean }> = {
  devLogin: { handler: devLogin, auth: false },
  createGroup: { handler: createGroup, auth: true },
  addMember: { handler: addMember, auth: true },
  addMembersBulk: { handler: addMembersBulk, auth: true },
  updateMember: { handler: updateMember, auth: true },
  removeMember: { handler: removeMember, auth: true },
  createInvite: { handler: createInvite, auth: true },
  createSignInCode: { handler: createSignInCode, auth: true },
  resetLogin: { handler: resetLogin, auth: true },
  inviteInfo: { handler: inviteInfo, auth: false },
  claimInvite: { handler: claimInvite, auth: true },
  instantClaimInvite: { handler: instantClaimInvite, auth: false },
  claimSecretCode: { handler: claimSecretCode, auth: false },
  addExclusion: { handler: addExclusion, auth: true },
  removeExclusion: { handler: removeExclusion, auth: true },
  updateSettings: { handler: updateSettings, auth: true },
  draw: { handler: draw, auth: true },
  resetDraw: { handler: resetDraw, auth: true },
  openSeal: { handler: openSeal, auth: true },
  markRevealed: { handler: markRevealed, auth: true },
  revealNoEmailMatch: { handler: revealNoEmailMatch, auth: true },
  saveNotes: { handler: saveNotes, auth: true },
  setAvatar: { handler: setAvatar, auth: true },
  saveGift: { handler: saveGift, auth: true },
  toggleGiftStar: { handler: toggleGiftStar, auth: true },
  deleteGift: { handler: deleteGift, auth: true },
  importGifts: { handler: importGifts, auth: true },
  shop: { handler: shop, auth: true },
  clearShoppingRow: { handler: clearShoppingRow, auth: true },
  preview: { handler: preview, auth: false },
  newYear: { handler: newYear, auth: true },
  copyLastYearGifts: { handler: copyLastYearGifts, auth: true },
  backup: { handler: backup, auth: true },
  aiParseList: { handler: aiParseList, auth: true },
  aiSuggestGifts: { handler: aiSuggestGifts, auth: true },
  findDeals: { handler: findDeals, auth: false },
  askSecretQuestion: { handler: askSecretQuestion, auth: true },
  answerSecretQuestion: { handler: answerSecretQuestion, auth: true },
  nudgeWishlist: { handler: nudgeWishlist, auth: true },
  postGiftChat: { handler: postGiftChat, auth: true },
};
