/**
 * Per-request client dataset.
 *
 * Pages read from here instead of importing module-level constants, so the
 * figures on screen always belong to the signed-in account. A client who has
 * just registered has no accounts, no positions and no history yet — every
 * aggregate is zero and every register is empty until the account is funded.
 */

import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "@/lib/auth/user";
import type { Account, Currency, Holding, MessageBody, Statement, Transaction } from "@/lib/client-data";

export type ClientProfile = {
  displayName: string;
  initials: string;
  clientNumber: string;
  email: string;
  mobile: string;
  segment: string;
  relationshipSince: string;
  riskProfile: string;
  baseCurrency: Currency;
  advisor: string;
  advisorInitials: string;
  valuationDate: string;
  lastLogin: string;
};

export type ClientDataset = {
  client: ClientProfile;
  summary: {
    totalWealth: number;
    totalWealthChange: number;
    totalWealthChangePct: number;
    totalWealthChangePeriod: string;
    invested: number;
    cash: number;
    deposits: number;
    portfolioDayChange: number;
    portfolioDayChangePct: number;
    ytdReturnPct: number;
    benchmarkYtdPct: number;
    oneYearReturnPct: number;
    mtdReturnPct: number;
    incomeYtd: number;
    unrealised: number;
    mandate: string;
    wealthTrend: number[];
    benchmarkTrend: number[];
  };
  accounts: Account[];
  holdings: Holding[];
  transactions: Transaction[];
  statements: Statement[];
  performanceSeries: { label: string; portfolio: number; benchmark: number }[];
  allocation: { label: string; value: number; amount: number; color: string }[];
  documents: { id: string; name: string; category: string; addedOn: string; fileType: string; size: string }[];
  notifications: { id: string; title: string; category: string; receivedOn: string; receivedAt: string; read: boolean }[];
  messageThreads: { id: string; subject: string; participant: string; lastUpdate: string; unread: number; snippet: string }[];
  messageBodies: Record<string, MessageBody[]>;
  profileSections: { title: string; rows: string[][] }[];
  investedBase: number;
  assetsBase: number;
  liabilitiesBase: number;
};

const ADVISOR = "Elena Marchetti";
const ADVISOR_INITIALS = "EM";

function emptyDataset(user: SessionUser): ClientDataset {
  const client: ClientProfile = {
    displayName: user.displayName,
    initials: user.initials,
    clientNumber: user.clientNumber,
    email: user.email,
    mobile: "",
    segment: "Private Client",
    relationshipSince: user.relationshipSince,
    riskProfile: "Not assessed",
    baseCurrency: "USD",
    advisor: ADVISOR,
    advisorInitials: ADVISOR_INITIALS,
    valuationDate: "Not yet valued",
    lastLogin: user.lastLogin
  };

  return {
    client,
    summary: {
      totalWealth: 0,
      totalWealthChange: 0,
      totalWealthChangePct: 0,
      totalWealthChangePeriod: "—",
      invested: 0,
      cash: 0,
      deposits: 0,
      portfolioDayChange: 0,
      portfolioDayChangePct: 0,
      ytdReturnPct: 0,
      benchmarkYtdPct: 0,
      oneYearReturnPct: 0,
      mtdReturnPct: 0,
      incomeYtd: 0,
      unrealised: 0,
      mandate: "Not assigned",
      wealthTrend: [],
      benchmarkTrend: []
    },
    accounts: [],
    holdings: [],
    transactions: [],
    statements: [],
    performanceSeries: [],
    allocation: [],
    documents: [],
    notifications: [],
    messageThreads: [],
    messageBodies: {},
    profileSections: [
      {
        title: "Identity",
        rows: [
          ["Full name", user.displayName],
          ["Date of birth", "Not provided"],
          ["Nationality", "Not provided"],
          ["Country of residence", "Not provided"]
        ]
      },
      {
        title: "Contact",
        rows: [
          ["Email", user.email],
          ["Mobile", "Not provided"],
          ["Preferred language", "English"],
          ["Preferred contact", "Secure message"]
        ]
      },
      {
        title: "Relationship",
        rows: [
          ["Client number", user.clientNumber],
          ["Relationship since", user.relationshipSince],
          ["Advisor", ADVISOR],
          ["Service tier", client.segment]
        ]
      },
      {
        title: "Compliance",
        rows: [
          ["KYC status", "Not started"],
          ["KYC review due", "—"],
          ["Risk profile", client.riskProfile],
          ["Source of funds", "Not provided"]
        ]
      }
    ],
    investedBase: 0,
    assetsBase: 0,
    liabilitiesBase: 0
  };
}

/** Resolve the dataset for the signed-in account, or send the visitor to sign in. */
export async function getClientDataset(): Promise<ClientDataset> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  return emptyDataset(user);
}