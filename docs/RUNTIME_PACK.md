# Runtime pack consumer guide (evaluation)
1. From the local personal Library export the runtime pack. Do not put private assets in public repositories. Rights are unverified; confirm rights independently before distribution.
2. Use a fixed reviewed Pixel Puppet revision (not an unpinned main) and Node 22+.
```sh
node tools/runtime-pack.cjs verify puppet-runtime.pack.json
node tools/runtime-pack.cjs extract puppet-runtime.pack.json new-evaluation-dir
```
Verify is read-only. Extract validates all entries before creating a new directory; existing directories are refused. If an I/O failure interrupts extraction, inspect the incomplete new directory; nothing is installed into another app.
3. Inspect manifest.json: key, file, name, category, tags, dimensions, clips, bytes, SHA-256, originalHash, rights. Extracted project bytes exactly equal UTF-8 JSON.stringify(project) without trailing newline; SHA-256 covers those bytes. OriginalHash covers the original RGBA with dimensions using layers.js. Hashes detect inconsistency, not authorship or authenticity.
4. In an isolated consumer experiment, copy only approved assets and pinned core.js/runtime.js after rights review. Load a project with Puppet.load or Puppet.create; mount/play/destroy per RUNTIME_API.md. Keep fallback artwork, test exact frame pixels, lifecycle, reduced motion, mobile and cache behavior. Do not change production or publish without approval.
Limits: 32 assets, 32 MiB compact pack, strict v1 manifest; no ZIP, no network, no auto install. Current export includes all personal entries, not sample catalog or editing history.
