# E25a PIXEL image request exchange (Experimental)
A caller may request a new **static indexed pixel image**, with no server, AI API, authentication, URL callback or automatic installation. File exchange works across independent origins and offline after pages are loaded, on HTTPS or localhost (Web Crypto). It is not a connected external AI or automatic cross-app RPC. Treat all received content as untrusted and display as plain text. Caller is self-declared, hashes detect mismatch/tampering but do not authenticate a sender or prove human approval.
 
## Caller contract
Use a pinned copy of src/image-request.js and src/core.js only after rights/adoption approval; or implement the documented JSON contract independently. Example:
```js
const q = PuppetImageRequest.makeRequest({
  requestId: crypto.randomUUID(), caller: "example-app",
  width: 24, height: 24, maxColors: 8,
  kind: "custom", brief: "A small cat icon with a transparent background"
});
// download JSON.stringify(q); ask user to open it in Pixel Puppet
const project = await PuppetImageRequest.verifyResult(q, resultFileText);
// render project using the existing runtime/compiler; explicit app-side adoption
```
Request format pixel-puppet-image-request v1, exact fields format,version,requestId,caller,width,height,maxColors,kind,brief. IDs 8–80 ASCII alphanumerics/underscore/hyphen; caller lowercase slug up to 40 chars. 1–128 dimensions, 1–15 opaque colors + transparent index zero, brief <=2000 UTF-8 bytes, JSON <=128 KiB. kind spark/heart (deterministic built-in generator, minimum 8px) or custom. Brief is displayed, not executed; presets ignore prose. No arbitrary files or URLs.
 
## Creator
Open studio/image-request.html, import or paste request, verify details. For preset choose local template; for custom copy the generated prompt to a chosen AI, paste its returned strict indexed JSON, validate and preview. No AI service contacted by app. The proposal envelope has format pixel-puppet-image-proposal, version, requestId, requestHash, image {palette,rows}. Palette #00000000 followed by opaque #RRGGBBff, one hexadecimal palette index per pixel; exact dimensions and nonempty image. Hash is SHA-256 of UTF-8 JSON.stringify(normalized request in order above), prefixed sha256:. After explicit approval UI permits downloads of result JSON, original-size PNG, or ordinary v1 asset for Drawing/Motion Studio. Changes or cancel invalidate approval. No automatic download, store, sync or external request.
 
## Return
Result format pixel-puppet-image-result, version, requestId, requestHash, outputHash, image. outputHash is SHA-256 of UTF-8 JSON.stringify(static v1 project reconstructed by verifyResult, normalized lowercase palette/rows). verifyResult revalidates against caller's original request and returns the static project. Result integrity is not authentication, aesthetic or rights clearance. Receiver must explicitly adopt, manage durable IDs/replay and preserve its own data. No persistent queue or job status; no guarantee of file write/import until user verifies. Example caller is examples/image-request.html; it keeps a request in memory, not across reload. Actual app installation, direct messaging/service API, external AI automation, animation output, public Pages and licensing require separate design and approval. 

## E25b direct browser window (optional)
A caller may use src/image-link.js after the core and image-request modules. `PuppetImageLink.connect(q, trustedCreatorPageURL, {onResult(project,result), onStatus(status)})` opens a separate window on a user click; caller must configure a trusted exact creator URL, never an arbitrary request-controlled URL. HTTPS (or loopback HTTP) only. URL fragment contains random session nonce and caller origin, never image or brief. The receiver uses an exact opener and origin, both sides match source, origin, channel and nonce, use no wildcard postMessage, accept one request and one validated result. Creator shows caller origin, requires preview/approval and a separate explicit return click; caller revalidates hashes, then acknowledges receipt. Acknowledgement means validation, not durable storage/adoption. `dispose()` removes caller listener. File exchange remains fallback if popup blocked, opener isolated by COOP or browser closes/reloads. The opener relationship is only appropriate for mutually trusted applications; not a general external partner authentication mechanism. No server, external AI, persistent queue, secrets, automatic installation or cross-origin code distribution authorization.

## E26a raster creation route
For arbitrary generated artwork, the creator can prepare a raster-oriented AI prompt and manually import a PNG. This is a separate deliberately lossy route, not the strict existing PNG importer. Static PNG only, signature/chunk preflight, <=8 MiB and <=2048px per axis; native browser decode, no network. Contain with centered transparent padding; choose nearest-neighbor or alpha-weighted area average, threshold 1–255 (default 128), deterministic weighted median-cut RGB palette to requested maxColors. No background removal or dithering; opaque backgrounds remain opaque. Color management depends on native decoder. Output reuses bound proposal/approval/result, native PNG and v1 export. Changing settings or source invalidates approval. No automatic AI invocation or external service; visual quality requires human review.

## E26b compare candidates
The PNG route offers side-by-side nearest and area candidates from the same source/threshold. Each candidate is independently compiled and request-bound; one invalid candidate can be refused without suppressing the other. Identical output hashes are reported. Selecting a candidate moves the exact validated raster to the pending preview, not approval. Source, request and option changes invalidate pending comparison and approval. Compare is local, in memory only.

## E26c built-in icon stamps
For custom requests, choose one of nine original indexed 12px teaching templates (cat, mouse, butterfly, leaf, yarn, fish, moth, feather, moon). Nearest-neighbor contain and requested palette budget reuse the pixelize engine. This is deterministic template rendering, not language-to-image AI; no automatic matching to the brief. Preview, explicit approval, result validation and direct/file return are unchanged. Very small target sizes may erase details or be rejected. Rights/publication review remains pending.

## 見やすさを優先する変換

生成AIの画像や手持ちの PNG は、`src/reduce.js` の方法でも変換できます。初めに選ばれているのは、この方法です。以前の2種類も選べます。依頼と結果の形式は変わりません。[変換の仕様](STYLE_CONVERSION.md)
