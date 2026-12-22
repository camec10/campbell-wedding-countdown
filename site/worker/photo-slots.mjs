// The places a photo can go (WS-PH-7): the Home carousel, one per wedding-party person, one per accommodation block and the photos of
// each attire event. The party and accommodation come from the details saved in the admin (WS-AD-7), attire from the content files,
// so a new person or block gets its place as soon as it is saved. Limits live here in code and change by pull request.
import { ATTIRE } from "../content/attire.mjs";
import { slotLimit } from "./photos.mjs";
import { loadDetails } from "./details.mjs";
import { slug } from "../slug.mjs";
import { SHOW_WEDDING_PARTY } from "../pages.mjs";
export { slug };

// Every slot with a readable label, in the order the admin lists them: [{ id, label, limit }].
// `showParty` follows the Wedding Party switch (WS-PG-12): while the page is hidden its photo places are not offered.
export async function knownSlots(db, showParty = SHOW_WEDDING_PARTY) {
  const d = await loadDetails(db);
  return [
    { id: "home", label: "Home carousel", limit: slotLimit("home") },
    ...d.accommodation.map(b => ({ id: `accommodation:${slug(b.name)}`, label: `Guest Accommodation: ${b.name}`, limit: slotLimit("accommodation:x") })),
    ...(showParty ? d.party : []).map(p => ({ id: `party:${slug(p.name)}`, label: `Wedding Party: ${p.name} (${p.role})`, limit: 1 })),
    ...d.vendors.map(v => ({ id: `vendor:${v.id}`, label: `Vendors: ${v.name} (${v.type})`, limit: 1 })),
    ...ATTIRE.map(a => ({ id: `attire:${slug(a.event)}`, label: `Wedding Attire: ${a.event} (${a.date})`, limit: slotLimit("attire:x") })),
  ];
}
