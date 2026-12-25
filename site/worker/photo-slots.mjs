// The places a photo can go (WS-PH-7): the Home carousel, one per wedding-party person, one per accommodation block and the photos of
// each attire event. The party, accommodation and attire come from the details saved in the admin (WS-AD-7, WS-AD-8),
// so a new person, block or event gets its place as soon as it is saved, and keeps it when its name is edited (each has an id that does not change). Limits live here in code and change by pull request.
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
    { id: "crest", label: "Wedding crest (centrepiece of the Welcome page, header of the other pages and sign-in page; shown to anyone who opens the site)", limit: slotLimit("crest") },
    { id: "monogram", label: "Monogram (JC: footer of every page after sign-in, and the small icon of browser tabs, bookmarks and phone home screens; crop it close; the icon is visible to anyone who opens the site)", limit: slotLimit("monogram") },
    ...d.accommodation.map(b => ({ id: `accommodation:${b.id}`, label: `Guest Accommodation: ${b.name}`, limit: slotLimit("accommodation:x") })),
    ...(showParty ? d.party : []).map(p => ({ id: `party:${p.id}`, label: `Wedding Party: ${p.name} (${p.role})`, limit: 1 })),
    ...d.vendors.map(v => ({ id: `vendor:${v.id}`, label: `Vendors: ${v.name} (${v.type})`, limit: 1 })),
    ...d.attire.map(a => ({ id: `attire:${a.id}`, label: `Wedding Attire: ${a.event}${a.date ? ` (${a.date})` : ""}`, limit: slotLimit("attire:x") })),
    { id: "frame", label: "Gold frame (the border drawn around each day of the Schedule and around the Love Story on Home: a picture of thin lines with flowered corners, on a clear background)", limit: slotLimit("frame") },
    { id: "map", label: "Things To Do: map of the places", limit: slotLimit("map") },
  ];
}
