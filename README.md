# Ebbloop Playground — local development preview

This version is built from the current Ebbloop checkout. It is not the public 0.6.7-alpha site or a published release. The interface and worker run locally, without uploading source. Build on Windows (PowerShell 5.1 or later):

```powershell
.\scripts\build-playground.ps1 -OutputDirectory "$env:TEMP\ebb-playground-preview" -Go "C:\path\to\go.exe"
cd "$env:TEMP\ebb-playground-preview"
python -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765/`. Choose a fresh output directory. The script compiles the actual interpreter into WebAssembly with the matching `wasm_exec.js`, copies static sources and license notices and never publishes. Requires Go as specified in `go.mod` and its dependencies. The binary is deliberately not checked into git.

Syntax, type/name and runtime diagnostics display the original message with the actual one-based location when known. The bilingual jump button maps Unicode code-point coordinates to UTF-16 textarea offsets, including BOM and EOF. Host-only and unavailable local imports have distinct explanations; do not claim a location if none is present. Editing any source invalidates the displayed result and suppresses a late result from an earlier revision; the stop button terminates and reloads the actual worker. The native runner caps input at 8,192 bytes, output at 100 lines / 8,192 bytes, execution at 10,000 steps / 4,096 rows / 8 MiB and has a two-second evaluation deadline. The UI also enforces a five-second worker deadline and 25-second startup deadline. No host filesystem, database or state capabilities are exposed; explicitly selected data can be supplied as a local argument. On HTTPS or loopback, the service worker prepares a verified, versioned static cache. Once the offline status says available, reopening the exact start URL (or index.html) and starting a fresh worker can work without a connection, provided the browser retains Cache Storage. The first visit needs connectivity. No code, results, URL queries or external requests are cached. Different builds use distinct immutable asset directories; an update waits for existing Playground tabs to close before activating. An incomplete or digest-mismatched update never replaces the last complete cache; if that happens while the page is open, it reports that the old version remains available. On other origins or unsupported browsers, online execution remains available. Code and results are not saved automatically; only the chosen language is saved automatically. Explicit drafts can be saved and deleted. Tab leaves the textarea. Ctrl+Enter or Cmd+Enter runs the code.

## Checks

`go test ./internal/playground -v` checks native error positions, no partial output, host/import rejection and the input limit. `go test ./...` and `go vet ./...` run the rest of the repository. The native fixture test accepts `EBB_PLAYGROUND_FIXTURE` pointing to an explicitly chosen JSON object of names and Ebbloop snippets for parity testing (test only). Compare those JSON outputs to the Web Worker using the same inputs.

Español: vista local de desarrollo, aún no publicada. El botón «Ir a línea» selecciona la posición real de un error cuando existe. Los cambios de código descartan resultados obsoletos. Cuando aparece «Disponible sin conexión», puedes volver a abrir la URL de inicio y ejecutar el motor sin red mientras el navegador conserve la caché. El código y los resultados no se guardan automáticamente. Si hay una actualización, cierra las pestañas de Playground y vuelve a abrirlo.

After a current result, the console shows the measured wall-clock response time (worker round trip, not pure interpreter performance). The explicit Save result button downloads JSON with the result, positions and response time; it does not include the full source or contact a service. Diagnostic text or printed output can nevertheless include user-supplied values. Saving is only offered for the current unmodified revision, not canceled or timed-out jobs.

For an additional runtime-only parity check, build `./cmd/ebbplayground` for
`GOOS=js GOARCH=wasm` using the pinned Go toolchain; provide a JSON map of
synthetic snippets to `TestPlaygroundNativeFixture` and pass its parsed JSON
results with the WASM binary and matching `wasm_exec.js` to
`scripts/verify_audit_wasm_parity.cjs`. This runs the actual WASM evaluator in
Node and compares structured output and errors, including empty output on
failure. It does not substitute for browser Worker, service-worker or UI tests.

## Local source and data tools

Choose a UTF-8 CSV/JSON file of 1–4096 bytes; its text is sent **only** to
the local worker as the single `args()[0]` argument. For example:
`print(len(csvDecode(args()[0])))` or
`print(jsonEncode(jsonDecode(List[Int], args()[0])))`.
Clearing data immediately invalidates the last result; the ordinary sandbox
again rejects `args()`. Host file/state/database calls remain disabled.
Selected data is never added to a link, saved draft, or source export. Output
can contain selected data when the user's program prints it; review results.

