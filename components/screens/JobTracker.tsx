"use client";
// Job page: map on top, sheet with the stage, installer and the agent's note.
// Pass your own map (Mapbox, Google, Leaflet…) as `map`. Without one it shows a
// plain placeholder. "Arriving in X min" only shows when you pass etaMinutes.
import Link from "next/link";
import type { ReactNode } from "react";
import s from "./sv.module.css";
import { BackIcon, ChatIcon, LockIcon, PhoneIcon } from "./icons";

export type JobStage = "accepted" | "en_route" | "arrived" | "done";
const STAGES: { key: JobStage; label: string }[] = [
  { key: "accepted", label: "Accepted" },
  { key: "en_route", label: "En route" },
  { key: "arrived", label: "Arrived" },
  { key: "done", label: "Done" },
];

const HEADLINE: Record<JobStage, string> = {
  accepted: "Accepted",
  en_route: "On the way",
  arrived: "Installer is here",
  done: "Done — photo verified",
};

type Props = {
  stage: JobStage;
  address: string;
  service: string; // "Installation"
  etaMinutes?: number;
  installer: { name: string; initials: string; subtitle?: string; phone?: string };
  agentNote?: string;
  map?: ReactNode;
  backHref?: string;
  onMessage?: () => void;
};

export default function JobTracker({
  stage, address, service, etaMinutes, installer, agentNote, map, backHref = "/agent", onMessage,
}: Props) {
  const current = STAGES.findIndex((x) => x.key === stage);

  return (
    <div className={s.screen}>
      <div className={s.mapArea}>
        {map ?? <div className={s.placeholderMap} aria-hidden="true" />}
        <Link href={backHref} aria-label="Back" className={s.floatingBack}><BackIcon size={20} /></Link>
      </div>

      <div className={s.sheet}>
        <div className={s.grabber} />
        <div>
          <p className={s.stageLabel}>{STAGES[current].label}</p>
          <h1 className={s.title} style={{ marginTop: 4 }}>
            {stage === "en_route" && etaMinutes != null ? (
              <>Arriving in <em style={{ color: "inherit" }}>{etaMinutes} min</em></>
            ) : (
              HEADLINE[stage]
            )}
          </h1>
          <p className={s.personSub} style={{ marginTop: 6, fontSize: 14 }}>{address} · {service}</p>
        </div>

        <ol className={s.stages} aria-label={`Progress: ${STAGES[current].label}`}>
          {STAGES.map((st, i) => (
            <li
              key={st.key}
              className={`${s.stage} ${i < current || stage === "done" ? s.stageDone : ""} ${i === current && stage !== "done" ? s.stageNow : ""}`}
            >
              <span className={s.stageBar} />
              {st.label}
            </li>
          ))}
        </ol>

        <div className={`${s.card} ${s.personRow}`}>
          <span className={s.avatar}>{installer.initials}</span>
          <div className={s.personText}>
            <p className={s.personName}>{installer.name}</p>
            {installer.subtitle && <p className={s.personSub}>{installer.subtitle}</p>}
          </div>
          {onMessage && (
            <button type="button" aria-label="Message installer" className={s.iconBtn} onClick={onMessage}>
              <ChatIcon />
            </button>
          )}
          {installer.phone && (
            <a href={`tel:${installer.phone}`} aria-label="Call installer" className={s.iconBtnSolid}>
              <PhoneIcon />
            </a>
          )}
        </div>

        {agentNote && (
          <div className={s.note}>
            <LockIcon />
            <p style={{ margin: 0 }}>Your note: <strong>{agentNote}</strong> The installer can see it.</p>
          </div>
        )}
      </div>
    </div>
  );
}
