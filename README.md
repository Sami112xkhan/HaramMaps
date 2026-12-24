# Haramain Maps

A bilingual, mobile-first map of Masjid al-Haram and parts of Makkah.

## Run locally

Use Node 24 (Node 22.12+ also works).

```sh
npm ci
npm run dev -- --host localhost --port 3000
```

For production, run `npm run build` and serve `dist` at the site root over HTTPS.
Browser geolocation requires a secure context (or localhost).

## Verify

```sh
node --test geo/*.test.js scratch/gestures.test.js location.test.js
npm run build
```

For browser checks, install Python Playwright and its Chromium and WebKit
browsers, start the dev server on port 3000, then run:

```sh
npm test
python scratch/gestures_flow.py
python scratch/browser_smoke.py --engine chromium
python scratch/browser_smoke.py --engine webkit
python scratch/browser_profile.py --help
```

Browser emulation and RAF cadence do not establish physical iPhone rendering
performance. Use Safari Web Inspector on a real iPhone to measure frame times
and validate touch and GPS in the field.

## Map data and limitations

See [MAP-GUIDE.md](MAP-GUIDE.md) and [geo/README.md](geo/README.md).
The 3D model and cutaways are illustrative. Local routes use mapped pedestrian
ways and do not establish current access or wheelchair suitability. Surveyed
floor plans, verified entrances and live operational data are not included.

After changing the geographic exports, rebuild `public/map-data.zip` from
`geo/*.json` and `geo/README.md` under the ODbL.

## Deployment

The existing Netlify project is `haram-maps`. The build command is
`npm run build`; publish directory is `dist`. Check the project’s production
branch and deploy settings before release. Verify the live HTTPS site and
location permission on a real device before using it for navigation.
