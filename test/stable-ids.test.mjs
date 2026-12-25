// Photo places keep their id when a name is edited: WS-PH-7, WS-AD-7, WS-AD-8 (made-up content only).
import test from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "./helpers.mjs";
import { saveSection, loadDetails, cleanSection, importDetails } from "../site/worker/details.mjs";
import { knownSlots } from "../site/worker/photo-slots.mjs";
import * as view from "../site/render.mjs";
import { SAMPLE } from "../site/sample/content.mjs";

const ids = async (db, show = true) => (await knownSlots(db, show)).map(s => s.id).filter(id => id !== "map" && id !== "frame"); // the fixed Things To Do map and Schedule frame places is checked in admin-photos.test.mjs

test("WS-PH-7: rows saved before ids existed get the id their photo place already had, and keep it when the name is edited", async () => {
  const db = makeDb();
  await saveSection(db, "accommodation", [{ heading: "House", name: "Villa Test" }]);
  await saveSection(db, "attire", [{ event: "Welcome Drinks", look: "Cocktail" }]);
  await saveSection(db, "party", [{ name: "Jenna Test", role: "Bride" }]);
  assert.deepEqual((await ids(db)).slice(3), ["accommodation:villa-test", "party:jenna-test", "attire:welcome-drinks"]);
  // The admin form carries each id back; the name is edited.
  for (const [section, field, name] of [["accommodation", "name", "Villa Renamed"], ["attire", "event", "Welcome Party"], ["party", "name", "Jenna Renamed"]]) {
    const row = (await loadDetails(db))[section][0];
    const res = cleanSection(section, [{ ...row, [field]: name }]);
    assert.equal(res.list[0].id, row.id);
    await saveSection(db, section, res.list);
  }
  assert.deepEqual((await ids(db)).slice(3), ["accommodation:villa-test", "party:jenna-test", "attire:welcome-drinks"]);
  assert.match((await knownSlots(db, true)).map(s => s.label).join("|"), /Villa Renamed.*Jenna Renamed.*Welcome Party/);
});

test("WS-PH-7: a new row gets an id from its name, a repeated name gets -2, and the page markers use the saved ids", () => {
  const { list } = cleanSection("accommodation", [{ heading: "H", name: "Villa" }, { heading: "H", name: "Villa" }]);
  assert.deepEqual(list.map(r => r.id), ["villa", "villa-2"]);
  const h = view.accommodation({ ACCOMMODATION: [{ heading: "H", name: "Renamed", id: "old-name" }] });
  assert.match(h, /<!--photos:accommodation:old-name-->/);
  assert.match(view.attire({ ATTIRE: [{ event: "New Name", look: "x", id: "old-event" }] }), /<!--photos:attire:old-event-->/);
  assert.match(view.weddingParty({ WEDDING_PARTY: [{ name: "New", role: "r", id: "old-person" }] }), /<!--photos:party:old-person-->/);
});

test("WS-AD-7: a mass update keeps the ids: by the id given, or by the name of a saved row", async () => {
  const db = makeDb();
  await saveSection(db, "accommodation", [{ heading: "H", name: "Renamed Villa", id: "villa" }]);
  await saveSection(db, "attire", [{ event: "Dinner", look: "Black Tie", id: "dinner-old" }]);
  const r = await importDetails(db, JSON.stringify({
    accommodation: [{ heading: "H", name: "Renamed Villa" }],                    // no id: matched by name
    attire: [{ id: "dinner-old", event: "Gala Dinner", look: "Black Tie" }],     // id given: kept through a rename
  }), ["accommodation", "attire"]);
  assert.ok(r.ok);
  const d = await loadDetails(db);
  assert.equal(d.accommodation[0].id, "villa");
  assert.equal(d.attire[0].id, "dinner-old");
  assert.equal(d.attire[0].event, "Gala Dinner");
});

test("WS-AD-9: the mass-update prompt carries the ids, and a preview matches a pasted row without an id to the saved row of that name", async () => {
  const { buildPrompt, parsePayload, diffSections } = await import("../site/worker/mass-update.mjs");
  const db = makeDb();
  await saveSection(db, "accommodation", [{ heading: "H", name: "Renamed Villa", id: "villa" }]);
  await saveSection(db, "attire", [{ event: "Gala", look: "Black Tie", id: "dinner-old" }]);
  const saved = await loadDetails(db);
  const prompt = buildPrompt(saved, ["accommodation", "attire"]);
  assert.match(prompt, /"id": "villa"/); assert.match(prompt, /"id": "dinner-old"/);
  const parsed = parsePayload(JSON.stringify({ accommodation: [{ heading: "H", name: "Renamed Villa", text: "New text" }], attire: [{ id: "dinner-old", event: "Gala Dinner", look: "Black Tie" }] }), ["accommodation", "attire"], saved);
  assert.equal(parsed.sections.accommodation[0].id, "villa");
  const d = diffSections(saved, parsed.sections);
  assert.deepEqual([d.accommodation.added, d.accommodation.removed, d.accommodation.changed.length], [[], [], 1]);
  assert.deepEqual([d.attire.added, d.attire.removed, d.attire.changed.length], [[], [], 1]);
});

test("WS-PG-6: attire block order is title, photos, description; an empty look leaves no empty line", () => {
  const html = view.attire({ ATTIRE: [{ event: "Welcome", ladies: "Sundresses", gentlemen: "Collared shirts" }, { event: "Wedding Day", look: "Black Tie", line: "Formal" }] });
  assert.doesNotMatch(html, /<p class="strong"><\/p>/);
  assert.match(html, /Welcome<\/h2>\n<!--photos:attire:welcome-->\n<p><strong>Ladies:/);
  assert.match(html, /Wedding Day<\/h2>\n<!--photos:attire:wedding-day-->\n<p class="strong">Black Tie<\/p>/);
});
