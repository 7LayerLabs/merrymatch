"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  BellRing,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Gift,
  MailQuestion,
  MessageCircle,
  NotebookPen,
  PartyPopper,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { checkRuleFairness, runDraw, type GroupedRule, type Rule } from "@/lib/draw";
import { firstName, formatMoney, MAX_GIFTS, MAX_NOTES, parseMoney } from "@/lib/format";
import { parseList, storeFromUrl } from "@/lib/parseList";
import { playPop, primeAudio, setSoundOn, soundOn, subscribeSound } from "@/lib/sound";
import { Logo, Snow, Starburst } from "../art";
import { Character, CHARACTERS, characterFor } from "../avatars";
import { EnvelopeReveal } from "../Envelope";
import { SparkleBurst } from "../motion/CameraRig";
import { DrawCeremony } from "../motion/DrawCeremony";
import { NorthPoleWaitingScene, PolarAuroraSky } from "../motion/NorthPoleScenes";
import {
  GiftCard,
  GiftForm,
  GiftSortControl,
  ImportDialog,
  OverBudgetSummaryBanner,
  sortGifts,
  Thumb,
  type ClaimView,
  type DealOption,
  type GiftSort,
  type ImportedGiftPayload,
  type SavedGiftDraft,
} from "../exchange/gifts";
import { PassPhonePartyModal } from "../exchange/PassPhonePartyModal";
import { PrintTagsModal, type PrintableTag } from "../exchange/PrintTagsModal";
import { PublicRulesCard, RestrictionsManager, type RestrictionEdge } from "../exchange/RestrictionsManager";
import { SecretGiftChat, type GiftChatMessage } from "../exchange/SecretGiftChat";
import { SetupWizardModal, type WizardNewMember } from "../exchange/SetupWizardModal";
import type { GiftT } from "../exchange/useExchange";
import { Avatar, Button, CandyBar, Empty, Pill, useToast } from "../ui";

type DemoPerson = {
  id: string;
  name: string;
  avatar: string;
  role: "organizer" | "member";
  notes: string;
  wishlistOnly?: boolean;
  managedByMemberId?: string;
  nudgedAt?: number | null;
};

type DemoGift = {
  id: string;
  ownerId: string;
  title: string;
  url: string | null;
  priceCents: number | null;
  store: string | null;
  size: string | null;
  color: string | null;
  imageUrl: string | null;
  note: string | null;
  starred: boolean;
  createdAt: number;
};

type ShopStage = "reserved" | "ordered" | "arrived" | "wrapped";

type DemoClaim = {
  id: string;
  giftId: string;
  buyerId: string;
  recipientId: string;
  status: "reserved" | "purchased";
  stage: ShopStage;
  priceCents: number | null;
};

type DemoQuestion = {
  id: string;
  recipientId: string;
  askerId: string;
  question: string;
  answer: string | null;
  createdAt: number;
};

type DemoRule = {
  id: string;
  from: string;
  to: string;
  bothWays: boolean;
  reason?: string;
};

type DemoChat = GiftChatMessage & {
  recipientId: string;
};

type DemoState = {
  groupName: string;
  year: number;
  mode?: "secret-santa" | "wishlist-only";
  drawn: boolean;
  budgetCents: number | null;
  noSwapPairs: boolean;
  people: DemoPerson[];
  rules: DemoRule[];
  matches: Record<string, string>; // giverId -> receiverId
  revealed: Record<string, boolean>; // memberId -> envelope opened
  gifts: DemoGift[];
  claims: DemoClaim[];
  questions: DemoQuestion[];
  giftChats?: DemoChat[];
};

const STORAGE_KEY = "merrymatch_demo_v2";

const STAGES: Array<{ key: ShopStage; label: string }> = [
  { key: "reserved", label: "Reserved" },
  { key: "ordered", label: "Ordered" },
  { key: "arrived", label: "Arrived" },
  { key: "wrapped", label: "Wrapped" },
];

function sampleGiftsForFamily(): { gifts: DemoGift[]; notesByPerson: Record<string, string> } {
  const base = 1764000000000;
  return {
    notesByPerson: {
      sarah: "Shirt: M\nLoves: pour-over coffee, cozy throws, baking\nAvoid: heavily scented candles",
      mike: "Shirt: L\nLoves: grilling gear, golf, smart home gadgets\nAvoid: wool sweaters",
      hannah: "Shirt: S\nLoves: iced matcha, skincare, novels, running gear",
      chris: "Shirt: L\nLoves: vinyl records, espresso tools, board games",
      ben: "Hoodie: L\nLoves: video games, mechanical keyboards, sneakers",
      maya: "Shirt: M\nLoves: watercolor painting, houseplants, cozy socks",
      ruth: "Loves: gardening, crossword books, herbal tea, family photos",
      leo: "Age 8 · Shirt: Youth M\nLoves: LEGO space sets, drawing kits, soccer!",
    },
    gifts: [
      {
        id: "demo-g-sarah-1",
        ownerId: "sarah",
        title: "Fellow Carter Move Travel Mug 16 oz",
        url: "https://fellowproducts.com/products/carter-move-mug",
        priceCents: 3500,
        store: "Fellow",
        size: "16 oz",
        color: "Matte Black",
        imageUrl: null,
        note: "Fits in cupholders and never leaks.",
        starred: true,
        createdAt: base + 1,
      },
      {
        id: "demo-g-sarah-2",
        ownerId: "sarah",
        title: "Linen Apron with Pockets",
        url: "https://www.target.com/p/linen-apron",
        priceCents: 2800,
        store: "Target",
        size: "One Size",
        color: "Sage Green",
        imageUrl: null,
        note: null,
        starred: false,
        createdAt: base + 2,
      },
      {
        id: "demo-g-mike-1",
        ownerId: "mike",
        title: "ThermoPro Instant-Read Grill Thermometer",
        url: "https://www.amazon.com/dp/B01IHHLB3W",
        priceCents: 2499,
        store: "Amazon",
        size: null,
        color: "Red",
        imageUrl: null,
        note: "Great for steaks and smoking ribs.",
        starred: true,
        createdAt: base + 3,
      },
      {
        id: "demo-g-mike-2",
        ownerId: "mike",
        title: "YETI Rambler 20 oz Tumbler",
        url: "https://www.yeti.com/drinkware/rambler-20",
        priceCents: 3500,
        store: "YETI",
        size: "20 oz",
        color: "Navy",
        imageUrl: null,
        note: null,
        starred: false,
        createdAt: base + 4,
      },
      {
        id: "demo-g-hannah-1",
        ownerId: "hannah",
        title: "Stanley Quencher H2.0 Tumbler 40 oz",
        url: "https://www.stanley1913.com/products/adventure-quencher-travel-tumbler-40-oz",
        priceCents: 4500,
        store: "Stanley",
        size: "40 oz",
        color: "Rose Quartz",
        imageUrl: null,
        note: "Rose Quartz or Cream!",
        starred: true,
        createdAt: base + 5,
      },
      {
        id: "demo-g-hannah-2",
        ownerId: "hannah",
        title: "Mulberry Silk Pillowcase",
        url: "https://www.amazon.com/dp/B07P39L2N1",
        priceCents: 2900,
        store: "Amazon",
        size: "Queen",
        color: "Champagne",
        imageUrl: null,
        note: null,
        starred: false,
        createdAt: base + 6,
      },
      {
        id: "demo-g-chris-1",
        ownerId: "chris",
        title: "Wingspan Strategy Board Game",
        url: "https://www.target.com/p/wingspan-board-game",
        priceCents: 4800,
        store: "Target",
        size: null,
        color: null,
        imageUrl: null,
        note: "Would love to play this Christmas night!",
        starred: true,
        createdAt: base + 7,
      },
      {
        id: "demo-g-ben-1",
        ownerId: "ben",
        title: "Nintendo eShop $50 Gift Card",
        url: "https://www.target.com/p/nintendo-eshop",
        priceCents: 5000,
        store: "Target",
        size: null,
        color: null,
        imageUrl: null,
        note: null,
        starred: true,
        createdAt: base + 8,
      },
      {
        id: "demo-g-ben-2",
        ownerId: "ben",
        title: "Mechanical Gaming Keyboard (Over-Budget Example)",
        url: "https://www.amazon.com/dp/B09B8V1LZ3",
        priceCents: 6999,
        store: "Amazon",
        size: "TKL",
        color: "Charcoal",
        imageUrl: null,
        note: "Fine to chip in toward if over budget.",
        starred: false,
        createdAt: base + 9,
      },
      {
        id: "demo-g-maya-1",
        ownerId: "maya",
        title: "Lululemon Everywhere Belt Bag 1L",
        url: "https://shop.lululemon.com/p/bags/Everywhere-Belt-Bag",
        priceCents: 3800,
        store: "lululemon",
        size: "1L",
        color: "Black",
        imageUrl: null,
        note: null,
        starred: true,
        createdAt: base + 10,
      },
      {
        id: "demo-g-ruth-1",
        ownerId: "ruth",
        title: "LEGO Botanicals Mini Orchid",
        url: "https://www.lego.com/en-us/product/mini-orchid-10343",
        priceCents: 2999,
        store: "LEGO",
        size: null,
        color: null,
        imageUrl: null,
        note: "Looks pretty on the kitchen windowsill!",
        starred: true,
        createdAt: base + 11,
      },
      {
        id: "demo-g-leo-1",
        ownerId: "leo",
        title: "LEGO City Space Explorer Rover",
        url: "https://www.lego.com/en-us/product/space-explorer-rover-60431",
        priceCents: 3499,
        store: "LEGO",
        size: null,
        color: null,
        imageUrl: null,
        note: "Leo's #1 Christmas wish!",
        starred: true,
        createdAt: base + 12,
      },
      {
        id: "demo-g-leo-2",
        ownerId: "leo",
        title: "Deluxe 140-Piece Drawing & Art Set",
        url: "https://www.target.com/p/deluxe-art-set",
        priceCents: 2499,
        store: "Target",
        size: null,
        color: null,
        imageUrl: null,
        note: null,
        starred: false,
        createdAt: base + 13,
      },
    ],
  };
}

function createSeedState(): DemoState {
  const { gifts, notesByPerson } = sampleGiftsForFamily();
  return {
    groupName: "The Miller Family Exchange",
    year: 2026,
    mode: "secret-santa",
    drawn: false,
    budgetCents: 5000,
    noSwapPairs: true,
    people: [
      { id: "sarah", name: "Sarah", avatar: "santa", role: "organizer", notes: notesByPerson.sarah },
      { id: "mike", name: "Mike", avatar: "reindeer", role: "member", notes: notesByPerson.mike },
      { id: "hannah", name: "Hannah", avatar: "star", role: "member", notes: notesByPerson.hannah },
      { id: "chris", name: "Chris", avatar: "elf", role: "member", notes: notesByPerson.chris },
      { id: "ben", name: "Ben", avatar: "snowman", role: "member", notes: notesByPerson.ben },
      { id: "maya", name: "Maya", avatar: "gingerbread", role: "member", notes: notesByPerson.maya },
      { id: "ruth", name: "Grandma Ruth", avatar: "tree", role: "member", notes: notesByPerson.ruth },
      {
        id: "leo",
        name: "Leo",
        avatar: "penguin",
        role: "member",
        notes: notesByPerson.leo,
        wishlistOnly: true,
        managedByMemberId: "sarah",
      },
    ],
    rules: [
      { id: "demo-r-1", from: "sarah", to: "mike", bothWays: true, reason: "Spouses / Partners" },
      { id: "demo-r-2", from: "hannah", to: "chris", bothWays: true, reason: "Spouses / Partners" },
    ],
    matches: {},
    revealed: {},
    gifts,
    claims: [
      {
        id: "demo-c-1",
        giftId: "demo-g-hannah-2",
        buyerId: "mike",
        recipientId: "hannah",
        status: "reserved",
        stage: "reserved",
        priceCents: 2900,
      },
    ],
    questions: [],
    giftChats: [
      {
        id: "demo-chat-1",
        recipientId: "leo",
        authorId: "hannah",
        authorName: "Hannah",
        authorAvatar: "star",
        body: "I'm thinking about grabbing the LEGO Space Rover for Leo — anyone else already get it?",
        createdAt: 1764000010000,
      },
    ],
  };
}

