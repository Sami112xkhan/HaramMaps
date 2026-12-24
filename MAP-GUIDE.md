# Haramain Maps

Independent bilingual map for the area around Masjid al-Haram in Makkah. The 3D model and thumbnail images are illustrations. The 2D map, directory and walking network use a snapshot from OpenStreetMap contributors. See geo/README.md for attribution, licensing and the limitations of the geometry. The map is not an official navigation service.

## Run or deploy

Use Node 22.12+ or Node 24. Run npm ci and npm run dev. For deployment run npm run build and serve dist at the site root over HTTPS. Enable Brotli or gzip, cache hashed assets, allow browser location access on the site and use an index.html fallback for deep links. All geographic data, graphics and fonts are packaged locally. The download in Map guide covers the derivative map databases under the ODbL. Rebuild public/map-data.zip from geo/*.json and geo/README.md after any data updates.

## Using the map

English is the first-visit default. Select العربية to switch. The lang query parameter accepts en or ar. Search by gate number or name in either language. Tap the handle on phones or swipe it up to open the full directory. The logo resets the camera. Zoom by pinching, double tapping, dragging after a double tap, or using the scroll wheel. Twist with two fingers to rotate and move them vertically to tilt. On desktop use right-drag. Graphics capabilities determine whether 3D renders live or uses cached views. The overhead map uses local vector geometry. Level filters select records with explicit mapped levels and cannot reconstruct missing indoor floor plans.

Choose My location to request permission. The app does not transmit coordinates to a server. Live fixes stay in memory. A parking position is stored locally only when saved. Tap the accuracy badge to stop tracking. GPS can drift, especially indoors, and cannot establish which level a visitor is on. Positions outside the area are reported separately. A known gate or manual starting point can replace GPS.

Select a destination and Directions. Route preview uses only connected mapped pedestrian ways and reports endpoint gaps. Without a connected path the app displays a direct distance only. Avoid stairs excludes mapped steps but cannot guarantee wheelchair access. The 16 parking records do not confirm accessible parking spaces. Always follow official signs, staff and crowd controls. Validate on site before public use.

## Verification

Run node --test geo/walking.test.js scratch/gestures.test.js. With the local server running on port 3000, Python Playwright and Chromium installed at /usr/bin/chromium, use npm test and python scratch/gestures_flow.py. The tests use an emulated device and simulated location. Run python scratch/render.py to regenerate the fallback projections after changing scene.js.

## Reference review

Both English and Arabic F111 pages returned an unexpected error after retry in the test browser. The site root led to a CMS login. The original interactive scene, official indoor data, F111 location and gesture behavior could not be inspected. The implementation is independently built. No official meshes or live operational feeds are included.
