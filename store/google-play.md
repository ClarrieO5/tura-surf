# Putting SurfNod on Google Play

## What you need
- **An adult (18 or over)** to own the developer account. If that isn't you, a parent can own it and you can do the rest.
- **US$25**, paid once. Prepaid cards aren't accepted.
- **ID** in the account owner's legal name, and an Android phone to verify with.
- **12 testers** with Google accounts who join the test and stay in it for 14 days in a row. Google asks this of new personal accounts.

## Steps
1. Put the app on Netlify. The Android version opens that address, so choose the site name you want to keep.
2. Sign up at https://play.google.com/console and choose a personal account. Do the ID check straight away, because it takes a while.
3. Get the Android app file (`.aab`) made from the Netlify address. It also needs a small file added to this repo so the app opens full screen.
4. In Play Console, create the app and fill in the listing with the words and pictures below.
5. Upload the `.aab` to a **closed test**. Add your 12 testers and send them the link.
6. After 14 days, apply for production access and answer Google's questions about the test.
7. Google reviews it, then it goes live.

After that, changes to this repo show up in the app by themselves. You only need a new `.aab` if the icon, name or web address changes.

## Keep it free
Open-Meteo's free forecast is for non-commercial use. Don't add ads, a price or paid extras without a paid Open-Meteo plan.

---

## Listing words

**App name** (30 letters max)

SurfNod: Surf Forecast

**Short description** (80 max)

Best and worst surf times, waves, wind and wildlife for any Aussie beach.

**Full description**

Know when to go in, and when to stay out.

Pick any beach in Australia and SurfNod tells you the best and worst time to surf each day, with a rating out of 10.

- Best and worst times for about a week ahead
- Ratings for beginners or confident surfers
- A moving 3D sea that matches the forecast
- See what makes up each score: size, power, wind and tide
- What the waves are doing: dumpers, rollers, barrels and more, and how far out they break
- Air and water temperature, wind, tide and UV, hour by hour
- Shark and whale chances, with the reasons and recent sightings nearby
- A coast map showing the best beach each day
- Rough-day warnings, with a link to the official BOM ones
- Croc and stinger reminders up north
- A 6 pm message when tomorrow looks good
- Opens with no signal, using the last forecast you loaded

About 150 well-known surf beaches are ready to go, from Snapper Rocks to Margaret River. Search for any other coastal town or suburb and the app works out its beach from a map.

No ads. No account. No tracking.

Please read: ratings, wave sizes and shark chances are estimates and can be wrong. Always look at the water first, swim between the flags, and follow lifeguards and official warnings.

SurfNod is an independent app. It is not made, checked or endorsed by the Bureau of Meteorology, any state's SharkSmart program, Surf Life Saving or any government body.
Forecast: https://open-meteo.com
Warnings: https://www.bom.gov.au/weather-and-climate/warnings-and-alerts
Shark advice: https://www.sharksmart.nsw.gov.au
Beach details: https://beachsafe.org.au

## Pictures (in this folder)
- `icon-512.png`: app icon
- `feature-graphic.png`: the wide banner
- `screenshot-1.png` to `screenshot-5.png`: phone screenshots. **They show made-up test numbers.** Swap them for real ones once the app is live.

## Form answers
Check each one against Google's wording when you fill it in.

| Question | Answer |
|---|---|
| App or game | App |
| Category | Weather |
| Free or paid | Free |
| Ads | No |
| Sign-in needed | No |
| Government app | No |
| Target age | 13 and over |
| Privacy policy | your Netlify address, then `/privacy.html` |

**Data safety**
- Collects data: yes, only if someone turns on alerts.
- Type: device or other IDs (the alert address and a random ID). Also the beach and alert settings they picked.
- Why: app functionality. It is optional.
- Shared with other companies for their own use: no.
- Encrypted while being sent: yes.
- Can people delete it: yes, by tapping "Turn off alerts".

**Content rating:** no violence, scares, gambling, swearing, chat or user posts.

---

## What about the Apple App Store?
It costs US$99 a year, and Apple often knocks back apps that are mostly a website. iPhone users can already add SurfNod to their Home Screen from Safari, and alerts work from there.
