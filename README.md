# SurfNod

Best and worst surf times, waves, temperatures, sharks and whales for any beach in Australia. It started out as Tura Surf, for Tura Beach, NSW.

- `public/`: the app. No build step.
  - `model.js`: ratings, shark and whale chances, crocs and stingers, and which warnings matter where. `breaking()` guesses the wave type (dumpers, rollers, barrels) from size, wave gap, wind and tide
  - `beaches.js`: 140 well-known surf beaches. Don't edit it by hand: change `tools/beaches.mjs`, then run `node tools/beaches.mjs`. The nine Sapphire Coast beaches are at the top of `model.js`.
  - `find.js`: the beach picker and its search
  - `coast.js` and `coast.bin`: works out a searched beach from a map of the coast: where the sand is, which way it faces, what shelters it and where the open sea is
  - `app.js` and `app.css`: the screens and the dark theme
  - `install.js`: the "Put it on your phone" guide for iPhone and Samsung. Samsung Internet installs can be stopped by Google Play Protect ("Unsafe app blocked", [Samsung issue 123](https://github.com/SamsungInternet/support/issues/123)), so it sends Android phones to Chrome.
  - `greet.js`: the hellos and welcome messages. Add your own lines here. Names stay on the phone.
  - `scene3d.js`: the 3D waves. Forecast height, wave gap, wind, rain, cloud and storms set how they look and move. Phones without 3D get a flat drawing.
  - `surfer.bin`: the surfer model that `scene3d.js` loads
- `netlify/functions/`
  - `forecast.mjs`: a shared copy of the forecast for up to 12 beaches at a time, refreshed about every 30 minutes
  - `warnings.mjs`: BOM warnings for each state. **Off** until BOM allows it: its website refuses this server, and its FTP files may not be passed on to others. The app links to BOM instead. To turn it on after getting permission, set `BOM_FEED` to `on` in Netlify.
  - `alerts.mjs` and `alerts-send.mjs`: the 6 pm good-surf message, on each beach's own clock (keys are made automatically and kept in Netlify Blobs)
- `netlify.toml`: also holds the security rules. If the app ever needs to load something from a new website, add that site to `connect-src`.
- `store/`: words, pictures and steps for Google Play

## How good are the searched beaches?
Tried on the 149 beaches whose direction was set by hand, the map method was within 30 degrees for 118 of them and within 50 for 138. Little bays behind headlands are the hard ones, so the app shows the direction and lets people fix it.

## Credits
Forecast data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Place search uses [GeoNames](https://www.geonames.org/) (CC BY 4.0) through Open-Meteo. `coast.bin` is a thinned copy of [GSHHG](https://www.soest.hawaii.edu/pwessel/gshhg/)'s coastline (LGPL), made by `tools/coast.py`. Warnings link to the [Bureau of Meteorology](https://www.bom.gov.au/). Fonts are under the SIL Open Font License, in `public/fonts/OFL.txt`.
