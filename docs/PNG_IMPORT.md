# E2b PNG import and integration
## Strict import contract
src/png.js exposes PuppetPNG.decode(bytes/ArrayBuffer/Blob), fromRGBA(width,height,rgba), importPNG(input). Node 22+ and browsers with DecompressionStream. No external requests, dependencies, resize, quantization or color management. Raw RGB samples interpreted as sRGB in the project; ancillary color/profile metadata is not applied or preserved. This preserves numerical opaque samples, not necessarily color-managed appearance. Fully transparent RGB is normalized to zero in v1. Indexed palettes are rebuilt in first-visible-use order; unused source entries are not retained. A fully transparent asset has one unused opaque entry for v1 compatibility.
Accepted: static noninterlaced RGB/RGBA 8-bit and indexed 1/2/4/8-bit with optional indexed tRNS. 1..128 each axis, max 2 MiB input, at most 15 distinct opaque colors, alpha only 0 or 255. Grayscale, 16-bit, interlaced, APNG, RGB tRNS, partial alpha, malformed chunks/CRC/size rejected. This is a strict supported subset, not general PNG compliance. Native bounded-output deflate and scanline filters 0..4. No automatic conversion; explicit conversion mode is future Studio work.
Generated v1 asset has fixed rows, palette and one static idle clip. It is a new asset, never overwrites C08. Example examples/import.html accepts local files, previews, exports JSON and original-sized PNG. No persistence without download. Canvas export may change PNG encoding/metadata; normalized visible pixel equality is the contract.
## Embed in a consumer
Vendor core.js + runtime.js from the same tested commit; include png.js only if the consumer imports images. No npm install or live main/CDN dependency required. The code is MIT licensed: copy LICENSE with it. Artwork is not covered (see ASSETS.md). Example:
```html
<div id="sprite"></div>
<script src="./vendor/core.js"></script>
<script src="./vendor/runtime.js"></script>
<script>
Puppet.load("./assets/imported.puppet.json").then(p=>p.mount("#sprite",{scale:4}).play("idle"));
</script>
```
Serve over static HTTP; load() explicitly fetches asset URL. C08 and independent icon demo: examples/runtime.html. Use destroy() when leaving view. The Node test measures gzip of concatenated unminified core.js + runtime.js; 20 KiB target, importer excluded. Formal package/third-party distribution, v2, Shortcut Cat integration, device testing remain later milestones.
