// A sample content set of made-up people and places for tests (WS-PG-9). Nothing here is real.
export const SAMPLE = {
  HOME: { names: ["Alex", "Sam"], dates: "June 1–3, 2030", place: "Testville, Nowhere", countdownDate: "2030-06-01",
    photos: [{ src: "/images/home-1.jpg", alt: "Alex and Sam <b>laughing</b>" }, { src: "/images/home-2.jpg", alt: "The garden" }, { src: "/images/home-3.jpg", alt: "A toast" }],
    loveStory: { subtitle: "How we met", paragraphs: ["First paragraph with **bold** and <script>x</script>.", "Second paragraph."] } },
  CELEBRATION: { dates: "June 1–3, 2030", place: "Testville, Nowhere" },
  EVENTS: [
    { day: "Saturday, June 1", items: [
      { id: "welcome", name: "Welcome Drinks", time: "5:00 pm", start: "2030-06-01T17:00", venue: "The Test Villa", address: "1 Sample Road, Testville", attire: "Casual", notes: "Bring a **jacket**; it gets cool, and commas, too; yes." },
      { id: "dinner", name: "Dinner", time: "8:00 pm", start: "2030-06-01T20:00", end: "2030-06-01T23:30" }] },
    { day: "Sunday, June 2", items: [{ id: "ceremony", name: "Ceremony", time: "4:00 pm", start: "2030-06-02T16:00", venue: "The Garden" }] },
  ],
  ACCOMMODATION: [{ heading: "House Or Rental", name: "The Test Villa", address: "1 Sample Road, Testville", text: "Everyone stays here for the **whole** stay.", url: "https://villa.example.com" }],
  WEDDING_PARTY: [{ name: "Alex Example", role: "Bride" }, { name: "Sam Example", role: "Groom", photo: { src: "/images/sam.jpg", alt: "Sam" } }, { name: "Pat Sample", role: "Best Man" }],
  ATTIRE: [{ event: "Welcome Drinks", look: "Cocktail", ladies: "Cocktail dress", gentlemen: "Jacket, no tie" }, { event: "Ceremony", look: "Formal", line: "Black tie optional" }],
  THINGS_TO_DO: [
    { name: "Testville", region: "Nowhere", blurb: "The wedding town", attractions: "The Old Wall, The Sample Square", url: "https://tourism.example.com/testville" },
    { name: "Sample City", region: "Elsewhere", blurb: "Food & <b>markets</b>", attractions: "The Market Hall", url: null }],
  FAQS: [
    { id: "expenses", q: "What should I plan for?", answer: ["Guests pay for their own travel.", "**Everything at the villa is covered** by us."] },
    { id: "dress-code", q: "What is the dress code?", answer: ["Each event has a look. See the [Attire page](/attire).", { dress: true }, "Have fun with it!"] },
    { id: "how-to-rsvp", q: "How should I RSVP?", answer: ["Please reply by {{deadline}}."] },
    { id: "contact", q: "Who do I contact?", answer: ["{{contact}}"] },
    { id: "later", q: "What about parking?", answer: null }],
};
