/**
 * lib/gear.ts — the installer gear-up list (owner's call, Jan 1,
 * 2027): installers buy their own posts and gear; this list makes
 * buying effortless — the exact items, what they cost, and where.
 * Prices were checked Jan 1, 2027 against the live listings linked
 * here (see workspace/goals/business-hq/files/
 * soldview-starter-kit-pricing.md for the full research). Prices
 * move — the page says so, and the links land on the live listings.
 *
 * Deliberately NOT on this list: sign panels and agent name riders
 * (the agent's property), lockboxes (MLS-issued).
 */

export type GearItem = {
  name: string;
  qtyLabel: string;
  /** How many the line total multiplies by. */
  qty: number;
  unitPriceCents: number;
  priceNote?: string;
  why: string;
  store: string;
  url: string;
};

export type GearGroup = {
  title: string;
  items: GearItem[];
};

export const GEAR_GROUPS: GearGroup[] = [
  {
    title: "Posts & frames",
    items: [
      {
        name: "Vinyl colonial sign post, 5 ft, white",
        qtyLabel: "Start with 5",
        qty: 5,
        unitPriceCents: 10508,
        priceNote: "$105.08 each at 3+ ($116.75 for 1–2)",
        why: "The post agents expect to see at a listing. Steel ground stake and all hanging hardware are in the box. Florida sand? Pick the 36″ GroundBreaker stake option at checkout.",
        store: "Sanzo Specialties",
        url: "https://www.SanzoSpecialties.com/Colonial-PVC-Yard-Sign-Post-5-Foot-p/spa-vp5.htm",
      },
      {
        name: "Steel H-frames, slide-in (5-pack)",
        qtyLabel: "1 pack of 5",
        qty: 1,
        unitPriceCents: 9599,
        priceNote: "$95.99 for the 5-pack",
        why: "Cheap backup for directionals and the jobs where a post won't work. Fits an 18×24 panel and a 6×24 rider.",
        store: "VEVOR via Wayfair",
        url: "https://www.wayfair.com/facilities-maintenance/pdp/vevor-real-estate-sign-frames-h-frame-metal-yard-sign-stands-holder-for-outdoor-open-house-and-business-displays-fits-18-x-24-panel-and-6-x-24-rider-thick-angle-steel-slide-in-design-fxnx2201.html",
      },
    ],
  },
  {
    title: "Riders",
    items: [
      {
        name: "Generic status riders, 6×24",
        qtyLabel: "12 — see below",
        qty: 12,
        unitPriceCents: 699,
        priceNote: "$6.99 each, double-sided",
        why: "2× Coming Soon, 2× Just Listed, 2× For Sale, 2× Sale Pending, 3× Sold, 1× Price Reduced. Status riders are yours — the agent's panels and name riders are theirs, never buy those.",
        store: "Sign HQ",
        url: "https://www.mysignhq.com/sign-riders/",
      },
    ],
  },
  {
    title: "Hardware — the small stuff",
    items: [
      {
        name: "Rider hardware set, bag of 24",
        qtyLabel: "1 bag",
        qty: 1,
        unitPriceCents: 645,
        why: "Spare bolts and clips. The posts ship with a full set — this is the bag that saves a job when a piece vanishes into the grass.",
        store: "Lowen Sign",
        url: "https://www.lowensign.com/realestatesigns/independent/real-estate-sign-hardware/",
      },
      {
        name: "Safety pin clips, bag of 20",
        qtyLabel: "1 bag",
        qty: 1,
        unitPriceCents: 1350,
        why: "The most-lost part in the kit. Carry spares and you'll never cancel over a 70-cent clip.",
        store: "Lowen Sign",
        url: "https://www.lowensign.com/realestatesigns/independent/real-estate-sign-hardware/",
      },
    ],
  },
  {
    title: "Tools",
    items: [
      {
        name: "Rubber mallet, 16 oz",
        qtyLabel: "1",
        qty: 1,
        unitPriceCents: 997,
        why: "Drives stakes and seats post caps without marring the vinyl.",
        store: "Stanley · Home Depot",
        url: "https://www.homedepot.com/p/Stanley-16-oz-Rubber-Mallet-STHT56144/311335459",
      },
      {
        name: "Torpedo level, 9 in.",
        qtyLabel: "1",
        qty: 1,
        unitPriceCents: 1998,
        why: "Posts go in straight, every time. Crooked posts are the first thing an agent notices in the photo.",
        store: "Klein Tools · Home Depot",
        url: "https://www.homedepot.com/p/Klein-Tools-9-in-Aluminum-Torpedo-Level-with-Rare-Earth-Magnet-935R/300793016",
      },
    ],
  },
];

export const GEAR_TOTAL_CENTS = GEAR_GROUPS.flatMap((g) => g.items).reduce(
  (sum, i) => sum + i.unitPriceCents * i.qty,
  0,
);
