# Add event icons to the Schedule page and remove "Add to calendar"

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Each event on the website's Schedule page now has a thin-lined black-and-white icon, centred above its name, (a pizza for the Welcome Pizza Party, a pool float for the Pool Party, and so on; spec WS-PG-13). The icons are drawn for this site, so there is no licence to track. The admin Schedule form has a new Icon box (Automatic, No icon, or one of 17), and Automatic picks from the event's name so today's seven events get a fitting icon without re-importing. The "Add to calendar" buttons, the `/calendar/<id>.ics` route and the .ics code are removed (WS-PG-3, WS-PG-9).
The spec row "Travel information coverage" shared the id WS-PG-12 with the Wedding Party switch, so it is now WS-PG-14 (nothing else referred to it).
