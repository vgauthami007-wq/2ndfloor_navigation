# 2ndfloor_navigation

## Second-floor hospital wayfinding

A mobile-friendly indoor wayfinding app built from the supplied **second-floor-room-only-navigation-map.pdf**. The project directory did not contain a Flutter project, and Flutter/Dart are not installed in the available environment, so this working prototype uses Vite, JavaScript modules, and a responsive installable web app instead.

## Run it

1. Install Node.js 20 or newer.
2. In this directory, run `npm install`.
3. Run `npm run dev` and open the local URL Vite prints.
4. Run `npm test` for the navigation and QR validation tests.
5. Run `npm run build` to generate the graph JSON and production files in `dist/`.

The app opens with a clearly labelled sample route from **Main Entrance (co-located with J01)** to R15 (N-205A EEE Lab). Scan a registered QR checkpoint or use **Update manually** to confirm a real starting location.

## Offline and location behaviour

- **Offline:** install/open the production app once while online so its service worker can cache the app shell, floor plan, graph, styles, and QR libraries. After that, route search, map, saved checkpoint, and QR-code generation work offline. `npm run dev` is for development and does not register the production service worker; use `npm run build` and `npm run preview` to test the installable/offline build. Camera QR scanning needs browser camera permission and a secure origin (HTTPS, or localhost); the camera can work without internet once the app is installed and available offline.
- **QR location:** scans can confirm IDs registered in this floor's graph (`MAIN_ENTRANCE`, `J01`–`J22`, and `R01`–`R59`), in plain-ID or JSON form. The entrance is co-located at J01 per the user's instruction, linked by a zero-distance edge, and flagged for on-site verification.
- **Same-laptop QR demo:** open **QR Studio**, generate the ZIP, extract it, then choose **Scan a junction QR → Choose a QR image** and select `MAIN_ENTRANCE-main-entrance.png` (or any registered PNG). This scans the image file, so you do not need another device or a webcam for the demo.
- **Live tracking:** there is no continuous live positioning hardware in this prototype. A QR scan gives a single checkpoint; use the manual update or scan another junction QR to refresh. BLE positioning could be integrated later through the positioning-provider interface.

## What works

- Dijkstra shortest paths across the PDF's 27 corridor edges and 59 room-access links, including room-to-room routes and recalculation from a new checkpoint.
- Search by room ID/number, room name, department, or lab name.
- The supplied second-floor plan as the map background, with a route overlay, start/destination markers, zoom, and pan.
- Step directions generated from the selected graph path.
- Camera QR scanning of registered location IDs or JSON payloads; invalid and wrong-floor codes are rejected.
- QR image-file scanning for laptop demos where the QR is displayed on the same screen as the app.
- Manual checkpoint selection, local persistence, and QR-pack generation for all 82 registered locations.
- A positioning-provider interface that can be replaced by a future BLE provider. QR/manual checkpoints do not claim continuous tracking.

To scan with a phone camera, serve the app from **HTTPS** (camera access is restricted by browsers to secure contexts); `localhost` is also allowed during local development. If camera access is unavailable, use manual location selection.

## Map data and limitations

`scripts/build-graph.mjs` transcribes the room register, corridor register, and approximate lengths from the PDF into `src/data/hospital-second-floor.json`. Nodes include their map coordinates and connected-node lists. The PDF drawing is used directly as the map image in `public/floor-plan-second-floor.png`.

Distances and node coordinates are approximate plan-derived values, **not survey measurements**. Verify them on site before operational use. The PDF flags the grouped S-204F/E/D/C/B room door placements for verification; the graph marks those room nodes accordingly. The Main Entrance connection is user-specified and flagged for verification; no other unshown corridors have been added.

The user selected J01 as the Main Entrance location. `MAIN_ENTRANCE` is included as a separate QR/search node co-located at J01 with a zero-distance link so entrance scans route through the existing graph. This is a user-specified placement, not a feature of the PDF; verify that J01 is the actual entrance on site before operational use. The map contains no verified lift/stair connections from other floors.

## Project layout

- `src/main.js` — screen composition and app interactions.
- `src/navigation.js` — graph validation, Dijkstra routing, destination search, and directions.
- `src/positioning.js` — checkpoint positioning interface for future indoor providers.
- `src/qr-scanner.js`, `src/qr-generator.js`, and `src/location-code.js` — QR scanning, payload validation, and QR ZIP generation.
- `src/map.js` — floor-plan overlay and map zoom/pan.
- `src/data/hospital-second-floor.json` — generated node/edge graph.
- `scripts/build-graph.mjs` — source transcription and graph JSON generator.
- `tests/navigation.test.js` — focused route, search, graph, and QR tests.