Import/export an explicitly selected UTF-8 .ebb (up to 8192 bytes).
No execution or desktop permissions are triggered. A draft can be saved,
restored, or deleted explicitly in localStorage. Neither draft nor shared
source is restored automatically. Code links use a bounded, canonical
base64url URL **fragment** and require separate review consent. A receiving
page only offers a Load code button; it doesn't execute automatically.
Common-looking literal secret assignments and private keys are blocked,
but this is not a comprehensive secret scanner. Never share private data.
The fragment is removed after loading; it may already exist in browser
history or clipboard. A network connection is not used to store code.

## Optional aggregate metrics (local only)

Off by default. Opt in using the checkbox; the browser stores only bounded
totals for completed successful/error/timeout/cancelled runs and response
under/over 250 ms, never code, selected input, result/error text, timestamp,
identifier or individual durations. No metrics are sent anywhere. A run
already in progress when enabling is not counted; stale source results do
not count. Export is an explicit aggregate JSON download. Unchecking or
Delete and disable removes the stored aggregate; browser storage errors or
malformed records do not trigger collection. Best-effort browser totals,
not exact cross-tab analytics or a remote telemetry service.

The bootstrap is ES5 and only loads the modern application when the required
browser capabilities are present. An unsupported engine exposes a clear
status, editable source and an explicit safe download instead of a broken
Run control. This is a conservative fallback, not a legacy WASM interpreter.

The code size selector magnifies both the editor and its output/line numbers
up to 200% without changing source. The cloud QA fixture tests real Chromium
pinch zoom, responsive reflow and actual AX accessibility-tree labels and
focus. Manual NVDA/Orca and mobile virtual keyboard tests remain separate.

On Linux, build WASM with Go and use `scripts/build_playground_local.py`
with the compiled WASM, Go's wasm_exec.js and a new output directory. It
creates the versioned static asset manifest locally, not a deployment.

## Local multi-file projects (0.6.8-alpha candidate)

Add or explicitly import up to seven UTF-8 modules, each ≤8192 bytes and
total source (including main.ebb) ≤32768 bytes. Module names are restricted to
flat ASCII filenames (letters, digits, underscores, hyphens and .ebb);
case-insensitive duplicates, paths, cycles, missing modules and external
packages are rejected. Only the provided in-memory module sources are
resolved; no filesystem, network or registry access exists. Value functions,
type aliases and nominal enums use the real project resolver. Modules remain
pure. All execution uses the same WASM time, step, row, memory and output
limits. The error location identifies the actual file; Go's code-point
positions map to the corresponding editor selection. Changing any module
invalidates results, including delayed worker results. Modules are not
automatically saved, uploaded or included in source links/drafts; each can be
downloaded explicitly. Only main.ebb runs as the entry point. The Android
runner keeps its existing single-file mode.

Use **Download complete project** for one portable `.ebbproject.json`
archive (version tag, main source, and ordered filename/source pairs only).
No selected CSV/JSON input, runtime output, metrics, credentials from the
browser, or other storage is included. Loading an explicitly chosen archive
replaces the editor and modules only after complete validation, clears any
selected input data, invalidates the previous result, and never executes code.
Malformed/oversized archives and duplicate module names leave the editor
unchanged. An in-progress import is canceled if the source/module state
changes before the read completes.

Local project search supports exact, case-sensitive text in main.ebb and
up to seven local modules. Results are ordered by file and source position
(up to 100), update with edits and jump to the precise selected text,
including Unicode and imported CRLF files. Search is not persisted or sent
over the network and does not execute programs or read selected data files.

Local formatting: the Format buttons for main.ebb and the active module invoke the same bounded lexical formatter as the CLI in a dedicated WASM worker. Tokens, quoted text and comments remain unchanged; line endings normalize to LF. Formatting never evaluates source, and an immediate Undo is available until the project changes. Invalid or stale input is left untouched. Works in cached offline builds.

Local project symbols: list named top-level declarations in main.ebb and local modules, jump to an exact identifier, and see how many files with lexical errors were skipped. The list is limited to 100 symbols, is invalidated on project edits and works offline via the same WASM lexer used by VS Code. No project execution or upload occurs.


## 0.6.9 development lessons (local build)
Use named arguments to calculate an invoice, atomic typed channel batches
to receive FIFO data without mutating earlier snapshots, or exact rational
frame conversion for 30000/1001 fps. The local examples and practice
challenges run the actual interpreter compiled to WASM. They never add a
network, process, package or filesystem permission. The examples and
challenges are translated into Spanish/English; explicit load and run
remain separate. No public deployment is implied.

