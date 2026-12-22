# Show uploaded photos on the website pages

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Step 4 of the photo plan (WS-PH-6, WS-PG-2, WS-PG-5, WS-PG-6, WS-LK-6). The built pages carry a marker where each photo slot goes; the Worker fills them from the saved list when it serves the page, so the Home carousel, the Villa photo on the accommodation page (which the Worker renders from the saved details), each wedding-party person's photo and the attire photos show at once and without scripts. A slot with no photo stays plain white; the "Visuals to come" note stays until an attire photo exists. The focus point works through CSS classes because the content security policy allows no inline style. The empty `photos` list in the content files is removed.
