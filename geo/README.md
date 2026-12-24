# Local map data

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The local geographic databases in this directory are derived from OpenStreetMap and shared under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Display this attribution with the map and make these derivative databases available under the same license. This snapshot has no official affiliation or live availability data.

## Files

* `source.json` records the API request, source checksum, retrieval date, bounds and counts.
* `features.json` contains selected ways and multipolygons. Coordinates are WGS84 longitude, latitude pairs. Relation IDs can occur more than once for disjoint rings. Complete features can extend beyond the requested extent.
* `topology.json` preserves shared OSM node IDs and floor data for routing.
* `pois.json` contains selected POIs with localized display names. Identifiers prefix the OSM ID with n, w or r for node, way or relation. Nodes use source coordinates, ways use representative points from their geometry. Closed polygons use the midpoint of their longest interior interval along the middle horizontal scanline, open paths use the distance midpoint. A building pin does not establish an entrance. A stair or escalator pin may represent one flight or one mapped structure. Counts are records, not verified unique facilities.
* `trees.json` contains the mapped tree nodes in the extract.
* `region-source.json` records the five regional OSM API extracts, their checksums, bounds and processing methods. `region.json` adds 493 directory records for hotels, prayer areas, landmarks and parking. `roads.json` adds 3,735 simplified regional ways for display. These records retain OSM identifiers and WGS84 coordinates. The regional display extent is approximately 39.790–39.840 E and 21.400–21.480 N. Extract coverage and mapping completeness vary within that extent.
* `region.py` regenerates the regional exports from the five XML responses identified in `region-source.json`. The raw responses are not bundled. Display names may be normalized or translated. Regional pins represent mapped feature locations, often polygon interior points, and do not establish entrances. Hotels may have changed since the snapshot.
* `extract.py` regenerates the above geometry and directory exports with Python 3. Run it inside this directory after saving the public API response as haram.osm. Refresh translations, source metadata and tests before distributing an updated extract. Source contributor account metadata is not included in the database exports.

## Routing limits

Only mapped pedestrian ways are considered. Junctions require a common OSM node. No arbitrary connections across floors, buildings or road crossings are added. The planner omits construction, private paths, plazas mapped as areas, and moving walkways or escalators with uncertain operating direction. It does not infer elevator connections. An endpoint can be up to 12 m from a path. The preview omits those gaps, returns their distances and reports only horizontal path length. Elevation and GPS uncertainty can affect real distances. No route can mean missing mapping or incompatible floors.

A separate regional pedestrian extract extends the routing graph. Displayed streets and hotels do not by themselves establish a pedestrian connection or entrance. No live closures or access information are supplied.

The stair avoidance option excludes segments tagged as steps. It does not establish that all remaining surfaces, slopes, entrances or facilities are suitable for wheelchair users. Parking accessibility, availability, gate restrictions and crowd management cannot be established from this snapshot. Check signs and staff instructions.

Run `node geo/walking.test.js` from the project root to verify the source export, floor checks, directed paths, snapping, route lengths and stair avoidance.

## Regional pedestrian network

`region-routing.json` adds explicit OSM footways, paths, pedestrian streets and
steps from refreshed regional extracts. It retains original node IDs, coordinates,
direction, level and access exclusions. Ways join only at shared nodes. The
separate `region-routing-source.json` records checksums and retrieval date.
Regenerate with `python3 geo/region-routing.py /path/to/extracts` from the root;
the directory must contain the five API XML files named in region-source.json.
The refreshed data can differ from the display snapshot. Regional roads with no
explicit pedestrian tagging are excluded. No entrances, access guarantees or
live closures are inferred. Routes may stop at the nearest mapped path and
report endpoint gaps.
