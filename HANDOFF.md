# Haramain Maps • Mac development handoff

The live site is https://haram-maps.netlify.app/ and the repository is https://github.com/Sami112xkhan/HaramMaps. Base commit 2dfe7bb on main is the earlier release. This branch is an unfinished checkpoint. Do not publish it as is. Start by reading this file, MAP-GUIDE.md, geo/README.md and the diff against origin/main. Continue in this clone. Avoid older exported ZIPs.

## Local setup

Use Node 24 (same as netlify.toml), npm and Git. With nvm installed run nvm install 24 and nvm use 24. From a new Terminal window run

```sh
git clone -b work/mobile-map-handoff https://github.com/Sami112xkhan/HaramMaps.git
cd HaramMaps
npm ci
node --test geo/walking.test.js scratch/gestures.test.js
npm run build
npm run dev -- --host localhost --port 3000 --strictPort
```

Open http://localhost:3000. For an existing clone save local edits first, then git fetch origin and git switch --track origin/work/mobile-map-handoff. The project uses vanilla JS, Vite, Three.js, Canvas, Lucide, Manrope and Noto Sans Arabic. No app keys needed to run. Cloud authorizations and prior chat images do not travel with Git.

The two Node test files and production build passed in the cloud before handoff. Vite warned about large JS bundles. This does not verify the new UI or 60 fps. For browser tests install Python Playwright in a virtual environment and run python -m playwright install chromium webkit. In scratch/*.py remove Linux-only executable_path='/usr/bin/chromium', align localhost ports (checkModel.py uses 3001, flow.py uses 3000), then run scratch/flow.py, scratch/gestures_flow.py and scratch/checkModel.py with dev server running. Review any stale selectors and counts. Browser emulation cannot establish iPhone frame rate or real indoor GPS accuracy.

## Product brief

Build a mobile-first English and Arabic RTL pilgrim map. Reference https://maps.alharamain.gov.sa/navQ/kiosk/F111?lang=en and lang=ar. Previous attempts hit errors and a CMS login. No verified complete model or asset set from that site. Keep search, bookmarks, parking, directions, gates, escalators, elevators, accessible facilities, water, washrooms, prayer areas, Sa'i, floors, 2D and 3D. Keep attribution visible.

Reported iPhone problems include one-finger drag triggering zoom, unintended view changes, stutter on rotation, repeated Ajyad Gate 5 labels and clipped purple restroom markers, sparse labels at other scales, intrusive controls and Powered by Netlify badge, floor choice forcing 2D and GPS disappearing near Ajyad. Reference photos show bright reflective white marble, patterned stone arches, green-capped minarets, multi-level galleries, dense tawaf around the Kaaba and detailed surrounding towers. Original screenshots are in the prior chat only.

Latest priority is real buildings and real walking directions. Never invent routes, floor connections, entrances, live access, building dimensions or crowds. Distinguish measured data, approximate renderings and optional simulations. Do not present a snapshot as live operational guidance. Keep simulated people off by default in navigation. Make any illustrative mode explicitly labeled in both languages.

## Changes in this branch

- gestures.js and scratch/gestures.test.js revise gesture handling and regression coverage. Still check main.js transitions and real touch events.
- plan.js adds regional context and night support. geo/region.py, region-source.json, region.json and roads.json add 493 bilingual records (368 hotels, 119 prayer, 3 landmarks, 3 parking) and 3,735 ways. Region plus existing 405 places gives 898 records once wired. These ways provide display geometry only.
- scene.js adds cutaways, lighting, clock tower and detail. Pass night, level and interactive to draw. floorElevation(x,z,level) is schematic. Inspect random fallback heights, decorative geometry and synthetic interiors before making accuracy claims. Previous crowd removed from scene. Cached fallback images still show old views.
- labels.js and crowd.js are standalone drafts. main.js, directory.js, location.js, icons.js, CSS, fallback.js and scene-worker.js still need integration. Seeing the old interface when running this checkpoint is expected.

## Next implementation steps in order

1. Fix main.js move, draw, onStart and onTap. Coalesce motion into one requestAnimationFrame per frame, interrupt inertia on touch, avoid changing the viewport when collapsing panels and stop automatic tilt or 2D changes during pan. Keep current zoom across tap then drag, pinch release to one finger and GPS updates. Use elapsed time for deceleration. Test pinch, twist, tilt, scroll, double tap and cancellation. Keep an explicit overview for areas without 3D.
2. Replace DOM pin churn in pins and draw with createLabels(container,onLoad) from labels.js. Keep one canvas in #markers across refreshes, pointer-events none. Resize on viewport/font/panel changes. Pass items containing p, y, icon, text, priority to paint(items,render,{scale,visible,night,ar,small,mode,flat,blocked,level}). Use floorElevation for projected heights. Cache map-relative blocked rectangles {x,y,w,h} for panels, tools, credits and notices. Respect user location, active selection and route endpoints. Use hit(x,y) on tap before normal selection, preserve drop mode and an accessible list. Check duplicate names, near-edge clipping and Arabic text after rotations.
3. Merge geo/region.json into directory.js with appropriate levels defaults. Add Hotel, Sun and Moon icons and hotel search/filter. Test w640888427 Al Shohada Hotel (39.8282077 E, 21.4148493 N), n6337780361 Ajyad, w958867174 Clock Tower and w431611519 Masjid Aisha. Include Shuhada, Ayesha, Taneem, Tanaim and Arabic aliases. Fit nearby results first. Expand inside and camera clamps together using actual coverage (approximately 39.790–39.840 E, 21.400–21.480 N). Use project and unproject. Distinguish map coverage from routability and from the religious boundary.
4. Fix location.js. Keep watchPosition active during stationary periods. The current 45 second stale timer clears the watch. Show fix age and accuracy, retry for fresh location, never route from stale data. Avoid calling weak reception outside Haram. Preserve permission denial, stop tracking and privacy. Test mocked Ajyad fixes, real iPhone Safari over HTTPS, stationary, inaccurate and out-of-bounds behavior.
5. For real directions inspect geo/walking.js, topology.json and extract.py. Extend the connected pedestrian network using licensed sources with shared nodes, legal crossings, direction, access, levels and surveyed entrances. Regional POI centers are not entrances. Existing graph excludes uncertain links and limits snapping to 12 m. Recalculate progress and reroute from reliable GPS fixes when off course. Report gaps and unsupported destinations honestly. For areas without a local path offer an explicit external walking directions link with destination and user-controlled location. Live closures, crowd controls and elevator availability require a verified current provider. Never label stair avoidance as verified wheelchair access. Add graph, stale-fix, off-route and disconnected-route tests.
6. Wire night state and floor chooser through main.js, plan.js, scene.js, scene-worker.js and fallback.js. Keep 3D on floor selection and focus selected building. Current scene keys include -1, 0, 0.5, 1, 1.5, 2, 3 and roof. Only show verified POIs on their floors. Distinguish unsurveyed cutaways. Obtain licensed footprints, measured heights and floor plans for missing buildings. Use flat footprints where heights are unknown. Verify daylight, marble, green Black Stone alignment lights, floodlights and illuminated Clock Tower. Regenerate fallback views via scratch/render.html and render.py after updating them for night and levels. Invalidate stale worker frames and remove duplicate fallback walkers.
7. For optional simulated tawaf use makeCrowd(canvas) from crowd.js between scene and overlay with pointer-events none, resize and update(view,render). Replace approximate upper circular streams with mapped paths where available (inspect w948830340 for first floor), check occlusion, direction and Black Stone gathering. Respect reduced motion. Do not reuse a floor path as evidence of other floors.
8. Simplify mobile.css and style.css for translucent controls, safe areas, high contrast day/night, large touch targets and unobstructed map. Keep EN/AR, locate, night, level and search easy to reach. Check Netlify badge settings for production and verify the injected iframe#nl-badge-frame is gone on iPhone. Keep OpenStreetMap attribution and ODbL download.
9. Profile on iPhone Safari using Mac Web Inspector. Target 16.7 ms per frame at 60 Hz. Measure frame times during motion and after, optimize draw calls, pixel ratio, culling, label work and lazy loading. Verify both languages, reduced motion, touch, software fallback and routing before shipping.

## Release

Update geo/README.md with regional provenance and regenerate public/map-data.zip from geo/*.json and geo/README.md under ODbL. Run tests and build again. Review branch diff, merge tested changes to main, push and deploy to the existing Netlify project haram-maps (site ID 6cfebc1a-e6a1-41f8-a8ad-1cd9b9c3b779). Previous deployment was manual. Check Git integration before assuming automatic deployment. Build command npm run build, publish directory dist. Verify production assets, location over HTTPS, badge removal and gestures. Never commit credentials, raw downloads or personal GPS data.
