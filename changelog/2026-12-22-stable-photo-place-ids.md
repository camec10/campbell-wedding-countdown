# Photo places keep their id when a name is edited

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Before, a photo's place (WS-PH-7) was made from the name of the Villa block, the wedding-party person or the attire event, so editing the name in the admin moved the place and the uploaded photo disappeared from the page. Now every accommodation block, person and attire event has an id that stays when its name is edited, in the admin forms and in a mass update. Rows saved earlier take the id their name already gave them, so photos uploaded so far keep their places.
