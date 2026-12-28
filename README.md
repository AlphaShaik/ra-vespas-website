# RA VESPAS: the coast road

A one-page site. Scrolling rides a 3D scooter along the bay from 07:00 to 21:00. Plain HTML, CSS and JS, no build step.

- `js/config.js`: WhatsApp number, email and the scooters for sale. This is the file to edit.
- `js/world.js`: the 3D scene. `DAY` at the top holds the colours for each time of day.
- `js/main.js`: camera positions per section (`POSES`), cursor, headline, form.
- `js/sound.js`: engine, sea and hooter, all generated in code.
- `storyboard.html`: the plan the page was built from.

Run it with `python3 -m http.server 8150` in this folder. After editing a CSS or JS file, raise its `?v=` number in `index.html` (and in the imports at the top of `main.js`).

## Before launch
1. Add the WhatsApp number or email in `js/config.js`. Until then the form says nothing was sent.
2. Replace the sample scooters in `js/config.js`.
3. Remove the `noindex` line in `index.html`.
4. Get the owner's yes to the wording "independent seller, not connected to Piaggio" and "We'll agree a time in Cape Town".

Three.js (MIT) loads from jsDelivr. Anybody and Hanken Grotesk (SIL OFL) load from Google Fonts.
