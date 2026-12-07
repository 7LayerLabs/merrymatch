import type { InstantRules } from "@instantdb/react";

// Browsers can only READ. All writes go through /api/* with the admin SDK.
const NO_WRITES = { create: "false", update: "false", delete: "false" };

const rules = {
  $default: { allow: { $default: "false" } },
  attrs: { allow: { $default: "false" } },
  $users: {
    // First-time sign-in (email code or Google) makes Instant create the $users row, and Instant 1.x
    // checks that write against this rule. "false" made new people see "Permission denied: not perms-pass?".
    // A user can only create their own row (row id is the auth id); update and delete stay blocked.
    allow: { view: "auth.id == data.id", create: "auth.id == data.id", update: "false", delete: "false" },
  },
  groups: {
    allow: { view: "auth.id in data.ref('members.user.id')", ...NO_WRITES },
  },
  exchanges: {
    allow: { view: "auth.id in data.ref('group.members.user.id')", ...NO_WRITES },
  },
  members: {
    allow: { view: "auth.id in data.ref('group.members.user.id')", ...NO_WRITES },
    fields: {
      // Only the organizer and the person themself see an email address.
      email: "auth.id in data.ref('user.id') || auth.id in data.ref('group.admins.id')",
    },
  },
  invites: {
    allow: { view: "false", ...NO_WRITES },
  },
  exclusions: {
    allow: { view: "auth.id in data.ref('exchange.group.members.user.id')", ...NO_WRITES },
  },
  assignments: {
    // Your own match only. The organizer sees all matches only after breaking the seal,
    // and breaking the seal is announced to everyone.
    allow: {
      view: "auth.id in data.ref('giver.user.id') || (auth.id in data.ref('exchange.group.admins.id') && true in data.ref('exchange.sealOpen'))",
      ...NO_WRITES,
    },
  },
  gifts: {
    allow: { view: "auth.id in data.ref('exchange.group.members.user.id')", ...NO_WRITES },
  },
  claims: {
    // Everyone in the group EXCEPT the person who wished for it.
    allow: {
      view: "auth.id in data.ref('exchange.group.members.user.id') && !(auth.id in data.ref('gift.owner.user.id'))",
      ...NO_WRITES,
    },
  },
  claimBuyers: {
    allow: { view: "auth.id in data.ref('buyer.user.id')", ...NO_WRITES },
  },
  secretQuestions: {
    // Only the Secret Santa who asked and the recipient can view; askerUserId is stripped for the recipient.
    allow: {
      view: "auth.id == data.askerUserId || auth.id in data.ref('recipient.user.id')",
      ...NO_WRITES,
    },
    fields: {
      askerUserId: "auth.id == data.askerUserId",
    },
  },
  giftChats: {
    // Everyone in the family EXCEPT the person this gift chat is about!
    // The recipient can never read a single message about their own gifts.
    allow: {
      view: "auth.id in data.ref('exchange.group.members.user.id') && !(auth.id in data.ref('recipient.user.id'))",
      ...NO_WRITES,
    },
  },
} satisfies InstantRules;

export default rules;
