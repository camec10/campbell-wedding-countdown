// The places a photo can go (WS-PH-7): the Home carousel, one per wedding-party person, and the photos of each attire event.
// The ids come from the content files, so a pull request that adds a person or an event adds its slot.
import { WEDDING_PARTY } from "../content/wedding-party.mjs";
import { ATTIRE } from "../content/attire.mjs";
import { slotLimit } from "./photos.mjs";

// A short, safe id from a name: lower case letters, digits and single dashes.
export const slug = text => String(text).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

// Every slot with a readable label, in the order the admin lists them: [{ id, label, limit }].
export function knownSlots() {
  return [
    { id: "home", label: "Home carousel", limit: slotLimit("home") },
    ...WEDDING_PARTY.map(p => ({ id: `party:${slug(p.name)}`, label: `Wedding Party: ${p.name} (${p.role})`, limit: 1 })),
    ...ATTIRE.map(a => ({ id: `attire:${slug(a.event)}`, label: `Wedding Attire: ${a.event} (${a.date})`, limit: slotLimit("attire:x") })),
  ];
}
