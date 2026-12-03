/**
 * lib/photoSlot.ts — which ONE photo a job needs, by service.
 *
 * Chase's field rule (2026-12-03): an install order asks only for the
 * before photo, a removal only for the after photo, everything else
 * takes a single job photo (stored in the before column). Shared by
 * the server-rendered job page and the client upload component.
 */

import type { ServiceId } from "./config";

export type PhotoKind = "before" | "after";

export function photoSlotFor(service: ServiceId): {
  kind: PhotoKind;
  label: string;
} {
  if (service === "installation")
    return { kind: "before", label: "Before photo" };
  if (service === "removal") return { kind: "after", label: "After photo" };
  return { kind: "before", label: "Job photo" };
}
