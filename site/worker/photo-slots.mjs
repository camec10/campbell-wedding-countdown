// The places a photo can go (WS-PH-7): the Home carousel, one per wedding-party person, one per accommodation block and the photos of
// each attire event. The party and accommodation come from the details saved in the admin (WS-AD-7), attire from the content files,
// so a new person or block gets its place as soon as it is saved. Limits live here in code and change by pull request.
import { ATTIRE } from "../content/attire.mjs";
import { slotLimit } from "./photos.mjs";
import { loadDetails } from "./details.mjs";
import { slug } from "../slug.mjs";
export { slug };

// Every slot with a readable label, in the order the admin lists them: [{ id, label, limit }].
export async function knownSlots(db) {
  const d = await loadDetails(db);
  return [
    { id: "home", label: "Home carousel", limit: slotLimit("home") },
    ...d.accommodation.map(b => ({ id: `accommodation:${slug(b.name)}`, label: `Guest Accommodation: ${b.name}`, limit: slotLimit("accommodation:x") })),
    ...d.party.map(p => ({ id: `party:${slug(p.name)}`, label: `Wedding Party: ${p.name} (${p.role})`, limit: 1 })),
    ...ATTIRE.map(a => ({ id: `attire:${slug(a.event)}`, label: `Wedding Attire: ${a.event} (${a.date})`, limit: slotLimit("attire:x") })),
  ];
}
