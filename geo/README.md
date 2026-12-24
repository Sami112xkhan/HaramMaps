# Local map data

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The local geographic databases in this directory are derived from OpenStreetMap and shared under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Display this attribution with the map and make these derivative databases available under the same license. This snapshot has no official affiliation or live availability data.

## Files

* `source.json` records the API request, source checksum, retrieval date, bounds and counts.
* `features.json` contains selected ways and multipolygons. Coordinates are WGS84 longitude, latitude pairs. Relation IDs can occur more than once for disjoint rings. Complete features can extend beyond the requested extent.
* `topology.json` preserves shared OSM node IDs and floor data for routing.
* `pois.json` contains selected POIs with localized display names. Identifiers prefix the OSM ID with n, w or r for node, way or relation. Nodes use source coordinates, ways use representative points from their geometry. Closed polygons use the midpoint of their longest interior interval along the middle horizontal scanline, open paths use the distance midpoint. A building pin does not establish an entrance. A stair or escalator pin may represent one flight or one mapped structure. Counts are records, not verified unique facilities.
* `trees.json` contains the mapped tree nodes in the extract.
* `extract.py` regenerates the above geometry and directory exports with Python 3. Run it inside this directory after saving the public API response as haram.osm. Refresh translations, source metadata and tests before distributing an updated extract. Source contributor account metadata is not included in the database exports.

## Routing limits

Only mapped pedestrian ways are considered. Junctions require a common OSM node. No arbitrary connections across floors, buildings or road crossings are added. The planner omits construction, private paths, plazas mapped as areas, and moving walkways or escalators with uncertain operating direction. It does not infer elevator connections. An endpoint can be up to 12 m from a path. The preview omits those gaps, returns their distances and reports only horizontal path length. Elevation and GPS uncertainty can affect real distances. No route can mean missing mapping or incompatible floors.

The stair avoidance option excludes segments tagged as steps. It does not establish that all remaining surfaces, slopes, entrances or facilities are suitable for wheelchair users. Parking accessibility, availability, gate restrictions and crowd management cannot be established from this snapshot. Check signs and staff instructions.

Run `node geo/walking.test.js` from the project root to verify the source export, floor checks, directed paths, snapping, route lengths and stair avoidance.
