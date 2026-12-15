# OSINT Dashboard

The built dashboard is available directly from this folder. Its source project is in `source/`.

## Build

From `source/`, install dependencies and run the production build:

```sh
npm ci
npm run build
```

The build output in `source/dist/` can be published as the contents of this folder.

The AI provider carousel shows seven icons at a time. Double-click a provider to select it; after scrolling or dragging settles, the selected provider drifts back toward the center.
