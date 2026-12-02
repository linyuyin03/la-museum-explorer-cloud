# LA Museum & Aquarium Explorer (Cloud edition)

Yuyin Lin | SSCI 591 | Project 5

**Live app:** https://la-museum-explorer.linyuyin03.workers.dev

**One sentence:** Residents and visitors in Los Angeles County use this app to find museums and aquariums by city, by name, or by distance from where they stand.

## Cloud platform and job

- **Platform:** Cloudflare (static hosting on Cloudflare's global network)
- **Job:** Host the page (Project 5, row 1)
- **Service model:** PaaS. I manage the code in `public/` and which files are public. Cloudflare manages the servers, the global CDN, HTTPS certificates, scaling and redeploying from GitHub on every push.
- **Data:** loads live from the [LA County Museums and Aquariums layer](https://public.gis.lacounty.gov/public/rest/services/LACounty_Dynamic/LMS_Data_Public/MapServer/6) (ArcGIS REST). No copy of the data is stored here.
- **SDK and basemap:** ArcGIS Maps SDK for JavaScript 5.1 from Esri's CDN, `gray-vector` basemap.

## What is new since Project 3

1. **Finder panel:** a City dropdown (built from the data, with counts) and a Name search box. The map filters to the matching markers and zooms to them.
2. **Venue list:** every matching venue is listed; tapping one zooms to it and opens its popup.
3. **Near me:** with the visitor's permission, the browser's location sorts the list by distance (miles) and shows a blue dot. This needs HTTPS, which Cloudflare provides.
4. **Better popup:** full address, description, a Website link and a Directions link.
5. **Phone layout:** the controls sit above the map in two columns, inputs use 16px text so iPhones do not zoom, the list collapses, and the legend is hidden on small screens so it does not cover the map.

## Files

| Path | Deployed? | Purpose |
| --- | --- | --- |
| `public/index.html`, `public/styles.css`, `public/app.js` | Yes | The app |
| `wrangler.jsonc` | No | Tells Cloudflare to publish only `public/` |
| `server.cjs`, `package.json` | No | Local preview: `npm start`, then open http://127.0.0.1:3000 |
| `README.md` | No | This file |

No API keys, passwords or secrets are used or stored anywhere in this repository.

## Deploy (what I did)

1. Pushed this folder to a public GitHub repository.
2. In the Cloudflare dashboard: **Workers & Pages → Create → Create application → From Git repository → GitHub**, picked the repo.
3. Set the project name to `la-museum-explorer` (matching `wrangler.jsonc`), left the build command empty and kept the deploy command `npx wrangler deploy` (the deploy reads `wrangler.jsonc`, which points at `public/`). No build step is needed.
4. Every `git push` to `main` now redeploys automatically.

## Credits

- Data: Los Angeles County public GIS service (Museums and Aquariums, layer 6).
- SDK, basemap, components and the original Intro to FeatureLayer sample: Esri.
- Hosting: Cloudflare.
- AI tools: I used Claude (Anthropic) to help write the finder panel, list, distance sort and phone CSS, to test the page at phone size, and to draft this README. I reviewed and tested all code.
