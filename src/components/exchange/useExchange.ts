"use client";

import { db } from "@/lib/db";
import { CHARACTERS } from "@/components/avatars";

export function useExchange(exchangeId: string, userId: string) {
  const q = db.useQuery({
    exchanges: {
      $: { where: { id: exchangeId } },
      group: { admins: {}, members: { user: {} }, exchanges: {} },
      participants: { user: {} },
      exclusions: { from: {}, to: {} },
      assignments: { giver: {}, recipient: {} },
    },
    gifts: { $: { where: { "exchange.id": exchangeId } }, owner: {}, claim: {} },
    claimBuyers: { $: { where: { "exchange.id": exchangeId } }, claim: {} },
    secretQuestions: { $: { where: { "exchange.id": exchangeId } }, recipient: {} },
    giftChats: { $: { where: { "exchange.id": exchangeId } }, recipient: {} },
    members: { $: { where: { "user.id": userId } }, group: { exchanges: {} }, exchanges: {} },
  });

  const ex = q.data?.exchanges?.[0];
  if (!ex) return { isLoading: q.isLoading, error: q.error, model: null };

  const group = ex.group!;
  const isAdmin = (group?.admins ?? []).some((a) => a.id === userId);
  // People who haven't picked a character get a different one each (in the order they were added), so
  // the family isn't a wall of the same face. Picked characters are never changed.
  const taken = new Set((ex.participants ?? []).map((p) => p.avatar).filter(Boolean));
  const spare = CHARACTERS.map((c) => c.key).filter((k) => !taken.has(k));
  const pool = spare.length ? spare : CHARACTERS.map((c) => c.key);
  let next = 0;
  const people = (ex.participants ?? [])
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
    .map((p) => (p.avatar ? p : { ...p, avatar: pool[next++ % pool.length] as string }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const me = people.find((p) => p.user?.id === userId) ?? null;
  const meInGroup = (group?.members ?? []).find((m) => m.user?.id === userId) ?? null;
  const assignments = ex.assignments ?? [];
  const myAssignment = me ? assignments.find((a) => a.giver?.id === me.id) ?? null : null;
  const myMatch = myAssignment?.recipient ? people.find((p) => p.id === myAssignment.recipient!.id) ?? myAssignment.recipient : null;
  const gifts = (q.data?.gifts ?? []).slice().sort((a, b) => a.createdAt - b.createdAt);
  const giftsByOwner = new Map<string, typeof gifts>();
  for (const g of gifts) {
    const o = g.owner?.id;
    if (!o) continue;
    if (!giftsByOwner.has(o)) giftsByOwner.set(o, []);
    giftsByOwner.get(o)!.push(g);
  }
  const myRows = (q.data?.claimBuyers ?? []).slice().sort((a, b) => b.updatedAt - a.updatedAt);
  const myClaimIds = new Set(myRows.map((r) => r.claim?.id).filter(Boolean) as string[]);
  const years = (group?.exchanges ?? []).slice().sort((a, b) => b.year - a.year);
  const organizers = (group?.members ?? []).filter((m) => m.role === "organizer");
  const allQuestions = (q.data?.secretQuestions ?? []).slice().sort((a, b) => a.createdAt - b.createdAt);
  const questionsForMe = me ? allQuestions.filter((sq) => sq.recipient?.id === me.id) : [];
  const questionsFromMe = myMatch ? allQuestions.filter((sq) => sq.recipient?.id === myMatch.id && sq.askerUserId === userId) : [];
  const managedKids = me
    ? people.filter(
        (p) => !p.user && (p.managedByMemberId || p.wishlistOnly) && (isAdmin || p.managedByMemberId === me.id),
      )
    : [];
  const allChats = (q.data?.giftChats ?? []).slice().sort((a, b) => a.createdAt - b.createdAt);
  const giftChatsByRecipient = new Map<string, typeof allChats>();
  for (const ch of allChats) {
    const rid = ch.recipient?.id;
    if (!rid || rid === me?.id) continue;
    if (!giftChatsByRecipient.has(rid)) giftChatsByRecipient.set(rid, []);
    giftChatsByRecipient.get(rid)!.push(ch);
  }
  const isWishlistOnlyMode = ex.mode === "wishlist-only";
  const mySwaps = (q.data?.members ?? [])
    .filter((m) => m.group)
    .map((m) => {
      const mine = (m.exchanges ?? []).slice().sort((a, b) => b.year - a.year || b.createdAt - a.createdAt);
      const latest = mine[0] ?? (m.group!.exchanges ?? []).slice().sort((a, b) => b.year - a.year || b.createdAt - a.createdAt)[0];
      return latest
        ? {
            groupId: m.group!.id,
            groupName: m.group!.name,
            exchangeId: latest.id,
            year: latest.year,
            mode: latest.mode,
            status: latest.status,
          }
        : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => a.groupName.localeCompare(b.groupName));

  return {
    isLoading: false,
    error: q.error,
    model: {
      ex,
      group,
      isAdmin,
      isWishlistOnlyMode,
      people,
      me,
      meInGroup,
      managedKids,
      assignments,
      myAssignment,
      myMatch,
      gifts,
      giftsByOwner,
      giftChatsByRecipient,
      myRows,
      myClaimIds,
      questionsForMe,
      questionsFromMe,
      years,
      mySwaps,
      organizers,
      drawn: ex.status === "drawn",
    },
  };
}

export type Model = NonNullable<ReturnType<typeof useExchange>["model"]>;
export type Person = Model["people"][number];
export type GiftT = Model["gifts"][number];
export type Row = Model["myRows"][number];
