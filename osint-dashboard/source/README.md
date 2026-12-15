# Intuitive Trade

The public homepage is a Vue app bundled with Vite. Three.js renders NASA’s [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/) satellite composite on a globe. The production build serves the texture, fallback image, and JavaScript from the same origin. The film moves the globe automatically over the global composite.

## Run locally

From `osint/`, use Node.js 22.12+ or a newer supported LTS release:

```sh
npm ci
npm run dev
```

The **Trade workspace** at `workspace/` contains capital clocks, global headlines, and research tools. The trade map prompt picker includes 18 AI providers and open-model tools, with seven icons visible at a time. Workspace records are stored in the browser on the user’s device.

## Build and publish

```sh
npm ci
npm run build
```

Publish the contents of `dist/` to the root of the `gh-pages` branch. The source and dependency lockfile live on `main`.

## Trade history film

The homepage loops through 12 short, dated chapters. Captions appear once the globe reaches the named location. National totals are labelled separately from individual ports or production hubs. Select Skip to reveal the workspace around the same live Blue Marble globe. A direct visit to the workspace starts its own globe. Drag to explore or select a country to identify it. The Equal Earth map is the fallback when WebGL is unavailable. OpenAI is the default Prompt provider. The provider tabs copy the prompt and open the selected provider in a new tab. Provider logos come from [Lobe Icons](https://github.com/lobehub/lobe-icons). The bundled commodity data records economies with positive reported exports to the world in the 2024 UN Comtrade tables published by World Bank WITS and excludes regional aggregates.

To regenerate it, pass the Natural Earth [1:110m countries](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson) and [1:50m countries](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson) to the renderer. The detailed file supplies smaller economies and markers.

```sh
python3 scripts/build-equal-earth-map.py countries-110m.geojson countries-50m.geojson public/trade-map/world-map.svg --globe-output public/trade-map/globe-boundaries.json
```

Historical captions draw on these sources:

- [The Metropolitan Museum of Art on Bronze Age trade](https://resources.metmuseum.org/resources/metpublications/pdf/Art_of_the_Bronze_Age_Southeastern_Iran_Western_Central_Asia_and_the_Indus_Valley.pdf#page=90)
- [UNESCO on the Silk Roads](https://whc.unesco.org/en/list/1442/), [Timbuktu](https://whc.unesco.org/en/list/119/), [Melaka](https://whc.unesco.org/en/list/1223/), and [Potosí](https://whc.unesco.org/en/list/420/)
- [Rijksmuseum on the Dutch East India Company](https://www.rijksmuseum.nl/en/collection/node/The-Dutch-East-India-Company-VOC--45d4a3daf93e41baae6017768c3d93df)
- [Smithsonian on the sugar trade](https://americanhistory.si.edu/explore/exhibitions/on-the-water/online/living-atlantic-world/new-tastes-new-trades/sugar-trade) and [container shipping](https://www.americanhistory.si.edu/explore/exhibitions/america-on-the-move/online/transforming-waterfront)
- [UK Parliament on textile manufacturing](https://www.parliament.uk/about/living-heritage/transformingsociety/tradeindustry/industrycommunity/overview/textileindustries/)
- [WTO 2025 annual report](https://www-server1.wto.org/english/res_e/booksp_e/anrep_e/ar25_e.pdf#page=14) and [IEA 2026 critical minerals outlook](https://www.iea.org/reports/global-critical-minerals-outlook-2026/market-overview)

- [UNESCO’s coordinates for Uruk](https://whc.unesco.org/document/217952#page=1) and [Chang’an](https://whc.unesco.org/document/217919#page=1)
- [Port Authority history of the Ideal-X departure](https://www.panynj.gov/port/en/our-port/history.html)
- [WTO’s 2024 merchandise rankings](https://www.wto.org/english/res_e/booksp_e/trade_outlook25_e.pdf#page=33) and [China’s export profile](https://ttd.wto.org/en/profiles/china)
- [IEA on nickel processing at Morowali](https://www.iea.org/files/ee01701d-1d5c-4ba8-9df6-abeeac9de99a/GlobalCriticalMineralsOutlook2024.pdf#page=151)
