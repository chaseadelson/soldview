/**
 * Morning load list (agent experience round 2, routes + inventory).
 *
 * Data-model honesty: jobs name equipment TYPES in their order notes
 * ("Vinyl post", "Sign panel", …) — never a specific asset id. So the
 * load list works at the equipment-type level and says so: for each
 * stop it lists the types to load, then checks the installer's asset
 * records by type and flags the exceptions the doc asks for —
 * a needed type whose units are all still out on other listings
 * (status "installed"), or a type with no asset record at all.
 */

export interface LoadAssetLike {
  type: string;
  status: string;
}

export interface LoadStopLike {
  id: string;
  service: string;
  address: string;
  city: string;
  equipment: string[];
}

type NeedKey = "post" | "panel" | "rider" | "solar" | "lockbox";

/** Map an order-form equipment name to the need it represents. */
export function needKeyForEquipment(name: string): NeedKey | null {
  const n = name.toLowerCase();
  if (n.includes("post")) return "post";
  if (n.includes("panel")) return "panel";
  if (n.includes("rider")) return "rider";
  if (n.includes("solar")) return "solar";
  if (n.includes("lockbox") || n.includes("lock box")) return "lockbox";
  return null;
}

/** Does an inventory asset's free-text type cover this need? */
export function assetMatchesNeed(assetType: string, key: NeedKey): boolean {
  const t = assetType.toLowerCase();
  if (key === "lockbox") return t.includes("lockbox") || t.includes("lock box");
  return t.includes(key);
}

const NEED_LABEL: Record<NeedKey, string> = {
  post: "post",
  panel: "sign panel",
  rider: "rider",
  solar: "solar light",
  lockbox: "lockbox",
};

export interface StopLoad {
  stop: LoadStopLike;
  /** Equipment names to load for this stop (empty for removals). */
  needs: string[];
}

export interface DayLoadList {
  loads: StopLoad[];
  /** Removal stops — gear coming back, nothing to load. */
  returns: LoadStopLike[];
  totalItems: number;
  exceptions: string[];
  brief: string;
}

export function buildDayLoadList(
  stops: LoadStopLike[],
  assets: LoadAssetLike[],
): DayLoadList {
  const outbound = stops.filter((s) => s.service !== "removal");
  const returns = stops.filter((s) => s.service === "removal");
  const loads: StopLoad[] = outbound.map((stop) => ({
    stop,
    needs: stop.equipment,
  }));
  const totalItems = loads.reduce((n, l) => n + l.needs.length, 0);

  const exceptions: string[] = [];

  // Stops that name no equipment at all — the list can't verify them.
  for (const l of loads) {
    if (l.needs.length === 0) {
      exceptions.push(
        `${l.stop.address}, ${l.stop.city} lists no equipment on the order — check the job before you roll.`,
      );
    }
  }

  // Aggregate demand per need key (one unit per stop per key).
  const demand = new Map<NeedKey, { stops: number; sampleName: string }>();
  for (const l of loads) {
    const seen = new Set<NeedKey>();
    for (const name of l.needs) {
      const key = needKeyForEquipment(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const entry = demand.get(key) ?? { stops: 0, sampleName: name };
      entry.stops += 1;
      demand.set(key, entry);
    }
  }

  for (const [key, { stops: needed, sampleName }] of demand) {
    const matching = assets.filter((a) => assetMatchesNeed(a.type, key));
    const onHand = matching.filter(
      (a) => a.status === "available" || a.status === "reserved",
    ).length;
    const stillOut = matching.filter((a) => a.status === "installed").length;
    if (onHand >= needed) continue;
    const short = needed - onHand;
    if (matching.length === 0) {
      exceptions.push(
        `No ${NEED_LABEL[key]} in inventory — ${needed} stop${needed === 1 ? "" : "s"} need${needed === 1 ? "s" : ""} one today (order lists "${sampleName}"). Add the asset or check the truck.`,
      );
    } else if (stillOut > 0) {
      exceptions.push(
        `${short} × ${NEED_LABEL[key]} short: ${stillOut} still out on other listings and only ${onHand} in storage for ${needed} stop${needed === 1 ? "" : "s"} today.`,
      );
    } else {
      exceptions.push(
        `${short} × ${NEED_LABEL[key]} short: ${needed} needed today, ${onHand} in storage.`,
      );
    }
  }

  const briefParts = [
    `${stops.length} stop${stops.length === 1 ? "" : "s"}`,
    `${totalItems} item${totalItems === 1 ? "" : "s"} to load`,
  ];
  if (returns.length > 0) {
    briefParts.push(
      `${returns.length} pickup${returns.length === 1 ? "" : "s"} coming back`,
    );
  }
  briefParts.push(
    exceptions.length === 0
      ? "all gear accounted for"
      : `${exceptions.length} exception${exceptions.length === 1 ? "" : "s"}`,
  );

  return {
    loads,
    returns,
    totalItems,
    exceptions,
    brief: briefParts.join(" · "),
  };
}