The subsequent local lessons cover exact integer fraction reduction,
trailing-window counts and heterogeneous mutual function groups. The
static website adds three examples and three edit-and-run challenges;
Studio provides eleven guided runnable examples in total. In a browser
that fails the capability gate, unsupported lesson/format/project controls
are disabled while editing and exact source download remain available.

## Named full-project browser library (0.9.0-alpha candidate)

Open **Biblioteca de proyectos / Project library** for five private, opt-in browser slots. Save the current entry and modules under a unique 1–32-character name, review and load a saved project, or import a validated source-only project archive directly into a slot without opening or executing it. Overwriting, deleting, importing and loading require a separate confirmation; a source edit, changed selection, separate tab storage change or changed stored bytes invalidates the review. The load preview lists file totals, byte totals and added/removed/modified counts. The editor's previous valid source can be restored immediately until another edit. Loading clears external selected data and does not execute; undo restores code only, never input data. Download any slot in the existing interoperable .ebbproject.json format. The existing single-file draft is independent.

Slots store only source and module names/content plus the chosen project label. Existing 8 KiB/file, 32 KiB project and seven-module caps apply. Serialized storage is capped at 256 KiB/slot, malformed Unicode and duplicate module names are rejected, and an invalid stored slot can be explicitly deleted without loading. Data/results/metrics are not included. Storage is not an encrypted vault, so never put secrets in source. Cross-tab changes invalidate pending reviews; this is not collaborative merge/version control.

Local verification on 2026-12-31: scripts/verify_playground_library_ui.py passed 27 real Chrome checks against independently inspected v0.9.0-alpha WASM (SHA-256 af1e544d0fd01cd234e12765e95ab82bff0d82859f5a7378672b9e8aa629c87b). Native WASM results 42, 63 and 84 matched after load, undo and archive import; source-only storage, malformed data refusal, independent slots, stale/cancel, cross-tab invalidation, confirmed deletion and corrupted-slot handling passed. After switching Chromium offline, a reload restored the library and executed WASM 84. Responsive checks passed at 320, 360, 768 and 1360 pixels, with no external requests or browser errors; desktop/mobile screenshots were reviewed. Local build asset identity 01a713434e5f4387b35fc65053ed9f1033a0e6e867735d6661735eb0ad4d8c9a. No publication or production access.

## Offline output regression cases (0.9.0-alpha candidate)

Open **Pruebas de salida / Output tests**. Five explicit local slots can store named entry source, exact expected console output and optional text argument (args()[0], including explicit empty input). The active modules are validated and frozen at run time, while each case has its own main.ebb. The existing editor, console, selected input, draft, library and optional metrics are not changed. Cases run selected/all in their own version-checked WASM Worker. Startup is bounded at 25 seconds, each case at five seconds; cancellation, editing the project, another tab changing saved cases or page closure terminates the worker and suppresses stale callbacks. Completed reports are tagged if the project later changes. Actual output is compared exactly (including whitespace); truncated output is never a pass. Reports distinguish pass, mismatch, runtime error, truncation and invalid response and give bounded snippets, first differing code-point index and file/line diagnostics. Source and expected output are capped at 8192 UTF-8 bytes; argument at 4096 bytes; no network or new permissions. Cases are reusable with active modules, not a general assertion framework; data stored in local browser preferences are not encrypted, so do not include secrets.

Local Chrome audit (2026-12-31) passed 24 actual checks with independently inspected v0.9.0-alpha WASM SHA-256 af1e544d0fd01cd234e12765e95ab82bff0d82859f5a7378672b9e8aa629c87b. The expected two out of five cases passed using imported modules (42) and real selected argument; deliberate mismatch, runtime diagnostic and truncation were correctly rejected, including a separate explicit empty argument case. Saved cases survived reload and executed again while offline. The editor/console, selected data, draft, local library and aggregate metrics were preserved. Cancellation suppressed stale callbacks, project edits stopped the suite, input/duplicate validation and confirmed deletion passed. Bilingual and responsive checks at 320/360/768/1360 passed; zero browser errors and zero external requests. Final polished build identity c9c3ef36e728ccf4943b4b8394f6bf3a1974a3099ea7980996d2f16d07a5a2cc also passed all 27 previous library checks. No publication or production access.
