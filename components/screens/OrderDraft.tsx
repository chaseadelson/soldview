"use client";
// "What do you need?" — shows the agent's sentence and the order drafted from it.
// Use it after your "Draft my order from the sentence" step returns its fields.
import Link from "next/link";
import s from "./sv.module.css";
import { ArrowIcon, BackIcon, SparkIcon } from "./icons";

export type DraftField = { label: string; value: string };
/** The placement question under the drafted fields: tappable answers
 *  instead of a read-only row. `selected` is one of `options`,
 *  "Other" (free text in `otherText`), or "" when unanswered —
 *  unanswered is fine, booking doesn't block on it. */
export type PlacementQuestion = {
  options: string[];
  selected: string;
  otherText: string;
  onSelect: (option: string) => void;
  onOtherTextChange: (text: string) => void;
};
export type SuggestedInstaller = {
  name: string;
  initials: string;
  subtitle?: string; // e.g. "Your regular · 14 jobs together"
  tag?: string; // e.g. "Free Sat"
};

type Props = {
  sentence: string;
  fields: DraftField[]; // Service, Property, Date, Equipment...
  /** Placement asked as a question, not a field row. When the
   *  sentence named a placement it arrives preselected here. */
  placement?: PlacementQuestion;
  installer?: SuggestedInstaller;
  price: string; // "$75"
  priceNote?: string; // "No per-job fee"
  backHref?: string;
  editHref?: string; // your existing 5-step form, prefilled
  /** Soldview wiring: when given, Edit calls back instead of linking —
   *  the 5-step form is this same page's state, so editing switches
   *  views in place rather than navigating (which would lose the draft). */
  onEdit?: () => void;
  onBook: () => void;
  booking?: boolean;
};

export default function OrderDraft({
  sentence, fields, placement, installer, price, priceNote, backHref = "/agent", editHref, onEdit, onBook, booking,
}: Props) {
  return (
    <div className={s.screen}>
      <div className={s.topbar}>
        <Link href={backHref} aria-label="Back" className={s.ghostBack}><BackIcon /></Link>
        <p className={s.eyebrow}>New order</p>
      </div>

      <div className={s.body}>
        <h1 className={s.title}>What do you <em>need?</em></h1>
        <div className={s.bubble}>{sentence}</div>

        <p className={`${s.drafted} ${s.in1}`}><SparkIcon /> Drafted your order</p>

        <div className={`${s.fields} ${s.in2}`}>
          {fields.map((f) => (
            <div key={f.label} className={s.fieldRow}>
              <span className={s.fieldLabel}>{f.label}</span>
              <span className={s.fieldValue}>{f.value}</span>
            </div>
          ))}
        </div>

        {placement && (
          <div className={`${s.placementCard} ${s.in2}`}>
            <p className={s.placementQ}>
              <span className={s.fieldLabel}>Placement</span>
              Where should the sign go?
            </p>
            <div className={s.chipRow}>
              {[...placement.options, "Other"].map((option) => (
                <button
                  key={option}
                  type="button"
                  className={
                    placement.selected === option
                      ? `${s.chip} ${s.chipActive}`
                      : s.chip
                  }
                  onClick={() => placement.onSelect(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            {placement.selected === "Other" && (
              <input
                type="text"
                value={placement.otherText}
                onChange={(e) => placement.onOtherTextChange(e.target.value)}
                placeholder="Where should it go?"
                aria-label="Placement — other"
                className={s.placementInput}
              />
            )}
          </div>
        )}

        {installer && (
          <div className={`${s.installerPick} ${s.personRow} ${s.in3}`}>
            <span className={s.avatar}>{installer.initials}</span>
            <div className={s.personText}>
              <p className={s.personName}>{installer.name}</p>
              {installer.subtitle && <p className={s.personSub}>{installer.subtitle}</p>}
            </div>
            {installer.tag && <span className={s.pill}>{installer.tag}</span>}
          </div>
        )}

        {onEdit ? (
          <button type="button" onClick={onEdit} className={s.link} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit", textAlign: "left" }}>
            Edit details or pick someone else
          </button>
        ) : (
          editHref && <Link href={editHref} className={s.link}>Edit details or pick someone else</Link>
        )}
      </div>

      <div className={s.footer}>
        <div style={{ flex: 1 }}>
          <p className={s.price}>{price}</p>
          {priceNote && <p className={s.priceNote}>{priceNote}</p>}
        </div>
        <button type="button" className={s.primaryBtn} onClick={onBook} disabled={booking}>
          {booking ? "Booking…" : "Book it"} <ArrowIcon />
        </button>
      </div>
    </div>
  );
}
