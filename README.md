# Tura Surf

Best and worst surf times, waves, temperatures, sharks and whales for nine beaches from Bermagui to Eden, NSW.

- `public/`: the app. No build step.
  - `model.js`: beaches, ratings, shark and whale chances. Tune a beach here.
  - `app.js` and `app.css`: the screens and the dark theme
  - `greet.js`: the hellos and welcome messages. Add your own lines here. Names stay on the phone.
  - `scene3d.js`: the 3D waves. Forecast height, wave gap, wind, rain, cloud and storms set how they look and move. Phones without 3D get a flat drawing.
  - `surfer.bin`: the surfer model that `scene3d.js` loads
- `netlify/functions/`
  - `forecast.mjs`: one shared copy of the forecast, refreshed about every 30 minutes
  - `warnings.mjs`: current BOM warnings for this coast
  - `alerts.mjs` and `alerts-send.mjs`: the 6 pm good-surf message (keys are made automatically and kept in Netlify Blobs)
- `store/`: words, pictures and steps for Google Play

Forecast data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Warnings link to the [Bureau of Meteorology](https://www.bom.gov.au/). Fonts are under the SIL Open Font License, in `public/fonts/OFL.txt`.
