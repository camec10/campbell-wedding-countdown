// FAQs (WS-PG-8), in order. `answer`: paragraphs (**bold** allowed) and these markers:
// { dress: true } = the dress-code list built from the Wedding Attire content; {{deadline}} and {{contact}} inside a
// paragraph are filled by the page script from the Worker (RSVP deadline, contact lines from the admin Settings, WS-PG-9).
export const FAQS = [
  { id: "why-elope", q: "Why are you eloping?", answer: ["We’re choosing to elope because we want an intimate celebration with our closest family and friends in a place we love. Italy’s beauty is the perfect backdrop for this meaningful moment, and we’re excited to share it with the people who matter most—and of course, enjoy some wonderful wine along the way."] },
  { id: "expenses", q: "What expenses should I plan for?", answer: [
    "Guests are responsible for their round-trip airfare, transportation to Villa Buonvisi on July 12, and any personal travel or accommodations outside of the wedding festivities.",
    "Once you arrive at Villa Buonvisi, **all accommodations, meals, and scheduled wedding events from July 12–15 are covered by us!**"] },
  { id: "airport", q: "Which airport should I fly into?", answer: [
    "We recommend flying into Florence (FLR) or Pisa (PSA) for the most convenient access to Villa Buonvisi.",
    "**Pisa International Airport (PSA):** Approximately 15 miles from the villa, or a 25–30 minute drive. This is the closest airport.",
    "**Florence Airport (FLR):** Approximately 47 miles from the villa, or a 45–60 minute drive. Another convenient option with a good selection of flights.",
    "**Perugia Airport (PEG):** Approximately 155 miles away, or a 2.5–3 hour drive. An alternative for guests who find convenient flights into Perugia.",
    "**Rome Fiumicino Airport (FCO):** Approximately 217 miles away, or a 3.5–4 hour drive. This airport offers the widest selection of international flights, including direct flights from many U.S. cities."] },
  { id: "where-to-stay", q: "Where will I stay?", answer: [
    "All guests will be accommodated at Villa Buonvisi for a three-night stay from July 12–15, 2027.",
    "Our home for the celebration is a beautiful historic Tuscan estate, offering plenty of opportunities to relax and enjoy the Italian countryside. Guests can take advantage of the villa’s swimming pool, tennis courts, and scenic walking trails through the surrounding vineyards and grounds.",
    "Your accommodations, meals, and scheduled wedding festivities are all included throughout your stay. We can’t wait to share this special place with you!"] },
  { id: "airport-to-villa", q: "How do I get to Villa Buonvisi from the airport?", answer: [
    "Guests can arrange a private transfer directly to Villa Buonvisi. Private transfers from Florence generally cost approximately €180–€300 per vehicle, depending on the vehicle size and provider. We encourage guests to coordinate with others arriving around the same time to share a transfer and split the cost.",
    "For a more budget-friendly option, trains and buses are available from both airports to Lucca. From Lucca’s train or bus station, a short taxi ride will get you to the villa.",
    "We’ll share additional transportation recommendations and helpful travel resources as the wedding approaches!"] },
  { id: "dress-code", q: "What is the dress code?", answer: [
    "We have a little something planned for every occasion! Each event has its own dress code, inspired by the beauty and relaxed elegance of the Tuscan countryside. Visit our [Wedding Attire page](/attire) for inspiration, outfit ideas, and additional guidance.",
    { dress: true },
    "We encourage everyone to embrace the colors, textures, and effortless elegance of an Italian summer. When in doubt, dress up a little and have fun with it!"] },
  { id: "other-events", q: "Are there any other events that I should know about around the wedding?", answer: ["Yes! Please see the [Schedule page](/schedule) on our website for the list of events."] },
  { id: "how-to-rsvp", q: "How should I RSVP?", answer: ["To RSVP, go to the [RSVP page](/rsvp) on this website. Please submit your RSVP by {{deadline}} so we can plan accordingly!"] },
  { id: "photos", q: "Can I take pictures during the ceremony?", answer: ["We kindly request that guests do not take photos during the ceremony. We have professional photographers to capture every moment so we can unplug and enjoy!"] },
  { id: "registry", q: "Do you have a wedding registry?", answer: ["Your presence on our wedding day is truly all we need. We won’t be maintaining a traditional registry. We’re grateful simply to celebrate with you."] },
  { id: "contact", q: "I still have questions, what is the best way to contact you?", answer: ["{{contact}}"] },
];
