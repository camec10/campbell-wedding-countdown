// Home page content (WS-PG-2). Plain text: edit by pull request (WS-PG-9). No phone numbers or emails here (WS-INV-3).
export const HOME = {
  names: ["Jenna", "Cameron"],
  dates: "July 12–15, 2027",
  place: "Tuscany, Italy",
  // The wedding day, counted as a calendar date in the visitor's own time zone (WS-PG-2)
  countdownDate: "2027-07-14",
  // The Home photo carousel (WS-PG-2): [{ src, alt }, …]. Empty = no photo, plain white (WS-LK-6).
  photos: [],
  loveStory: {
    subtitle: "It all started with a swipe…",
    paragraphs: [
      "In 2018, Cameron and Jenna’s paths crossed the modern way, on a dating app. What began as a simple match quickly turned into something worth the drive, even when that drive was an hour and a half between Harrisonburg, VA and Roanoke, VA. Distance didn’t stand a chance.",
      "Their first date set the tone for everything that followed. A vineyard, a sunset hike, and the kind of effortless conversation that makes time disappear. Somewhere between the golden hour views and shared laughs, they both knew this was different.",
      "After Jenna graduated from college, she took a leap of faith and moved to Roanoke to be with Cameron. It wasn’t long before the two began building a life side by side, one filled with new adventures, big decisions, and plenty of love. In 2020, they made the move to Raleigh, NC and purchased their first home together, turning dreams into reality.",
      "2 years later, they packed up once again and headed to the Charlotte, NC area, where they put down deeper roots in their second home. Along the way, their little family grew, eventually becoming a lively household of three dogs and two very happy humans.",
      "In the fall of 2025, Cameron brought everything full circle. Back at a vineyard, reminiscent of their very first date, he got down on one knee and asked Jenna to spend forever with him. She said yes, of course.",
      "Now, they’re continuing the story where it all began, among the vineyards. Surrounded by the beauty of Italy, they will say “I do” and begin their next chapter together, proof that sometimes the best things in life really do come full circle.",
    ],
  },
};

// The dates and place on the RSVP card (WS-RS-2): the same public lines as the Home page.
export const CELEBRATION = { dates: HOME.dates, place: HOME.place };
