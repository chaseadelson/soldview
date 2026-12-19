// "Your signs": map on top, one card per sign with status color and days up.
// The first For-sale sign gets the actions; tap any card to expand its actions.
"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import s from "./sv.module.css";
import { CheckIcon, PlusIcon } from "./icons";

export type SignStatus = "for_sale" | "pending" | "sold";
export type Sign = {
  id: string;
  address: string;
  status: SignStatus;
  installedAt: string | Date; // used for the "15d" counter
  detail?: string; // e.g. "solar light", "rider added Dec 10", "removal booked Mon"
  riderHref?: string; // e.g. `/order?riderOf=${id}`
  removeHref?: string; // e.g. `/order?removalOf=${id}`
};

const LABEL: Record<SignStatus, string> = { for_sale: "For sale", pending: "Under contract", sold: "Sold" };

function daysSince(d: string | Date) {
  const ms = Date.now() - new Date(d).getTime();
  return Math.max(0, Math.floor(ms / 86_400_000));
}

type Props = {
  signs: Sign[];
  map?: ReactNode; // your map with pins; colors: for_sale #1D4634, pending #B8862B, sold #C2562F
  newOrderHref?: string;
  onMarkSold: (sign: Sign) => void;
};

export default function SignsBoard({ signs, map, newOrderHref = "/order", onMarkSold }: Props) {
  const [open, setOpen] = useState<string | null>(signs.find((x) => x.status === "for_sale")?.id ?? null);

  return (
    <div className={s.screen}>
      <div className={s.signsHead}>
        <div>
          <p className={s.eyebrow}>In the ground</p>
          <h1 className={s.title} style={{ marginTop: 4 }}>Your signs</h1>
        </div>
        <Link href={newOrderHref} aria-label="New order" className={s.iconBtnSolid}><PlusIcon /></Link>
      </div>

      <div className={s.signsMap}>
        {map ?? <div className={s.placeholderMap} aria-hidden="true" />}
        <div className={s.legend}>
          <span><i className={`${s.dot} ${s.forSale}`} />For sale</span>
          <span><i className={`${s.dot} ${s.pending}`} />Pending</span>
          <span><i className={`${s.dot} ${s.sold}`} />Sold</span>
        </div>
      </div>

      <ul className={s.signList}>
        {signs.map((sign) => {
          const days = daysSince(sign.installedAt);
          const isOpen = open === sign.id && sign.status !== "sold";
          const sub = [LABEL[sign.status], sign.status === "for_sale" ? `up ${days} days` : null, sign.detail]
            .filter(Boolean)
            .join(" · ");
          return (
            <li key={sign.id} className={s.signCard}>
              <button
                type="button"
                className={s.signTop}
                onClick={() => setOpen(isOpen ? null : sign.id)}
                aria-expanded={isOpen}
                style={{ all: "unset", display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}
              >
                <span
                  className={`${s.dot} ${sign.status === "for_sale" ? s.forSale : sign.status === "pending" ? s.pending : s.sold}`}
                />
                <span className={s.personText}>
                  <span className={s.personName} style={{ display: "block" }}>{sign.address}</span>
                  <span className={`${s.personSub} ${sign.status === "sold" ? s.soldText : ""}`} style={{ display: "block" }}>
                    {sub}
                  </span>
                </span>
                <span className={s.days}>{days}d</span>
              </button>

              {isOpen && (
                <div className={s.signActions}>
                  <button type="button" className={s.markSold} onClick={() => onMarkSold(sign)}>
                    <CheckIcon /> Mark as sold
                  </button>
                  {sign.riderHref && <Link href={sign.riderHref} className={s.outlineBtn}>Rider</Link>}
                  {sign.removeHref && <Link href={sign.removeHref} className={s.outlineBtn}>Remove</Link>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