const DEMO_TABS = [
  { id: "organize", label: "Organize", icon: Settings },
  { id: "match", label: "My Match", icon: Sparkles },
  { id: "mine", label: "My List", icon: Gift },
  { id: "family", label: "Family Lists", icon: Users },
  { id: "shopping", label: "My Shopping", icon: ShoppingBag },
] as const;

type TabId = (typeof DEMO_TABS)[number]["id"];

export function DemoExchange() {
  const toast = useToast();
  const [state, setState] = useState<DemoState>(createSeedState);
  const [personaId, setPersonaId] = useState<string>("sarah");
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>("sarah");
  const [tab, setTab] = useState<TabId>("organize");
  const [familyPersonId, setFamilyPersonId] = useState<string | null>(null);
  const [ceremonyOpen, setCeremonyOpen] = useState(false);

  // Hydrate saved state + optional ?as=<id> query param client-side cleanly
  const hydratedRef = useRef(false);
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        let loaded: DemoState | null = null;
        if (raw) {
          loaded = JSON.parse(raw) as DemoState;
          if (loaded?.people?.length) {
            setState(loaded);
          }
        }
        const params = new URLSearchParams(window.location.search);
        const modeParam = params.get("mode");
        if (modeParam === "wishlist-only" || modeParam === "secret-santa") {
          setState((prev) => ({ ...prev, mode: modeParam }));
          if (modeParam === "wishlist-only") setTab("family");
        }
        const asParam = params.get("as")?.toLowerCase();
        const peopleList = loaded?.people ?? createSeedState().people;
        if (asParam) {
          const hit = peopleList.find((p) => p.id === asParam || p.name.toLowerCase() === asParam);
          if (hit) {
            setPersonaId(hit.id);
            setSelectedOwnerId(hit.id);
            if (hit.role !== "organizer") {
              setTab(modeParam === "wishlist-only" || hit.wishlistOnly ? "family" : "match");
            }
          }
        }
      } catch {
        // ignore corrupt storage
      } finally {
        hydratedRef.current = true;
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state]);

  // My List state
  const [importing, setImporting] = useState(false);
  const [importSeed, setImportSeed] = useState<string | undefined>(undefined);
  const [addingGift, setAddingGift] = useState(false);
  const [editingGift, setEditingGift] = useState<DemoGift | null>(null);
  const [quickInput, setQuickInput] = useState("");
  const [quickBusy, setQuickBusy] = useState(false);
  const [mySort, setMySort] = useState<GiftSort>("featured");
  const [familySort, setFamilySort] = useState<GiftSort>("featured");
  const triedPhotosRef = useRef<Set<string>>(new Set());
  const [printOpen, setPrintOpen] = useState(false);

  // Postbox draft states
  const [askDraft, setAskDraft] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Organize form states
  const [newName, setNewName] = useState("");
  const [newWishlistOnly, setNewWishlistOnly] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState("50");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [partyOpen, setPartyOpen] = useState(false);
  const [autoOpenEnvelope, setAutoOpenEnvelope] = useState(false);

  const me = useMemo(
    () => state.people.find((p) => p.id === personaId) ?? state.people[0],
    [state.people, personaId],
  );
  const managedKids = useMemo(
    () => state.people.filter((p) => p.wishlistOnly && p.managedByMemberId === me.id),
    [state.people, me.id],
  );
  const activeOwner = useMemo(() => {
    if (selectedOwnerId === me.id) return me;
    return managedKids.find((k) => k.id === selectedOwnerId) ?? me;
  }, [selectedOwnerId, me, managedKids]);
  const isManagingKid = activeOwner.id !== me.id;

  const drawPlayers = useMemo(() => state.people.filter((p) => !p.wishlistOnly), [state.people]);
  const isListOrganizer = state.mode === "wishlist-only";
  const hideMatchTab = isListOrganizer || !!me.wishlistOnly;

  const myMatch = useMemo(() => {
    if (hideMatchTab || !state.drawn) return null;
    const targetId = state.matches[me.id];
    return state.people.find((p) => p.id === targetId) ?? null;
  }, [hideMatchTab, state.drawn, state.matches, state.people, me.id]);

  const toGiftT = (g: DemoGift, hideClaim = false): GiftT => {
    const c = hideClaim ? undefined : state.claims.find((cl) => cl.giftId === g.id);
    return {
      id: g.id,
      title: g.title,
      url: g.url ?? undefined,
      priceCents: g.priceCents ?? undefined,
      store: g.store ?? undefined,
      size: g.size ?? undefined,
      color: g.color ?? undefined,
      imageUrl: g.imageUrl ?? undefined,
      note: g.note ?? undefined,
      starred: g.starred,
      createdAt: g.createdAt,
      owner: undefined,
      claim: c ? { id: c.id, status: c.status, updatedAt: g.createdAt } : undefined,
    };
  };

  const myClaimIds = useMemo(
    () => new Set(state.claims.filter((c) => c.buyerId === me.id).map((c) => c.id)),
    [state.claims, me.id],
  );

  const claimViewOf = (g: DemoGift): ClaimView => {
    const c = state.claims.find((cl) => cl.giftId === g.id);
    if (!c) return "none";
    const mine = myClaimIds.has(c.id);
    if (c.status === "purchased") return mine ? "mine-purchased" : "other-purchased";
    return mine ? "mine-reserved" : "other-reserved";
  };

  const buyerNameOf = (g: DemoGift): string | undefined => {
    if (!isListOrganizer) return undefined;
    const c = state.claims.find((cl) => cl.giftId === g.id);
    if (!c || c.buyerId === me.id) return undefined;
    return state.people.find((p) => p.id === c.buyerId)?.name;
  };

  const chatsForRecipient = (recipientId: string): DemoChat[] => {
    if (recipientId === me.id) return [];
    return (state.giftChats ?? []).filter((ch) => ch.recipientId === recipientId);
  };

  const handleSendGiftChat = (recipientId: string, body: string) => {
    if (recipientId === me.id) return;
    setState((prev) => {
      const createdAt = Date.now();
      const msg: DemoChat = {
        id: `chat-${createdAt}-${(prev.giftChats?.length ?? 0) + 1}`,
        recipientId,
        authorId: me.id,
        authorName: me.name,
        authorAvatar: me.avatar,
        body,
        createdAt,
      };
      return { ...prev, giftChats: [...(prev.giftChats ?? []), msg] };
    });
  };

  const setMode = (nextMode: "secret-santa" | "wishlist-only") => {
    setState((prev) => ({ ...prev, mode: nextMode }));
    if (nextMode === "wishlist-only" && tab === "match") {
      setTab("family");
    }
    playPop();
    toast.ok(
      nextMode === "wishlist-only"
        ? "Family Christmas List Organizer mode — no draw needed! Share lists, claim without duplicates, and chat secretly per person."
        : "Secret Santa + Family Lists mode active.",
    );
  };

  const giftsFor = (ownerId: string) =>
    state.gifts
      .filter((g) => g.ownerId === ownerId)
      .slice()
      .sort((a, b) => Number(b.starred) - Number(a.starred) || a.createdAt - b.createdAt);

  const myShoppingClaims = useMemo(
    () => state.claims.filter((c) => c.buyerId === me.id),
    [state.claims, me.id],
  );

  const unansweredForMe = state.questions.filter((q) => q.recipientId === me.id && !q.answer).length;

  // Actions
  const switchPersona = (nextId: string) => {
    const nextPerson = state.people.find((p) => p.id === nextId);
    if (!nextPerson) return;
    setPersonaId(nextId);
    setSelectedOwnerId(nextId);
    setFamilyPersonId(null);
    if ((nextPerson.role !== "organizer" && tab === "organize") || (nextPerson.wishlistOnly && tab === "match")) {
      setTab(!isListOrganizer && !nextPerson.wishlistOnly && state.drawn ? "match" : "family");
    }
    playPop();
    toast.ok(`Viewing as ${nextPerson.name}${nextPerson.role === "organizer" ? " (Organizer)" : ""}.`);
  };

  const resetDemo = () => {
    const fresh = createSeedState();
    setState(fresh);
    setPersonaId("sarah");
    setSelectedOwnerId("sarah");
    setFamilyPersonId(null);
    setTab("organize");
    setBudgetDraft("50");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    toast.ok("Reset back to The Miller Family sample demo.");
  };

  const handleSaveGift = (fields: SavedGiftDraft, giftId?: string) => {
    setState((prev) => {
      if (giftId) {
        return {
          ...prev,
          gifts: prev.gifts.map((g) => (g.id === giftId ? { ...g, ...fields } : g)),
        };
      }
      const created: DemoGift = {
        id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ownerId: activeOwner.id,
        ...fields,
        createdAt: Date.now(),
      };
      return { ...prev, gifts: [...prev.gifts, created] };
    });
  };

  const handleDeleteGift = (giftId: string) => {
    setState((prev) => ({
      ...prev,
      gifts: prev.gifts.filter((g) => g.id !== giftId),
      claims: prev.claims.filter((c) => c.giftId !== giftId),
    }));
  };

  const handleImportCommit = (payload: ImportedGiftPayload[], avoid: string) => {
    setState((prev) => {
      const created: DemoGift[] = payload.map((item, idx) => ({
        id: `imp-${Date.now()}-${idx}`,
        ownerId: activeOwner.id,
        title: item.title,
        url: item.url,
        priceCents: item.priceCents,
        store: item.store,
        size: item.size,
        color: item.color,
        imageUrl: item.imageUrl,
        note: item.note,
        starred: false,
        createdAt: Date.now() + idx,
      }));
      const nextPeople = avoid.trim()
        ? prev.people.map((p) =>
            p.id === activeOwner.id
              ? { ...p, notes: p.notes ? `${p.notes}\n\nPlease avoid:\n${avoid.trim()}` : `Please avoid:\n${avoid.trim()}` }
              : p,
          )
        : prev.people;
      return {
        ...prev,
        gifts: [...prev.gifts, ...created],
        people: nextPeople,
      };
    });
  };

  const backfillMissingPhotos = async (giftsToCheck: DemoGift[]) => {
    const todo = giftsToCheck.filter((g) => g.url && !g.imageUrl && !triedPhotosRef.current.has(g.id));
    if (!todo.length) return;
    todo.forEach((g) => triedPhotosRef.current.add(g.id));
    const queue = todo.slice();
    const worker = async () => {
      while (queue.length) {
        const g = queue.shift()!;
        try {
          const p = await api<{ imageUrl?: string; title?: string; priceCents?: number | null; store?: string | null }>("preview", {
            url: g.url,
          });
          if (p.imageUrl || p.priceCents != null) {
            setState((prev) => ({
              ...prev,
              gifts: prev.gifts.map((item) =>
                item.id === g.id
                  ? {
                      ...item,
                      imageUrl: item.imageUrl || p.imageUrl || null,
                      priceCents: item.priceCents ?? p.priceCents ?? null,
                      store: item.store || p.store || null,
                    }
                  : item,
              ),
            }));
          }
        } catch {
          // ignore individual link failures
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  };

  // Auto-backfill real product photos for any already-imported links in localStorage
  useEffect(() => {
    const missing = state.gifts.filter((g) => g.url && !g.imageUrl && !triedPhotosRef.current.has(g.id));
    if (!missing.length) return;
    const t = window.setTimeout(() => {
      void backfillMissingPhotos(missing);
    }, 350);
    return () => clearTimeout(t);
  }, [state.gifts]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickInput.trim();
    if (!raw) return;
    if (raw.includes("\n") || raw.length > 140) {
      setImportSeed(raw);
      setQuickInput("");
      setImporting(true);
      return;
    }
    const parsed = parseList(raw).gifts[0];
    const isUrl = /^(https?:\/\/|www\.)/i.test(raw);
    const fullUrl = isUrl ? (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`) : parsed?.url ?? null;
    let store = parsed?.store ?? (fullUrl ? storeFromUrl(fullUrl) : null);
    let title = parsed?.title || (store ? `Gift from ${store}` : raw);
    let priceCents = parsed?.priceCents ?? null;
    let imageUrl: string | null = null;
    if (fullUrl) {
      setQuickBusy(true);
      try {
        const p = await api<{ title?: string; imageUrl?: string; priceCents?: number | null; store?: string | null }>("preview", {
          url: fullUrl,
        });
        if (p.title && (isUrl || parsed?.titleFromLink)) title = p.title;
        if (p.imageUrl) imageUrl = p.imageUrl;
        if (priceCents == null && p.priceCents != null) priceCents = p.priceCents;
        if (!store && p.store) store = p.store;
      } catch {
        // fallback cleanly
      } finally {
        setQuickBusy(false);
      }
    }
    handleSaveGift({
      title,
      url: fullUrl,
      priceCents,
      store,
      size: parsed?.size ?? null,
      color: parsed?.color ?? null,
      imageUrl,
      note: null,
      starred: false,
    });
    setQuickInput("");
    playPop();
    toast.ok(`Added "${title}" to ${isManagingKid ? `${firstName(activeOwner.name)}'s` : `${firstName(me.name)}'s`} list.`);
  };

  const handleToggleStar = (giftId: string) => {
    setState((prev) => ({
      ...prev,
      gifts: prev.gifts.map((g) => (g.id === giftId ? { ...g, starred: !g.starred } : g)),
    }));
  };

  const handleApplyDeal = (giftId: string, deal: DealOption) => {
    setState((prev) => ({
      ...prev,
      gifts: prev.gifts.map((g) =>
        g.id === giftId
          ? {
              ...g,
              priceCents: deal.priceCents ?? g.priceCents,
              store: deal.store || g.store,
              url: deal.url || g.url,
            }
          : g,
      ),
    }));
    toast.ok(
      deal.priceCents != null
        ? `Updated to ${deal.store} (${formatMoney(deal.priceCents)}) — price & link saved!`
        : `Updated link to ${deal.store}!`,
    );
  };

  const handleShop = (gift: DemoGift, action: "reserve" | "purchase" | "release", dealPriceCents?: number | null) => {
    setState((prev) => {
      const existing = prev.claims.find((c) => c.giftId === gift.id);
      if (action === "release") {
        if (!existing || existing.buyerId !== me.id) return prev;
        return { ...prev, claims: prev.claims.filter((c) => c.id !== existing.id) };
      }
      if (existing && existing.buyerId !== me.id) {
        toast.err("Someone else already claimed this gift.");
        return prev;
      }
      if (existing) {
        return {
          ...prev,
          claims: prev.claims.map((c) =>
            c.id === existing.id
              ? {
                  ...c,
                  status: action === "purchase" ? "purchased" : "reserved",
                  stage: action === "purchase" ? "ordered" : "reserved",
                  ...(dealPriceCents !== undefined ? { priceCents: dealPriceCents } : {}),
                }
              : c,
          ),
        };
      }
      const created: DemoClaim = {
        id: `c-${Date.now()}`,
        giftId: gift.id,
        buyerId: me.id,
        recipientId: gift.ownerId,
        status: action === "purchase" ? "purchased" : "reserved",
        stage: action === "purchase" ? "ordered" : "reserved",
        priceCents: dealPriceCents !== undefined ? dealPriceCents : gift.priceCents,
      };
      return { ...prev, claims: [...prev.claims, created] };
    });
    toast.ok(
      action === "reserve"
        ? dealPriceCents != null
          ? `Reserved at ${formatMoney(dealPriceCents)} on My Shopping!`
          : "Reserved! Added to your shopping list."
        : action === "purchase"
          ? dealPriceCents != null
            ? `Updated to ${formatMoney(dealPriceCents)} on My Shopping!`
            : "Marked as bought!"
          : "Released back to the family.",
    );
  };

  const handleStageChange = (claimId: string, stage: ShopStage) => {
    playPop();
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) =>
        c.id === claimId ? { ...c, stage, status: stage === "reserved" ? "reserved" : "purchased" } : c,
      ),
    }));
    toast.ok(`Marked as ${stage}.`);
  };

  const handlePriceLive = (claimId: string, raw: string) => {
    const cents = parseMoney(raw);
    if (Number.isNaN(cents)) return;
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) => (c.id === claimId ? { ...c, priceCents: cents } : c)),
    }));
  };

  const handlePriceUpdate = (claimId: string, raw: string) => {
    const cents = parseMoney(raw);
    if (Number.isNaN(cents)) return toast.err("Price should be a number, like 24.99");
    const prevClaim = state.claims.find((c) => c.id === claimId);
    if (prevClaim && (prevClaim.priceCents ?? null) === cents) return;
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) => (c.id === claimId ? { ...c, priceCents: cents } : c)),
    }));
    toast.ok("Price updated.");
  };

  const handleAskSecretQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myMatch || !askDraft.trim()) return;
    const q: DemoQuestion = {
      id: `q-${Date.now()}`,
      recipientId: myMatch.id,
      askerId: me.id,
      question: askDraft.trim(),
      answer: null,
      createdAt: Date.now(),
    };
    setState((prev) => ({ ...prev, questions: [q, ...prev.questions] }));
    setAskDraft("");
    playPop();
    toast.ok(`Sent anonymously to ${firstName(myMatch.name)}! Switch to ${firstName(myMatch.name)} in the bar above to reply.`);
  };

  const handleReplyQuestion = (qid: string) => {
    const ans = (replyDrafts[qid] || "").trim();
    if (!ans) return;
    setState((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === qid ? { ...q, answer: ans } : q)),
    }));
    setReplyDrafts((d) => ({ ...d, [qid]: "" }));
    playPop();
    toast.ok("Reply sent back to your Secret Santa!");
  };

  const handleNudgeMatch = () => {
    if (!myMatch) return;
    setState((prev) => ({
      ...prev,
      people: prev.people.map((p) => (p.id === myMatch.id ? { ...p, nudgedAt: Date.now() } : p)),
    }));
    playPop();
    toast.ok(`Sent a gentle anonymous nudge to ${firstName(myMatch.name)}!`);
  };

  const handleAddDemoPerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = `${newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-3)}`;
    const person: DemoPerson = {
      id,
      name: newName.trim(),
      avatar: CHARACTERS[state.people.length % CHARACTERS.length].key,
      role: "member",
      notes: "",
      wishlistOnly: newWishlistOnly,
      managedByMemberId: newWishlistOnly ? "sarah" : undefined,
    };
    setState((prev) => ({ ...prev, people: [...prev.people, person] }));
    setNewName("");
    playPop();
    toast.ok(
      newWishlistOnly
        ? `Added ${person.name}'s kid wishlist! Switch to it under My List.`
        : `Added ${person.name} to the exchange.`,
    );
  };

  const handleToggleWishlistOnly = (personId: string) => {
    if (personId === "sarah") return;
    // Cycle: In Secret Santa -> Lists only (own account, skips draw) -> Managed Kid list -> In Secret Santa
    let msg = "";
    setState((prev) => {
      let becameWishlistOnly = false;
      const nextPeople = prev.people.map((p) => {
        if (p.id !== personId) return p;
        if (!p.wishlistOnly) {
          msg = `${p.name} is now Lists & Shopping only (skips Secret Santa draw).`;
          becameWishlistOnly = true;
          return { ...p, wishlistOnly: true, managedByMemberId: undefined };
        }
        if (!p.managedByMemberId) {
          msg = `${p.name} is now a Managed Kid list (managed from Sarah's My List).`;
          becameWishlistOnly = true;
          return { ...p, wishlistOnly: true, managedByMemberId: "sarah" };
        }
        msg = `${p.name} is back in the Secret Santa draw.`;
        return { ...p, wishlistOnly: false, managedByMemberId: undefined };
      });
      return {
        ...prev,
        people: nextPeople,
        // Drop stale draw restrictions involving someone removed from the draw
        rules: becameWishlistOnly
          ? prev.rules.filter((r) => r.from !== personId && r.to !== personId)
          : prev.rules,
      };
    });
    playPop();
    if (msg) toast.ok(msg);
  };

  const handleRemovePerson = (personId: string) => {
    if (personId === "sarah") return;
    setState((prev) => ({
      ...prev,
      people: prev.people.filter((p) => p.id !== personId),
      rules: prev.rules.filter((r) => r.from !== personId && r.to !== personId),
    }));
    toast.ok("Removed from exchange.");
  };

  const restrictionEdges = useMemo<RestrictionEdge[]>(() => {
    const drawIds = new Set(drawPlayers.map((p) => p.id));
    const out: RestrictionEdge[] = [];
    for (const r of state.rules) {
      if (!drawIds.has(r.from) || !drawIds.has(r.to)) continue;
      out.push({ id: `${r.id}:a`, fromId: r.from, toId: r.to, reason: r.reason ?? null });
      if (r.bothWays) {
        out.push({ id: `${r.id}:b`, fromId: r.to, toId: r.from, reason: r.reason ?? null });
      }
    }
    return out;
  }, [state.rules, drawPlayers]);

  const handleAddRulePair = (fromId: string, toId: string, reason?: string) => {
    if (state.drawn) return toast.err("Names are already drawn — rules are locked.");
    if (!fromId || !toId || fromId === toId) {
      return toast.err("Pick two different people.");
    }
    const exists = state.rules.some(
      (r) => (r.from === fromId && r.to === toId) || (r.from === toId && r.to === fromId),
    );
    if (exists) return;

    const currentRules: Rule[] = restrictionEdges.map((e) => ({ from: e.fromId, to: e.toId }));
    const candidate: Rule[] = [...currentRules, { from: fromId, to: toId }, { from: toId, to: fromId }];
    const check = checkRuleFairness(
      drawPlayers.map((p) => p.id),
      candidate,
      state.noSwapPairs,
      personName,
    );
    if (!check.ok) {
      return toast.err(check.reason);
    }

    setState((prev) => ({
      ...prev,
      rules: [
        ...prev.rules,
        { id: `r-${Date.now()}`, from: fromId, to: toId, bothWays: true, ...(reason ? { reason } : {}) },
      ],
    }));
    playPop();
    toast.ok("Restriction saved — visible to everyone.");
  };

  const handleRemoveRulePair = (rule: GroupedRule) => {
    if (state.drawn) return toast.err("Names are already drawn — rules are locked.");
    setState((prev) => ({
      ...prev,
      rules: prev.rules.filter(
        (r) => !((r.from === rule.a && r.to === rule.b) || (r.from === rule.b && r.to === rule.a)),
      ),
    }));
  };

  const handleSaveBudget = () => {
    const cents = parseMoney(budgetDraft);
    if (Number.isNaN(cents)) return toast.err("Enter a number like 50, or leave blank for no limit.");
    setState((prev) => ({ ...prev, budgetCents: cents }));
    toast.ok(cents != null ? `Spending limit set to ${formatMoney(cents)}.` : "Removed spending limit.");
  };

  const handleWizardAddMembers = (members: WizardNewMember[]) => {
    if (!members.length) return;
    setState((prev) => {
      const existing = new Set(prev.people.map((p) => p.name.toLowerCase()));
      const additions: DemoPerson[] = [];
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        const clean = m.name.trim();
        if (!clean || existing.has(clean.toLowerCase())) continue;
        existing.add(clean.toLowerCase());
        additions.push({
          id: `${clean.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-3)}-${i}`,
          name: clean,
          avatar: CHARACTERS[(prev.people.length + additions.length) % CHARACTERS.length].key,
          role: "member",
          notes: "",
          wishlistOnly: m.wishlistOnly,
          managedByMemberId: m.managed ? "sarah" : undefined,
        });
      }
      if (!additions.length) return prev;
      return { ...prev, people: [...prev.people, ...additions] };
    });
    playPop();
    toast.ok(`Added ${members.length} ${members.length === 1 ? "person" : "people"} to the swap!`);
  };

  const handleWizardSaveSettings = ({ budget, noSwapPairs }: { budget: string | null; noSwapPairs: boolean }) => {
    const parsed = budget ? parseMoney(budget) : null;
    if (Number.isNaN(parsed)) {
      toast.err("Enter a valid dollar amount, or leave blank for no limit.");
      return;
    }
    setBudgetDraft(parsed != null ? String(parsed / 100) : "");
    setState((prev) => ({
      ...prev,
      budgetCents: parsed,
      ...(prev.drawn ? {} : { noSwapPairs }),
    }));
    playPop();
    toast.ok("Price limit & rules saved.");
  };

  const copyInviteLink = async (person: DemoPerson) => {
    const url = `${window.location.origin}/demo?as=${encodeURIComponent(person.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.ok(`Copied ${person.name}'s test link (${url}).`);
    } catch {
      toast.ok(`Test link for ${person.name}: /demo?as=${person.id}`);
    }
  };

  const resetDrawPool = () => {
    setState((prev) => ({
      ...prev,
      drawn: false,
      matches: {},
      revealed: {},
      questions: [],
    }));
    playPop();
    toast.ok("Pool reset! Everyone, their wishlists, and your restrictions stayed intact — ready to adjust & redraw.");
  };

  const launchRealDraw = () => {
    const ids = drawPlayers.map((p) => p.id);
    const exclusions: Rule[] = [];
    for (const r of state.rules) {
      exclusions.push({ from: r.from, to: r.to });
      if (r.bothWays) exclusions.push({ from: r.to, to: r.from });
    }
    const result = runDraw(ids, { exclusions, noSwapPairs: state.noSwapPairs });
    if (!result.ok) {
      return toast.err(result.reason);
    }
    const map: Record<string, string> = {};
    for (const pair of result.pairs) {
      map[pair.giver] = pair.recipient;
    }
    setState((prev) => ({
      ...prev,
      drawn: true,
      matches: map,
      revealed: {},
    }));
    setCeremonyOpen(true);
  };

  // Shopping metrics
  const matchClaims = myShoppingClaims.filter((c) => c.recipientId === myMatch?.id);
  const extraClaims = myShoppingClaims.filter((c) => c.recipientId !== myMatch?.id);
  const spentMatch = matchClaims.reduce((s, c) => s + (c.priceCents ?? 0), 0);
  const spentAll = myShoppingClaims.reduce((s, c) => s + (c.priceCents ?? 0), 0);
  const boughtCount = myShoppingClaims.filter((c) => c.status === "purchased").length;
  const wrappedCount = myShoppingClaims.filter((c) => c.stage === "wrapped").length;
  const cap = state.budgetCents;
  const budgetPct = cap ? Math.min(100, (spentMatch / cap) * 100) : 0;
  const overBudget = cap != null && spentMatch > cap;

  const printableTags: PrintableTag[] = myShoppingClaims.map((c) => {
    const gift = state.gifts.find((g) => g.id === c.giftId);
    const rec = state.people.find((p) => p.id === c.recipientId);
    return {
      id: c.id,
      recipientName: rec?.name ?? "Family",
      giftTitle: gift?.title ?? "Holiday Gift",
      isSecretMatch: !isListOrganizer && c.recipientId === myMatch?.id,
    };
  });

  const activeGifts = sortGifts(giftsFor(activeOwner.id), mySort);
  const incomingQuestions = state.questions.filter((q) => q.recipientId === me.id);
  const outgoingQuestions = myMatch
    ? state.questions.filter((q) => q.askerId === me.id && q.recipientId === myMatch.id)
    : [];

  const personName = (id: string) => state.people.find((p) => p.id === id)?.name ?? id;

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-paper pb-24 sm:pb-12">
      {/* Slim Interactive Demo Strip */}
      <div className="bg-[#0a1d1c] text-cream">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[12px] sm:px-5">
          <div className="flex items-center gap-2">
            <span className="font-engraved hidden items-center gap-1.5 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold uppercase text-gold ring-1 ring-gold/35 sm:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
              Interactive Demo
            </span>
            <div className="flex items-center rounded-lg bg-white/10 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode("secret-santa")}
                className={`rounded-md px-2 py-0.5 transition ${!isListOrganizer ? "bg-gold text-pine-3" : "text-cream/80 hover:text-white"}`}
              >
                Secret Santa
              </button>
              <button
                type="button"
                onClick={() => setMode("wishlist-only")}
                className={`rounded-md px-2 py-0.5 transition ${isListOrganizer ? "bg-gold text-pine-3" : "text-cream/80 hover:text-white"}`}
              >
                Gift Lists Only
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11.5px] font-semibold text-cream/80">
              <span className="hidden sm:inline">Viewing as:</span>
              <select
                value={me.id}
                onChange={(e) => switchPersona(e.target.value)}
                aria-label="Switch active family member"
                className="rounded-lg border border-gold/40 bg-[#122b23] px-2 py-0.5 text-[12px] font-semibold text-gold outline-none focus:border-gold"
              >
                {state.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.role === "organizer" ? " (Organizer)" : p.wishlistOnly ? " (Kid list)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11.5px] font-semibold text-cream/75 hover:bg-white/10 hover:text-cream"
              title="Reset test exchange"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        </div>
      </div>

      {/* Single-Row Sticky Exchange Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/" className="shrink-0">
              <span className="hidden lg:inline">
                <Logo className="origin-left scale-90" />
              </span>
              <span className="lg:hidden">
                <Logo className="[&>span:last-child]:hidden" />
              </span>
            </Link>
            <div className="hidden h-5 w-px bg-[var(--line)] sm:block" />
            <div className="min-w-0">
              <div className="truncate font-display text-[17px] font-bold leading-tight text-pine sm:text-[18px]">
                {state.groupName}
              </div>
              <div className="truncate text-[11px] font-medium text-muted">
                Christmas {state.year}
                {cap != null ? ` · ${formatMoney(cap)} limit` : " · No limit"}
              </div>
            </div>
          </div>

          {/* Desktop Tabs Inline */}
          <nav className="ml-auto hidden shrink-0 items-center gap-1 rounded-2xl bg-pine/[0.05] p-1 sm:flex">
            {DEMO_TABS.map((t) => {
              if (t.id === "organize" && me.role !== "organizer") return null;
              if (t.id === "match" && hideMatchTab) return null;
              const active = tab === t.id;
              const badge =
                t.id === "mine" && unansweredForMe > 0
                  ? unansweredForMe
                  : t.id === "shopping" && myShoppingClaims.length > 0
                    ? myShoppingClaims.length
                    : 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    if (t.id !== "family") setFamilyPersonId(null);
                  }}
                  className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[13px] font-semibold transition lg:px-3 ${
                    active ? "text-cream" : "text-pine hover:text-pine-2"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="demo-tab-pill"
                      className="absolute inset-0 rounded-xl bg-pine"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  ) : null}
                  <span className="relative">{t.label}</span>
                  {badge > 0 ? (
                    <span
                      className={`relative flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10.5px] font-bold ${
                        active ? "bg-gold text-pine-3" : "bg-coral text-white"
                      }`}
                    >
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="ml-auto shrink-0 sm:ml-1">
            <DemoSoundButton />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 sm:px-5">
        <AnimatePresence mode="wait">
          {/* ================= MY MATCH TAB ================= */}
          {tab === "match" ? (
            <motion.div key="match" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {me.wishlistOnly ? (
                <div className="card mx-auto max-w-lg p-8 text-center">
                  <Baby className="mx-auto h-8 w-8 text-coral-2" />
                  <h2 className="mt-3 font-display text-[28px] font-bold text-pine">{me.name} is a Kid Wishlist profile</h2>
                  <p className="mt-2 text-[14px] text-muted">
                    Wishlist-only profiles don&apos;t draw a Secret Santa name — everyone in the family can still shop their list without double-buying!
                  </p>
                  <Button className="mt-5" onClick={() => setTab("mine")}>
                    Open {me.name}&apos;s wishlist
                  </Button>
                </div>
              ) : !state.drawn || !myMatch ? (
                <div className="relative overflow-hidden rounded-[28px] bg-[#122b23] p-8 text-center text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/20">
                  <PolarAuroraSky intensity={0.95} shootingStar />
                  <Snow count={24} />
                  <div className="relative z-10 mx-auto max-w-md">
                    <NorthPoleWaitingScene joined={drawPlayers.length} total={drawPlayers.length} />
                    <div className="eyebrow mt-2 text-gold">Waiting for draw night</div>
                    <h2 className="mt-1 font-display text-[32px] font-bold leading-tight sm:text-[36px]">
                      Ready to draw names for {drawPlayers.length}
                    </h2>
                    <p className="mt-2 text-[14px] text-cream/80">
                      {me.role === "organizer"
                        ? "Set any couple rules or spending limits under Organize, then draw names whenever you're ready!"
                        : "Sarah hasn't drawn names yet. While you wait, import an Apple Note or add a few wishlist ideas!"}
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      {me.role === "organizer" ? (
                        <Button variant="gold" size="lg" onClick={launchRealDraw} icon={<Sparkles className="h-4 w-4" />}>
                          Draw names now
                        </Button>
                      ) : null}
                      <Button variant="glass" size="lg" onClick={() => setTab("mine")} icon={<Gift className="h-4 w-4" />}>
                        Add to my wishlist
                      </Button>
                    </div>
                  </div>
                </div>
              ) : !state.revealed[me.id] ? (
                <EnvelopeReveal
                  key={`${me.id}:${myMatch.id}`}
                  forName={firstName(me.name)}
                  name={myMatch.name}
                  subtitle={cap != null ? `Spending limit ${formatMoney(cap)}` : "No spending limit"}
                  autoOpen={autoOpenEnvelope}
                  hideSoundButton
                  onOpened={() => {
                    setAutoOpenEnvelope(false);
                    setState((prev) => ({
                      ...prev,
                      revealed: { ...prev.revealed, [me.id]: true },
                    }));
                  }}
                >
                  <Button
                    variant="gold"
                    size="lg"
                    onClick={() => {
                      setTab("family");
                      setFamilyPersonId(myMatch.id);
                    }}
                  >
                    Shop {firstName(myMatch.name)}&apos;s wishlist
                  </Button>
                </EnvelopeReveal>
              ) : (
                <div className="grid gap-5">
                  <div className="relative overflow-hidden rounded-[28px] bg-[#122b23] p-6 text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/20 sm:p-8">
                    <PolarAuroraSky intensity={0.9} shootingStar />
                    <Snow count={22} />
                    <Starburst size={20} className="right-8 top-6" />
                    <div className="relative z-10 flex flex-wrap items-center gap-5">
                      <Avatar name={myMatch.name} avatar={myMatch.avatar} size={74} ring />
                      <div className="min-w-0 flex-1">
                        <div className="eyebrow text-gold">{firstName(me.name)} is Secret Santa for</div>
                        <div className="font-script text-[42px] leading-[1.08] text-cream">{myMatch.name}</div>
                        <div className="mt-1 text-[13.5px] text-cream/80">
                          {cap != null ? `Spending limit ${formatMoney(cap)}` : "No limit"} · {giftsFor(myMatch.id).length} wishlist{" "}
                          {giftsFor(myMatch.id).length === 1 ? "idea" : "ideas"}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="gold"
                          onClick={() => {
                            setTab("family");
                            setFamilyPersonId(myMatch.id);
                          }}
                          icon={<ShoppingBag className="h-4 w-4" />}
                        >
                          Shop {firstName(myMatch.name)}&apos;s list
                        </Button>
                        <Button
                          variant="glass"
                          onClick={() => setPartyOpen(true)}
                          icon={<PartyPopper className="h-4 w-4 text-gold" />}
                        >
                          Party Mode
                        </Button>
                        <Button
                          variant="glass"
                          onClick={() => {
                            setAutoOpenEnvelope(true);
                            setState((prev) => ({
                              ...prev,
                              revealed: { ...prev.revealed, [me.id]: false },
                            }));
                          }}
                        >
                          Replay
                        </Button>
                      </div>
                    </div>
                    {myMatch.notes ? (
                      <div className="relative z-10 mt-5 whitespace-pre-line rounded-2xl bg-white/[0.08] p-4 text-[13.5px] text-cream/90 ring-1 ring-white/10">
                        <div className="eyebrow mb-1 text-gold">Sizes, likes and please-avoids</div>
                        {myMatch.notes}
                      </div>
                    ) : null}
                  </div>

                  {/* Inline Match Wishlist Preview + Your Budget Card */}
                  <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
                    <div className="card p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-display text-[21px] font-bold text-pine">
                          {firstName(myMatch.name)}&apos;s top wishes
                        </div>
                        <Pill tone="teal">
                          {giftsFor(myMatch.id).length} {giftsFor(myMatch.id).length === 1 ? "idea" : "ideas"}
                        </Pill>
                      </div>
                      <div className="mt-3 grid gap-2">
                        {giftsFor(myMatch.id)
                          .slice(0, 3)
                          .map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => {
                                setTab("family");
                                setFamilyPersonId(myMatch.id);
                              }}
                              className="flex items-center gap-3 rounded-xl p-1.5 text-left text-[14px] transition hover:bg-pine/[0.04]"
                            >
                              <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--line)] bg-white">
                                <Thumb gift={toGiftT(g)} compact />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold text-ink">{g.title}</span>
                                {g.store ? <span className="block truncate text-[12px] text-muted">{g.store}</span> : null}
                              </span>
                              {g.priceCents != null ? (
                                <span className="shrink-0 font-display text-[16px] font-bold text-pine">{formatMoney(g.priceCents)}</span>
                              ) : null}
                            </button>
                          ))}
                        {!giftsFor(myMatch.id).length ? (
                          <p className="text-[13.5px] text-muted">{firstName(myMatch.name)} hasn&apos;t added ideas yet.</p>
                        ) : null}
                      </div>
                      <Button
                        variant="secondary"
                        className="mt-3 w-full"
                        onClick={() => {
                          setTab("family");
                          setFamilyPersonId(myMatch.id);
                        }}
                        icon={<ArrowRight className="h-4 w-4" />}
                      >
                        Open {firstName(myMatch.name)}&apos;s full list
                      </Button>
                    </div>

                    <div className="card flex flex-col justify-between p-5">
                      <div>
                        <div className="eyebrow text-muted">Your budget</div>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-display text-[32px] font-bold text-pine">{formatMoney(spentMatch) || "$0"}</span>
                          {cap != null ? <span className="text-[14px] text-muted">of {formatMoney(cap)}</span> : null}
                        </div>
                        {cap != null ? (
                          <div className="mt-3">
                            <CandyBar pct={budgetPct} over={overBudget} />
                          </div>
                        ) : null}
                        <p className="mt-3 text-[13px] text-muted">
                          {overBudget
                            ? `You're ${formatMoney(spentMatch - cap!)} over the limit.`
                            : cap != null
                              ? `${formatMoney(cap - spentMatch)} left for ${firstName(myMatch.name)}.`
                              : "No spending limit is set."}
                        </p>
                      </div>
                      <Button variant="ghost" size="sm" className="mt-3 -ml-2 self-start" onClick={() => setTab("shopping")}>
                        Go to My Shopping →
                      </Button>
                    </div>
                  </div>

                  {/* Anonymous North Pole Postbox + Nudge */}
                  <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                    <div className="card p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <MailQuestion className="h-4 w-4 text-coral-2" />
                        <h3 className="font-display text-[22px] font-bold text-pine">Anonymous North Pole Postbox</h3>
                        <Pill tone="gold" className="ml-auto">
                          Identity hidden
                        </Pill>
                      </div>
                      <p className="mt-1 text-[13px] text-muted">
                        Need to check a shoe size, color, or coffee preference? Ask {firstName(myMatch.name)} privately — they only see
                        &ldquo;From your Secret Santa&rdquo;.
                      </p>
                      <form onSubmit={handleAskSecretQuestion} className="mt-3 flex gap-2">
                        <input
                          className="input flex-1 text-[13.5px]"
                          value={askDraft}
                          maxLength={320}
                          onChange={(e) => setAskDraft(e.target.value)}
                          placeholder={`Ask ${firstName(myMatch.name)} anonymously...`}
                        />
                        <Button type="submit" disabled={!askDraft.trim()} icon={<Send className="h-4 w-4" />}>
                          Send
                        </Button>
                      </form>
                      {outgoingQuestions.length ? (
                        <div className="mt-3 grid gap-2">
                          {outgoingQuestions.map((q) => (
                            <div key={q.id} className="rounded-xl bg-paper p-3 text-[13px] ring-1 ring-[var(--line)]">
                              <div className="font-semibold text-pine">You asked: &ldquo;{q.question}&rdquo;</div>
                              {q.answer ? (
                                <div className="mt-1 text-ink/85">
                                  <span className="font-semibold text-coral-2">{firstName(myMatch.name)} replied:</span> {q.answer}
                                </div>
                              ) : (
                                <div className="mt-1 italic text-muted">Waiting for {firstName(myMatch.name)} to reply...</div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="card flex flex-col justify-between p-5">
                      <div>
                        <div className="flex items-center gap-2">
                          <BellRing className="h-4 w-4 text-gold-2" />
                          <h3 className="font-display text-[22px] font-bold text-pine">Wishlist nudge</h3>
                        </div>
                        <p className="mt-1 text-[13px] text-muted">
                          Want a couple more ideas from {firstName(myMatch.name)}? Send a friendly anonymous banner to the top of their wishlist.
                        </p>
                      </div>
                      <Button variant="secondary" className="mt-4 w-full" onClick={handleNudgeMatch} icon={<BellRing className="h-4 w-4" />}>
                        Send anonymous nudge to {firstName(myMatch.name)}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Public Draw Rules & Anti-Rigging Transparency Card — visible to EVERY member */}
              {!me.wishlistOnly ? (
                <div className="mt-5">
                  <PublicRulesCard
                    people={drawPlayers}
                    edges={restrictionEdges}
                    drawn={state.drawn}
                    noSwapPairs={state.noSwapPairs}
                  />
                </div>
              ) : null}
            </motion.div>
          ) : null}

          {/* ================= MY LIST TAB ================= */}
          {tab === "mine" ? (
            <motion.div
              key="mine"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="grid gap-5 lg:grid-cols-[1fr_320px]"
            >
              <div>
                {/* Managed Kid Wishlist Switcher */}
                {managedKids.length ? (
                  <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-pine/[0.05] p-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedOwnerId(me.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-semibold transition ${
                        !isManagingKid ? "bg-pine text-cream shadow-sm" : "text-pine hover:bg-white/70"
                      }`}
                    >
                      <Avatar name={me.name} avatar={me.avatar} size={20} />
                      My list
                    </button>
                    {managedKids.map((kid) => {
                      const active = activeOwner.id === kid.id;
                      return (
                        <button
                          key={kid.id}
                          type="button"
                          onClick={() => setSelectedOwnerId(kid.id)}
                          className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-semibold transition ${
                            active ? "bg-pine text-cream shadow-sm" : "text-pine hover:bg-white/70"
                          }`}
                        >
                          <Avatar name={kid.name} avatar={kid.avatar} size={20} />
                          {firstName(kid.name)}&apos;s list
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-gold/25 text-gold" : "bg-teal/40 text-pine"}`}>
                            Kid
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {/* Anonymous Nudge Banner (when nudged!) */}
                {!isManagingKid && me.nudgedAt ? (
                  <div className="mb-4 flex items-start gap-3 rounded-2xl bg-gold/20 p-3.5 text-[13.5px] text-pine ring-1 ring-gold/50">
                    <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-gold-2" />
                    <div>
                      <span className="font-semibold">Psst! Your Secret Santa peeked at your list</span> and is hoping for a few more ideas. Paste an Apple Note or add a link below!
                    </div>
                  </div>
                ) : null}

                {/* Incoming North Pole Postbox Questions */}
                {!isManagingKid && incomingQuestions.length ? (
                  <div className="card mb-5 border-gold/50 bg-[#fffaf0] p-4">
                    <div className="flex items-center gap-2">
                      <MailQuestion className="h-4 w-4 text-coral-2" />
                      <div className="font-display text-[20px] font-bold text-pine">North Pole Postbox</div>
                      <Pill tone="gold" className="ml-auto">
                        From your Secret Santa
                      </Pill>
                    </div>
                    <div className="mt-3 grid gap-2.5">
                      {incomingQuestions.map((q) => (
                        <div key={q.id} className="rounded-xl bg-white p-3 text-[13.5px] ring-1 ring-[var(--line)]">
                          <div className="font-semibold text-pine">&ldquo;{q.question}&rdquo;</div>
                          {q.answer ? (
                            <div className="mt-1.5 text-[13px] text-muted">
                              <span className="font-semibold text-pine">Your reply:</span> {q.answer}
                            </div>
                          ) : (
                            <div className="mt-2 flex gap-2">
                              <input
                                className="input py-1.5 text-[13.5px]"
                                value={replyDrafts[q.id] ?? ""}
                                maxLength={320}
                                onChange={(e) => setReplyDrafts((d) => ({ ...d, [q.id]: e.target.value }))}
                                placeholder="Write a quick reply..."
                              />
                              <Button
                                size="sm"
                                disabled={!(replyDrafts[q.id] || "").trim()}
                                onClick={() => handleReplyQuestion(q.id)}
                                icon={<Send className="h-3.5 w-3.5" />}
                              >
                                Reply
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[28px] font-bold text-pine">
                    {isManagingKid ? `${activeOwner.name}'s wishlist` : `${firstName(me.name)}'s wishlist`}
                  </h2>
                  <Pill>
                    {activeGifts.length} / {MAX_GIFTS}
                  </Pill>
                  {activeGifts.length > 1 ? <GiftSortControl value={mySort} onChange={setMySort} /> : null}
                  <div className="ml-auto flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setImportSeed(undefined);
                        setImporting(true);
                      }}
                      icon={<ClipboardPaste className="h-3.5 w-3.5 text-gold" />}
                    >
                      Import Apple / Samsung Notes
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setAddingGift(true)} icon={<Plus className="h-3.5 w-3.5" />}>
                      Add gift
                    </Button>
                  </div>
                </div>

                <p className="mb-3 text-[13px] text-muted">
                  {isManagingKid
                    ? `Managed wishlist for ${firstName(activeOwner.name)}. Family members can mark items reserved or bought so nobody doubles up.`
                    : "Everyone else can see if an item has already been reserved or bought so nobody buys duplicates — you'll never see it, keeping every gift a surprise."}
                </p>

                {/* Quick Paste Bar */}
                <form onSubmit={handleQuickAdd} className="mb-4 flex gap-2 rounded-2xl bg-card p-2 shadow-sm ring-1 ring-[var(--line)]">
                  <input
                    className="min-w-0 flex-1 bg-transparent px-2.5 text-[14px] text-ink outline-none placeholder:text-muted/70"
                    value={quickInput}
                    onChange={(e) => setQuickInput(e.target.value)}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData("text/plain");
                      if (pasted && pasted.includes("\n")) {
                        e.preventDefault();
                        setImportSeed(pasted);
                        setImporting(true);
                      }
                    }}
                    placeholder="Quick add: paste an Amazon/Target link, an item name, or a whole Apple Note..."
                  />
                  <Button type="submit" size="sm" loading={quickBusy} disabled={!quickInput.trim()} icon={<Sparkles className="h-3.5 w-3.5 text-gold" />}>
                    Quick add
                  </Button>
                </form>

                {activeGifts.length ? (
                  <>
                    {!activeOwner.wishlistOnly && cap != null ? (
                      <OverBudgetSummaryBanner
                        count={activeGifts.filter((g) => g.priceCents != null && g.priceCents > cap).length}
                        budgetCents={cap}
                        isMine
                      />
                    ) : null}
                    <div className="grid gap-2.5">
                      <AnimatePresence initial={false}>
                        {activeGifts.map((g) => (
                          <GiftCard
                            key={g.id}
                            gift={toGiftT(g, true)}
                            mode="mine"
                            budgetCents={activeOwner.wishlistOnly ? null : cap}
                            onEdit={() => setEditingGift(g)}
                            onToggleStar={() => handleToggleStar(g.id)}
                            onApplyDeal={(deal) => handleApplyDeal(g.id, deal)}
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  </>
                ) : (
                  <Empty
                    icon={<Gift className="h-6 w-6" />}
                    title={`${firstName(activeOwner.name)}'s wishlist is ready`}
                    body="Paste your Apple Note or Samsung Note, upload a screenshot, or drop a single product link above."
                    action={
                      <div className="flex flex-wrap justify-center gap-2">
                        <Button onClick={() => setImporting(true)} icon={<ClipboardPaste className="h-4 w-4 text-gold" />}>
                          Import Apple / Samsung Notes
                        </Button>
                        <Button variant="secondary" onClick={() => setAddingGift(true)} icon={<Plus className="h-4 w-4" />}>
                          Add one gift
                        </Button>
                      </div>
                    }
                  />
                )}
              </div>

              {/* Right Sidebar: Character + Notes */}
              <div className="grid content-start gap-4 lg:sticky lg:top-28">
                <DemoCharacterCard
                  owner={activeOwner}
                  onPick={(key) => {
                    setState((prev) => ({
                      ...prev,
                      people: prev.people.map((p) => (p.id === activeOwner.id ? { ...p, avatar: key } : p)),
                    }));
                  }}
                />
                <DemoNotesCard
                  owner={activeOwner}
                  onSave={(notes) => {
                    setState((prev) => ({
                      ...prev,
                      people: prev.people.map((p) => (p.id === activeOwner.id ? { ...p, notes } : p)),
                    }));
                    toast.ok("Notes saved.");
                  }}
                />
              </div>
            </motion.div>
          ) : null}

          {/* ================= FAMILY LISTS TAB ================= */}
          {tab === "family" ? (
            <motion.div key="family" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {familyPersonId ? (
                (() => {
                  const person = state.people.find((p) => p.id === familyPersonId);
                  if (!person) return null;
                  const pGifts = sortGifts(giftsFor(person.id), familySort, (g) => {
                    const c = claimViewOf(g);
                    return c === "other-reserved" || c === "other-purchased";
                  });
                  const isMatch = myMatch?.id === person.id;
                  return (
                    <div>
                      <button
                        type="button"
                        onClick={() => setFamilyPersonId(null)}
                        className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-pine"
                      >
                        <ArrowLeft className="h-4 w-4" /> Everyone
                      </button>
                      <div className="card mb-4 flex flex-wrap items-center gap-4 p-5">
                        <Avatar name={person.name} avatar={person.avatar} size={56} ring={isMatch} />
                        <div className="min-w-0 flex-1">
                          {isMatch ? (
                            <div className="eyebrow text-coral-2">Your Secret Santa match</div>
                          ) : person.wishlistOnly ? (
                            <div className="eyebrow text-pine-2">Kid&apos;s wishlist</div>
                          ) : null}
                          <div className="font-display text-[30px] font-bold leading-tight text-pine">{person.name}</div>
                          <div className="text-[13px] text-muted">
                            {pGifts.length} {pGifts.length === 1 ? "idea" : "ideas"}
                            {cap != null && !person.wishlistOnly ? `, limit ${formatMoney(cap)}` : ""}
                          </div>
                        </div>
                        {pGifts.length > 1 ? <GiftSortControl value={familySort} onChange={setFamilySort} /> : null}
                        {person.notes ? (
                          <div className="w-full whitespace-pre-line rounded-xl bg-paper p-3 text-[13.5px] text-ink/80 ring-1 ring-[var(--line)]">
                            <div className="eyebrow mb-1 text-muted">Sizes, likes and please-avoids</div>
                            {person.notes}
                          </div>
                        ) : null}
                      </div>
                      {pGifts.length ? (
                        <>
                          {!person.wishlistOnly && cap != null ? (
                            <OverBudgetSummaryBanner
                              count={pGifts.filter((g) => g.priceCents != null && g.priceCents > cap).length}
                              budgetCents={cap}
                            />
                          ) : null}
                          <div className={pGifts.length === 1 ? "grid gap-2.5" : "grid gap-2.5 md:grid-cols-2"}>
                            {pGifts.map((g) => (
                              <GiftCard
                                key={g.id}
                                gift={toGiftT(g)}
                                mode="shop"
                                budgetCents={person.wishlistOnly ? null : cap}
                                claim={claimViewOf(g)}
                                buyerName={buyerNameOf(g)}
                                onShop={(action, priceCents) => handleShop(g, action, priceCents)}
                              />
                            ))}
                          </div>
                        </>
                      ) : (
                        <Empty
                          icon={<Gift className="h-6 w-6" />}
                          title={`${person.name} hasn't added ideas yet`}
                          body={`Switch to ${person.name} to paste their Apple Note, or coordinate gift ideas with the family in the secret chat below.`}
                        />
                      )}
                      <SecretGiftChat
                        recipientName={person.name}
                        currentMemberId={me.id}
                        messages={chatsForRecipient(person.id)}
                        onSend={(body) => handleSendGiftChat(person.id, body)}
                      />
                    </div>
                  );
                })()
              ) : (
                <div>
                  <h2 className="font-display text-[28px] font-bold text-pine">Family wishlists</h2>
                  <p className="mb-4 mt-1 text-[13.5px] text-muted">
                    Tap anyone&apos;s card to view their list and reserve or buy gifts without spoiling their surprise.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {state.people
                      .filter((p) => p.id !== me.id)
                      .sort((a, b) => Number(b.id === myMatch?.id) - Number(a.id === myMatch?.id))
                      .map((p) => {
                        const pGifts = giftsFor(p.id);
                        const open = pGifts.filter((g) => !state.claims.some((c) => c.giftId === g.id)).length;
                        const chatCount = chatsForRecipient(p.id).length;
                        const isMatch = myMatch?.id === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setFamilyPersonId(p.id)}
                            className={`card relative flex items-center gap-3 overflow-hidden p-4 text-left transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lg)] ${
                              isMatch ? "ring-2 ring-gold" : ""
                            }`}
                          >
                            {isMatch ? (
                              <span className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-bl-xl bg-gold px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-pine-3">
                                <Star className="h-3 w-3" /> Your match
                              </span>
                            ) : p.managedByMemberId ? (
                              <span className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-bl-xl bg-teal/45 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-pine-3">
                                <Baby className="h-3 w-3" /> Kid list
                              </span>
                            ) : p.wishlistOnly && !isListOrganizer ? (
                              <span className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-bl-xl bg-teal/35 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-pine-3">
                                Lists only
                              </span>
                            ) : null}
                            <Avatar name={p.name} avatar={p.avatar} size={46} />
                            <div className="min-w-0">
                              <div className="truncate font-display text-[20px] font-bold text-pine">{p.name}</div>
                              <div className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
                                <span>
                                  {pGifts.length
                                    ? `${pGifts.length} ${pGifts.length === 1 ? "idea" : "ideas"}, ${open} still open`
                                    : "No ideas yet"}
                                </span>
                                {chatCount > 0 ? (
                                  <span className="inline-flex items-center gap-0.5 font-semibold text-pine">
                                    <MessageCircle className="h-3 w-3 text-coral-2" /> {chatCount}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </motion.div>
          ) : null}

          {/* ================= MY SHOPPING TAB ================= */}
          {tab === "shopping" ? (
            <motion.div key="shopping" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-5">
              <div className="relative overflow-hidden rounded-[28px] bg-[#122b23] p-6 text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/15 sm:p-7">
                <PolarAuroraSky intensity={0.8} />
                <Snow count={20} />
                <Starburst size={16} className="right-6 top-5" />
                <div className="relative z-10 grid gap-5 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <div className="eyebrow text-gold">{myMatch ? `For ${myMatch.name}` : "Your shopping so far"}</div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-display text-[44px] font-bold leading-none">
                        {formatMoney(myMatch ? spentMatch : spentAll) || "$0"}
                      </span>
                      {cap != null && myMatch ? <span className="text-[15px] text-cream/70">of {formatMoney(cap)}</span> : null}
                    </div>
                    {cap != null && myMatch ? (
                      <div className="mt-4">
                        <CandyBar pct={budgetPct} over={overBudget} dark />
                      </div>
                    ) : null}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[13px] text-cream/75">
                        {!myMatch
                          ? "Draw names first, or reserve extra gifts for anyone in the family now."
                          : overBudget
                            ? `${formatMoney(spentMatch - cap!)} over the limit.`
                            : cap != null
                              ? `${formatMoney(cap - spentMatch)} left to spend on ${firstName(myMatch.name)}.`
                              : "No spending limit set."}
                      </span>
                      {printableTags.length ? (
                        <Button variant="glass" size="sm" onClick={() => setPrintOpen(true)} icon={<Printer className="h-3.5 w-3.5 text-gold" />}>
                          Print gift tags
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-1">
                    <div className="rounded-2xl bg-white/[0.07] px-3.5 py-2.5 ring-1 ring-white/10">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-cream/65">Items</div>
                      <div className="font-display text-[24px] font-bold leading-tight">{myShoppingClaims.length}</div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.07] px-3.5 py-2.5 ring-1 ring-white/10">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-cream/65">Bought</div>
                      <div className="font-display text-[24px] font-bold leading-tight">{boughtCount}</div>
                    </div>
                    <div className="rounded-2xl bg-white/[0.07] px-3.5 py-2.5 ring-1 ring-white/10">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-cream/65">Wrapped</div>
                      <div className="font-display text-[24px] font-bold leading-tight">{wrappedCount}</div>
                    </div>
                  </div>
                </div>
              </div>

              {myShoppingClaims.length ? (
                <>
                  {matchClaims.length ? (
                    <DemoShopGroup
                      title={`For ${myMatch?.name ?? "your match"}`}
                      claims={matchClaims}
                      gifts={state.gifts}
                      people={state.people}
                      onStage={handleStageChange}
                      onPriceLive={handlePriceLive}
                      onPrice={handlePriceUpdate}
                      onRelease={(g) => handleShop(g, "release")}
                    />
                  ) : null}
                  {extraClaims.length ? (
                    <DemoShopGroup
                      title="Extras for others & kids"
                      claims={extraClaims}
                      gifts={state.gifts}
                      people={state.people}
                      onStage={handleStageChange}
                      onPriceLive={handlePriceLive}
                      onPrice={handlePriceUpdate}
                      onRelease={(g) => handleShop(g, "release")}
                    />
                  ) : null}
                </>
              ) : (
                <Empty
                  icon={<ShoppingBag className="h-6 w-6" />}
                  title="Nothing on your shopping list yet"
                  body="Reserve or buy a gift from Family Lists to track shipping, budget, and print North Pole gift tags."
                  action={<Button onClick={() => setTab("family")}>Browse Family Lists</Button>}
                />
              )}
            </motion.div>
          ) : null}

          {/* ================= ORGANIZE TAB (CONTROL ROOM) ================= */}
          {tab === "organize" && me.role === "organizer" ? (
            <motion.div
              key="organize"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]"
            >
              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[28px] font-bold text-pine">Everyone in {state.groupName}</h2>
                    <p className="text-[13px] text-muted">
                      {isListOrganizer
                        ? `${state.people.length} family members & kids`
                        : `${drawPlayers.length} Secret Santa players${
                            state.people.length - drawPlayers.length > 0
                              ? ` · ${state.people.length - drawPlayers.length} ${
                                  state.people.length - drawPlayers.length === 1 ? "kid wishlist" : "kid wishlists"
                                }`
                              : ""
                          }`}{" "}
                      · {state.gifts.length} total wishlist {state.gifts.length === 1 ? "item" : "items"}
                    </p>
                  </div>
                  {!isListOrganizer ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="secondary" size="md" onClick={() => setWizardOpen(true)} icon={<Wand2 className="h-4 w-4 text-coral-2" />}>
                        Setup wizard
                      </Button>
                      {state.drawn ? (
                        <>
                          <Button variant="gold" size="md" onClick={() => setPartyOpen(true)} icon={<PartyPopper className="h-4 w-4" />}>
                            Party Mode
                          </Button>
                          <Button variant="secondary" size="md" onClick={resetDrawPool} icon={<RotateCcw className="h-4 w-4" />}>
                            Reset pool
                          </Button>
                        </>
                      ) : (
                        <Button variant="gold" size="lg" onClick={launchRealDraw} icon={<Sparkles className="h-4 w-4" />}>
                          Draw names
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setWizardOpen(true)} icon={<Wand2 className="h-4 w-4 text-coral-2" />}>
                        Setup wizard
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setTab("family")} icon={<Users className="h-4 w-4" />}>
                        Browse all lists
                      </Button>
                    </div>
                  )}
                </div>

                <div className="mt-4 divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-white">
                  {state.people.map((p) => {
                    const count = giftsFor(p.id).length;
                    return (
                      <div key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                        <div className="flex min-w-[180px] flex-1 items-center gap-3">
                          <Avatar name={p.name} avatar={p.avatar} size={38} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-pine">{p.name}</span>
                              {p.role === "organizer" ? <Pill tone="gold">Organizer</Pill> : null}
                              {p.managedByMemberId ? (
                                <Pill tone="teal">
                                  <Baby className="h-3 w-3" /> Kid wishlist
                                </Pill>
                              ) : p.wishlistOnly && !isListOrganizer ? (
                                <Pill tone="teal">Lists only</Pill>
                              ) : null}
                            </div>
                            <div className="text-[12px] text-muted">
                              {count} {count === 1 ? "gift" : "gifts"} on list
                              {isListOrganizer
                                ? p.managedByMemberId
                                  ? " · Managed kid wishlist"
                                  : " · Shared with family"
                                : p.managedByMemberId
                                  ? " · Managed kid list (skips draw)"
                                  : p.wishlistOnly
                                    ? " · Skips Secret Santa"
                                    : state.drawn
                                      ? " · Envelope sealed"
                                      : " · In Secret Santa draw"}
                            </div>
                          </div>
                        </div>
                        <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                          {p.id !== "sarah" ? (
                            <button
                              type="button"
                              onClick={() => handleToggleWishlistOnly(p.id)}
                              title="Cycle between In Secret Santa, Lists Only (no draw), and Managed Kid List"
                              className={`rounded-lg px-2 py-1 text-[11.5px] font-semibold transition ${
                                p.wishlistOnly
                                  ? "bg-teal/40 text-pine"
                                  : "bg-pine/[0.06] text-muted hover:bg-pine/[0.12] hover:text-pine"
                              }`}
                            >
                              {p.managedByMemberId
                                ? "Kid list ✓"
                                : p.wishlistOnly
                                  ? "Lists only ✓"
                                  : isListOrganizer
                                    ? "Make kid list"
                                    : "Skip draw"}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => copyInviteLink(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-pine/[0.06] px-2 py-1 text-[11.5px] font-semibold text-pine hover:bg-pine/[0.12]"
                            title={`Copy test link as ${p.name}`}
                          >
                            <Copy className="h-3 w-3" /> Link
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              switchPersona(p.id);
                              setTab(!isListOrganizer && state.drawn && !p.wishlistOnly ? "match" : "mine");
                            }}
                            className="rounded-lg bg-gold/25 px-2 py-1 text-[11.5px] font-semibold text-pine hover:bg-gold/40"
                          >
                            View as {firstName(p.name)}
                          </button>
                          {p.id !== "sarah" ? (
                            <button
                              type="button"
                              onClick={() => handleRemovePerson(p.id)}
                              aria-label={`Remove ${p.name}`}
                              className="rounded-lg p-1 text-muted hover:bg-coral/10 hover:text-coral-2"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleAddDemoPerson} className="mt-4 rounded-2xl bg-paper p-4 ring-1 ring-[var(--line)]">
                  <div className="text-[13.5px] font-semibold text-pine">Add another family member or child</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      className="input min-w-[200px] flex-1"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Name..."
                    />
                    <Button type="submit" disabled={!newName.trim()} icon={<UserPlus className="h-4 w-4" />}>
                      Add
                    </Button>
                  </div>
                  <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-muted">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#214337]"
                      checked={newWishlistOnly}
                      onChange={(e) => setNewWishlistOnly(e.target.checked)}
                    />
                    Wishlist-only profile (for kids — excluded from the Secret Santa draw, managed from Sarah&apos;s list)
                  </label>
                </form>
              </div>

              {/* Right Column: Clean Budget + Party Mode / Draw Card */}
              <div className="grid content-start gap-4">
                {!isListOrganizer ? (
                  <div className="relative overflow-hidden rounded-[22px] bg-[#122b23] p-5 text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/20">
                    <PolarAuroraSky intensity={0.85} />
                    <Snow count={14} />
                    <div className="relative z-10">
                      <div className="eyebrow text-gold">
                        {state.drawn ? "Everyone in the room?" : "Ready when you are"}
                      </div>
                      <h3 className="mt-1 font-display text-[22px] font-bold leading-snug">
                        {state.drawn ? "Pass-the-Phone Party Mode" : `Draw names for ${drawPlayers.length}`}
                      </h3>
                      <p className="mt-1.5 text-[13px] text-cream/80">
                        {state.drawn
                          ? "Hand one phone around the dinner table — each person opens their own sealed envelope behind a privacy curtain with zero peeking."
                          : "One tap matches everyone fairly following every rule below — then reveal matches individually or pass the phone around the room."}
                      </p>
                      <div className="mt-4 flex flex-col gap-2">
                        {state.drawn ? (
                          <>
                            <Button
                              variant="gold"
                              size="lg"
                              className="w-full"
                              onClick={() => setPartyOpen(true)}
                              icon={<PartyPopper className="h-4 w-4" />}
                            >
                              Start Party Reveal ({drawPlayers.length})
                            </Button>
                            <Button variant="glass" size="sm" className="w-full" onClick={launchRealDraw} icon={<Sparkles className="h-3.5 w-3.5 text-gold" />}>
                              Redraw fresh names
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="gold"
                            size="lg"
                            className="w-full"
                            onClick={launchRealDraw}
                            icon={<Sparkles className="h-4 w-4" />}
                          >
                            Draw names now
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="card p-5">
                  <h3 className="font-display text-[22px] font-bold text-pine">Spending limit</h3>
                  <p className="mt-1 text-[12.5px] text-muted">Guides everyone&apos;s wishlist and candy-cane budget bar.</p>
                  <div className="mt-3 flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
                      <input
                        className="input pl-7"
                        value={budgetDraft}
                        inputMode="decimal"
                        onChange={(e) => setBudgetDraft(e.target.value)}
                        placeholder="50"
                      />
                    </div>
                    <Button variant="secondary" onClick={handleSaveBudget}>
                      Save
                    </Button>
                  </div>
                </div>
              </div>

              {!isListOrganizer ? (
                <div className="lg:col-span-2">
                  <RestrictionsManager
                    people={drawPlayers}
                    edges={restrictionEdges}
                    locked={state.drawn}
                    noSwapPairs={state.noSwapPairs}
                    onAddPair={handleAddRulePair}
                    onRemoveRule={handleRemoveRulePair}
                    footer={
                      <label
                        className={`flex items-center gap-2 text-[13px] font-medium text-pine ${
                          state.drawn ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#214337]"
                          disabled={state.drawn}
                          checked={state.noSwapPairs}
                          onChange={(e) => setState((prev) => ({ ...prev, noSwapPairs: e.target.checked }))}
                        />
                        No swapping pairs (prevent A ↔ B)
                      </label>
                    }
                  />
                </div>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-card/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md sm:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around">
          {DEMO_TABS.map((t) => {
            if (t.id === "organize" && me.role !== "organizer") return null;
            if (t.id === "match" && hideMatchTab) return null;
            const active = tab === t.id;
            const badge =
              t.id === "mine" && unansweredForMe > 0
                ? unansweredForMe
                : t.id === "shopping" && myShoppingClaims.length > 0
                  ? myShoppingClaims.length
                  : 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  if (t.id !== "family") setFamilyPersonId(null);
                }}
                className={`relative flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                  active ? "text-pine" : "text-muted"
                }`}
              >
                <span className="relative">
                  <t.icon className={`h-5 w-5 ${active ? "text-coral-2" : ""}`} />
                  {badge > 0 ? (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[9.5px] font-bold text-white">
                      {badge}
                    </span>
                  ) : null}
                </span>
                {t.label.replace("My ", "")}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <GiftForm
        open={addingGift}
        onClose={() => setAddingGift(false)}
        exchangeId="demo"
        budgetCents={activeOwner.wishlistOnly ? null : cap}
        onDemoSave={handleSaveGift}
      />
      <GiftForm
        open={!!editingGift}
        onClose={() => setEditingGift(null)}
        exchangeId="demo"
        gift={editingGift ? toGiftT(editingGift) : null}
        budgetCents={activeOwner.wishlistOnly ? null : cap}
        onDemoSave={handleSaveGift}
        onDemoDelete={handleDeleteGift}
      />
      <ImportDialog
        open={importing}
        onClose={() => {
          setImporting(false);
          setImportSeed(undefined);
        }}
        exchangeId="demo"
        targetName={isManagingKid ? firstName(activeOwner.name) : undefined}
        initialText={importSeed}
        room={MAX_GIFTS - activeGifts.length}
        budgetCents={activeOwner.wishlistOnly ? null : cap}
        onDemoCommit={handleImportCommit}
      />
      <PrintTagsModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        tags={printableTags}
        buyerName={me.name}
        year={state.year}
      />
      <SetupWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        exchangeTitle={`${state.groupName} Christmas ${state.year}`}
        isWishlistOnlyMode={isListOrganizer}
        drawn={state.drawn}
        people={state.people}
        budgetCents={state.budgetCents}
        noSwapPairs={state.noSwapPairs}
        edges={restrictionEdges}
        onAddMembers={handleWizardAddMembers}
        onSaveSettings={handleWizardSaveSettings}
        onAddRestriction={handleAddRulePair}
        onRemoveRestriction={handleRemoveRulePair}
        onDrawNow={launchRealDraw}
      />
      <PassPhonePartyModal
        open={partyOpen}
        onClose={() => setPartyOpen(false)}
        exchangeTitle={`${state.groupName} Christmas ${state.year}`}
        players={drawPlayers.map((p) => ({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          revealed: !!state.revealed[p.id],
        }))}
        hideSoundButton
        onRevealPlayer={async (player) => {
          const recipId = state.matches[player.id];
          const recip = state.people.find((p) => p.id === recipId);
          if (!recip) throw new Error("Draw names first to launch Party Mode!");
          setState((prev) => ({
            ...prev,
            revealed: { ...prev.revealed, [player.id]: true },
          }));
          return {
            giverName: player.name,
            recipientId: recip.id,
            recipientName: recip.name,
            budgetCents: state.budgetCents,
          };
        }}
      />
      <DrawCeremony
        open={ceremonyOpen}
        people={drawPlayers}
        onDone={() => {
          setCeremonyOpen(false);
          setAutoOpenEnvelope(true);
          setTab("match");
        }}
      />
    </div>
  );
}

function DemoCharacterCard({ owner, onPick }: { owner: DemoPerson; onPick: (key: string) => void }) {
  const current = characterFor(owner.name, owner.avatar).key;
  const [burst, setBurst] = useState(0);
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <div className="relative">
          <SparkleBurst burstKey={burst} />
          <Avatar name={owner.name} avatar={owner.avatar} size={46} />
        </div>
        <div>
          <div className="font-display text-[20px] font-bold text-pine">{firstName(owner.name)}&apos;s character</div>
          <p className="text-[12.5px] text-muted">Tap to pick a North Pole avatar.</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2">
        {CHARACTERS.map((c) => {
          const on = c.key === current;
          return (
            <button
              key={c.key}
              type="button"
              title={c.label}
              onClick={() => {
                if (c.key === current) return;
                onPick(c.key);
                setBurst((b) => b + 1);
                playPop();
              }}
              className={`mx-auto rounded-full transition ${on ? "ring-2 ring-coral ring-offset-2 ring-offset-card" : "opacity-80 hover:opacity-100"}`}
            >
              <Character name={owner.name} avatar={c.key} size={38} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DemoNotesCard({ owner, onSave }: { owner: DemoPerson; onSave: (notes: string) => void }) {
  const [notes, setNotes] = useState(owner.notes);
  const [lastKey, setLastKey] = useState(`${owner.id}:${owner.notes}`);
  const curKey = `${owner.id}:${owner.notes}`;
  if (curKey !== lastKey) {
    setLastKey(curKey);
    setNotes(owner.notes);
  }
  const dirty = notes !== owner.notes;
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2">
        <NotebookPen className="h-4 w-4 text-coral-2" />
        <div className="font-display text-[20px] font-bold text-pine">Sizes, likes &amp; avoids</div>
      </div>
      <textarea
        className="input mt-2.5 min-h-[126px] resize-y text-[13.5px]"
        value={notes}
        maxLength={MAX_NOTES}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={"Shirt: L, shoes: 10.5\nLoves: coffee, golf\nAvoid: scented candles"}
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-[11.5px] text-muted">
          {notes.length} / {MAX_NOTES}
        </span>
        <Button size="sm" disabled={!dirty} onClick={() => onSave(notes)}>
          {dirty ? "Save notes" : "Saved"}
        </Button>
      </div>
    </div>
  );
}

function DemoShopGroup({
  title,
  claims,
  gifts,
  people,
  onStage,
  onPriceLive,
  onPrice,
  onRelease,
}: {
  title: string;
  claims: DemoClaim[];
  gifts: DemoGift[];
  people: DemoPerson[];
  onStage: (claimId: string, stage: ShopStage) => void;
  onPriceLive: (claimId: string, raw: string) => void;
  onPrice: (claimId: string, raw: string) => void;
  onRelease: (gift: DemoGift) => void;
}) {
  return (
    <div>
      <h3 className="mb-2 font-display text-[22px] font-bold text-pine">{title}</h3>
      <div className="card divide-y divide-[var(--line)] overflow-hidden">
        {claims.map((c) => {
          const gift = gifts.find((g) => g.id === c.giftId);
          const rec = people.find((p) => p.id === c.recipientId);
          if (!gift || !rec) return null;
          return (
            <DemoShopRow
              key={c.id}
              claim={c}
              gift={gift}
              recipient={rec}
              onStage={(st) => onStage(c.id, st)}
              onPriceLive={(raw) => onPriceLive(c.id, raw)}
              onPrice={(raw) => onPrice(c.id, raw)}
              onRelease={() => onRelease(gift)}
            />
          );
        })}
      </div>
    </div>
  );
}

function DemoShopRow({
  claim,
  gift,
  recipient,
  onStage,
  onPriceLive,
  onPrice,
  onRelease,
}: {
  claim: DemoClaim;
  gift: DemoGift;
  recipient: DemoPerson;
  onStage: (stage: ShopStage) => void;
  onPriceLive: (raw: string) => void;
  onPrice: (raw: string) => void;
  onRelease: () => void;
}) {
  const [price, setPrice] = useState(claim.priceCents != null ? String(claim.priceCents / 100) : "");
  const [lastPrice, setLastPrice] = useState(claim.priceCents);
  if (claim.priceCents !== lastPrice) {
    setLastPrice(claim.priceCents);
    setPrice(claim.priceCents != null ? String(claim.priceCents / 100) : "");
  }
  return (
    <div className="px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="relative shrink-0">
            {gift.url ? (
              <a
                href={gift.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                aria-label={`View ${gift.title}`}
                className="block h-14 w-14 overflow-hidden rounded-xl border border-[var(--line)] bg-white transition hover:border-pine/40 hover:ring-2 hover:ring-gold/70"
              >
                <Thumb
                  gift={{
                    title: gift.title,
                    url: gift.url ?? undefined,
                    store: gift.store ?? undefined,
                    imageUrl: gift.imageUrl ?? undefined,
                  }}
                  compact
                />
              </a>
            ) : (
              <div className="h-14 w-14 overflow-hidden rounded-xl border border-[var(--line)] bg-white">
                <Thumb
                  gift={{
                    title: gift.title,
                    url: gift.url ?? undefined,
                    store: gift.store ?? undefined,
                    imageUrl: gift.imageUrl ?? undefined,
                  }}
                  compact
                />
              </div>
            )}
            <span className="pointer-events-none absolute -bottom-1.5 -right-1.5 rounded-full ring-2 ring-card">
              <Avatar name={recipient.name} avatar={recipient.avatar} size={22} />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1.5">
              {gift.url ? (
                <a
                  href={gift.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink hover:text-pine hover:underline decoration-gold/80 underline-offset-2 sm:truncate"
                >
                  {gift.title}
                </a>
              ) : (
                <span className="line-clamp-2 text-[14px] font-semibold leading-snug sm:truncate">{gift.title}</span>
              )}
              {gift.url ? (
                <a
                  href={gift.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="mt-0.5 shrink-0 text-muted hover:text-pine"
                  aria-label="Open product link"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>
            <div className="text-[12.5px] text-muted">for {recipient.name}</div>
          </div>
        </div>
        <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
          <div className="relative w-24">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">$</span>
            <input
              className="input py-1.5 pl-6 text-[13.5px]"
              value={price}
              inputMode="decimal"
              aria-label="Price paid"
              onChange={(e) => {
                setPrice(e.target.value);
                onPriceLive(e.target.value);
              }}
              onBlur={() => onPrice(price)}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
          </div>
          <Button size="sm" variant="ghost" onClick={onRelease}>
            {claim.status === "purchased" ? "Undo" : "Release"}
          </Button>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-0 sm:pl-[68px]">
        {STAGES.map((st) => {
          const active = claim.stage === st.key;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => !active && onStage(st.key)}
              className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold transition ${
                active
                  ? st.key === "wrapped"
                    ? "bg-gold text-pine-3 shadow-sm"
                    : "bg-pine text-cream"
                  : "bg-pine/[0.06] text-muted hover:bg-pine/[0.12] hover:text-pine"
              }`}
            >
              {st.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DemoSoundButton() {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => false);
  return (
    <button
      type="button"
      onClick={() => {
        const next = !on;
        setSoundOn(next);
        if (next) {
          primeAudio();
          playPop();
        }
      }}
      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-card px-2.5 text-[12.5px] font-semibold text-pine hover:bg-pine/[0.06]"
      aria-label={on ? "Mute sound effects" : "Enable sound effects"}
      title={on ? "Sound on" : "Sound off"}
    >
      {on ? <Volume2 className="h-4 w-4 text-coral-2" /> : <VolumeX className="h-4 w-4 text-muted" />}
      <span className="hidden md:inline">{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}
