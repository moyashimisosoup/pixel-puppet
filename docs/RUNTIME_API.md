# Mini Runtime E2a (experimental)
Browser: core.js then runtime.js via script; Node: require("./src/runtime.js"). Runtime uses existing v1 compile/sample, no third-party runtime deps. Pin a tested commit and vendor both files; no latest CDN. The code is MIT licensed: copy LICENSE with both files. Artwork is not covered (see ASSETS.md).
```js
const cat = await Puppet.load("./c08.json");
cat.mount("#cat", {scale: 4}).play("idle");
cat.play("hop", {loop: false, next: "idle"});
```
- create(project): compile private v1 data; load(project or URL): async, explicit fetch, JSON max 4Mi characters after reading (not a streaming limit). Caller is responsible for trusted URL/response. No implicit network.
- loadSheet(JSON URL or parsed JSON, image URL or bytes?): plays the light format of [SHEET_FORMAT.md](SHEET_FORMAT.md) through the same player. Reads the named PNG beside the JSON unless an image is given. Checks the format, colors, sizes and, on HTTPS or localhost, the SHA-256 of the PNG.
- mount(selector or element/canvas, {scale:1..32 integer}): creates owned canvas in container or uses supplied canvas. Internal native resolution, CSS pixelated. Exact physical-pixel alignment at arbitrary DPR/zoom not guaranteed.
- play(clip,{loop?,next?,restart?}): default clip loop; next only for nonloop, starts at time zero (no backlog). Duplicate active clip ignored unless restart true.
- pause/resume/seek(ms)/stop(): stop shows original. seek clamps nonloop or wraps loop. Nonloop completion holds final frame (ended). snapshot returns detached pixel/palette copy.
- advance(ms): deterministic manual clock for unmounted player; mounted player shares RAF (do not call advance manually in production). Hidden document freezes clock; reduced motion at mount/play prevents auto-run, resume respects preference. Live preference changes to reduce pause mounted playback at the current frame and release the shared scheduler when all players are paused. Turning reduction off does not auto-resume; the consumer may explicitly resume or play. Destroy/remount removes the old media listener (legacy addListener supported). Explicit seek remains available.
- setPalette(colors): identical size, transparent index 0, opaque remaining entries; original project unchanged. destroy(): idempotent; owned canvas removed, supplied canvas left, schedule released; other methods reject.
- example: examples/runtime.html. E2a is v1 only; PNG strict import, v2 parts, distribution artifact and actual app integration remain next steps.
