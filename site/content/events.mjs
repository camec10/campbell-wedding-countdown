// The schedule (WS-PG-3), also shown on the RSVP card (WS-RS-2). Days in order, events in time order.
// Event: { id, name, time: "5:00 pm", start: "2027-07-12T17:00", end?: (local Europe/Rome), venue?, address?, mapUrl?, mapQuery?, attire?, notes? }.
export const CELEBRATION = { dates: "July 12–15, 2027", place: "Tuscany, Italy" };
export const EVENTS = [
  {
    "day": "Monday, July 12, 2027",
    "items": [
      {
        "id": "villa-check-in",
        "name": "Villa Check In",
        "time": "5:00 pm",
        "start": "2027-07-12T17:00",
        "venue": "Villa Buonvisi",
        "address": "277 Via di Villa Gaia, Lucca, Toscana 55100, Italy",
        "mapUrl": "https://www.google.com/maps/search/?api=1&query=43.80484810,10.48146950&query_place_id=ChIJP8d0Ov6E1RIRk1_GKsqvazI"
      },
      {
        "id": "welcome-pizza-party",
        "name": "Welcome Pizza Party",
        "time": "7:00 pm",
        "start": "2027-07-12T19:00",
        "attire": "Garden Party Chic (Sundresses, bright colors, fun floral patterns)"
      }
    ]
  },
  {
    "day": "Tuesday, July 13, 2027",
    "items": [
      {
        "id": "cooking-class",
        "name": "Cooking Class",
        "time": "11:30 am",
        "start": "2027-07-13T11:30"
      },
      {
        "id": "pool-party",
        "name": "Pool Party",
        "time": "2:00 pm",
        "start": "2027-07-13T14:00"
      },
      {
        "id": "al-fresco-dinner",
        "name": "Al Fresco Dinner",
        "time": "7:00 pm",
        "start": "2027-07-13T19:00",
        "attire": "Cocktail"
      }
    ]
  },
  {
    "day": "Wednesday, July 14, 2027",
    "items": [
      {
        "id": "wedding",
        "name": "Wedding",
        "time": "5:00 pm",
        "start": "2027-07-14T17:00",
        "venue": "Villa Rossi",
        "address": "Via di Villa Altieri 1672, Lucca, 55100, Italy",
        "attire": "Formal (Long or midi dresses, suits or tuxedos - Check out our Wedding Attire page for inspo!)",
        "mapUrl": "https://www.google.com/maps/search/?api=1&query=43.82487000,10.47591900&query_place_id=ChIJrY6_Ho2E1RIR8ZNvkoJz5bc"
      }
    ]
  },
  {
    "day": "Thursday, July 15, 2027",
    "items": [
      {
        "id": "farewell-brunch",
        "name": "Farewell Brunch",
        "time": "9:00 am",
        "start": "2027-07-15T09:00"
      }
    ]
  }
];
