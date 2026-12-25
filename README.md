# SurfNod

Best and worst surf times, waves, temperatures, sharks and whales for any beach in Australia. It started out as Tura Surf, for Tura Beach, NSW.

- `public/`: the app. No build step.
  - `model.js`: the score, shark and whale chances, crocs and stingers, and which warnings matter where. `breaking()` guesses the wave type (dumpers, rollers, barrels) from size, wave gap, wind and tide.
    The score starts at 10 and is multiplied down by size, power (wave gap), wind and tide. The curves `SIZE`, `POWER`, `MESS` and `GUST` near the top set how hard each one hits. Warnings, storms and waves too big for the rider hold it down whatever else is good.
  - `beaches.js`: 140 well-known surf beaches. Don't edit it by hand: change `tools/beaches.mjs`, then run `node tools/beaches.mjs`. The nine Sapphire Coast beaches are at the top of `model.js`.
  - `find.js`: the beach picker and its search
  - `coast.js` and `coast.bin`: works out a searched beach from a map of the coast: where the sand is, which way it faces, what shelters it and where the open sea is
  - `app.js` and `app.css`: the screens and the dark theme
  - `map.js`: the coast map on the Beaches tab, drawn from `coast.bin`
  - `install.js`: the "Put it on your phone" guide for iPhone and Samsung. Samsung Internet installs can be stopped by Google Play Protect ("Unsafe app blocked", [Samsung issue 123](https://github.com/SamsungInternet/support/issues/123)), so it sends Android phones to Chrome.
  - `greet.js`: the hellos and welcome messages. Add your own lines here. Names stay on the phone.
  - `scene3d.js`: the moving sea, seen from your board. Forecast height, wave gap, wind, cloud, rain and time of day set how it looks and moves. It draws a softer picture on slower phones. Phones without 3D get a still, `sea-*.webp`.
  - `wave-*.webp`: one picture for each wave type, made with the same sea
- `netlify/functions/`
  - `forecast.mjs`: a shared copy of the forecast for up to 12 beaches at a time, refreshed about every 30 minutes
  - `warnings.mjs`: BOM warnings for each state. **Off** until BOM allows it: its website refuses this server, and its FTP files may not be passed on to others. The app links to BOM instead. To turn it on after getting permission, set `BOM_FEED` to `on` in Netlify.
  - `sightings.mjs`: sharks and whales people logged nearby on iNaturalist in the last 90 days
  - `alerts.mjs` and `alerts-send.mjs`: the 6 pm good-surf message, on each beach's own clock (keys are made automatically and kept in Netlify Blobs)
- `netlify.toml`: also holds the security rules. If the app ever needs to load something from a new website, add that site to `connect-src`.
- `store/`: words, pictures and steps for Google Play

## How good are the searched beaches?
Tried on the 149 beaches whose direction was set by hand, the map method was within 30 degrees for 118 of them and within 50 for 138. Little bays behind headlands are the hard ones, so the app shows the direction and lets people fix it.

## Credits
Forecast data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Sightings from [iNaturalist](https://www.inaturalist.org/). Place search uses [GeoNames](https://www.geonames.org/) (CC BY 4.0) through Open-Meteo. `coast.bin` is a thinned copy of [GSHHG](https://www.soest.hawaii.edu/pwessel/gshhg/)'s coastline (LGPL), made by `tools/coast.py`. Warnings link to the [Bureau of Meteorology](https://www.bom.gov.au/). The font is Anybody, under the SIL Open Font License, in `public/fonts/OFL.txt`.
