// Home page content (WS-PG-2). Plain text: edit by pull request (WS-PG-9). No phone numbers or emails here (WS-INV-3).
export const HOME = {
  names: ["Jenna", "Cameron"],
  dates: "July 12–15, 2027",
  place: "Tuscany, Italy",
  // The wedding day, counted as a calendar date in the visitor's own time zone (WS-PG-2)
  countdownDate: "2027-07-14",
  // The Home photo carousel (WS-PG-2): [{ src, alt }, …]. Empty = no photo, plain white (WS-LK-6).
  photos: [],
};

// The dates and place on the RSVP card (WS-RS-2): the same public lines as the Home page.
export const CELEBRATION = { dates: HOME.dates, place: HOME.place };
