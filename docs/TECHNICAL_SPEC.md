# FreeKickTool Technical Specification

The app is a build-free static ES-module application with three layers. [index.html](../index.html) is the lowercase GitHub Pages entry point and loads [styles.css](../styles.css) and [js/main.js](../js/main.js). The main module starts [js/app.js](../js/app.js). It has no package installation, runtime JavaScript library, or backend. The interface loads the variable Inter family through the supplied Google Fonts stylesheet, with `sans-serif` as its fallback. The FreeKickTool header, card titles, tab labels, and button labels use the bundled TNR Bitmap font at [fonts/tnrbitmap.ttf](../fonts/tnrbitmap.ttf).

## Documentation layout

The app and HTML readme both declare the root-level favicon.svg as an SVG site icon through a relative link. Its drum emoji uses the browser's system emoji font without external assets or scripts.

Project maintenance instructions, history, the original development plan, product requirements, and this technical specification live in `docs/` as `AGENTS.md`, `CHANGELOG.md`, `DEVELOPMENT_PLAN.md`, `PRD.md`, and `TECHNICAL_SPEC.md`. README.md and readme.html remain at the project root. Links from the readmes use `docs/` prefixes; links from these documents to application files use `../` prefixes. Documentation relocation does not change the app entry point or GitHub Pages publishing root.

## Architecture and module boundaries

| Layer | Files | Contract |
| --- | --- | --- |
| UI | `index.html`, `styles.css`, `js/ui.js` | `createUI(actions)` binds DOM events to application callbacks and returns rendering, transport-state, preset-state, reference-state, download, and notification methods. It owns SVG construction and temporary drag/value-editor state. |
| Audio engine | `js/audio-engine.js` | Pure synthesis/analysis/encoding functions plus an `AudioEngine` instance that lazily owns the AudioContext, generated and reference sources, and live analyzer. No DOM or storage access. |
| Application logic | `js/main.js`, `js/app.js`, `js/parameters.js` | The main module calls `createApplication()`, which owns current sound parameters, BPM/loop timer, reference data and visibility, selected slot, and preset bank. Parameter definitions specify bounds, steps, defaults, and preset normalization independently of HTML. |

UI callbacks carry plain parameter values or selected File objects. The app updates canonical parameter state, generates a 24 kHz preview, measures its strongest peak, and passes buffers and display values to the UI. The UI uses the engine’s pure envelope math to draw curves. Playback receives the app’s parameters directly, never DOM controls. Reference decoding returns `{ samples: Float32Array, sampleRate }`; analysis returns a peak frequency and 320 normalized spectrum levels. The UI maps those levels into SVG coordinates. The app schedules animation frames and sends live analyzer snapshots to the UI, where peak-hold display state is kept. Reset restores synth and transport defaults while retaining the bank, selected slot, reference, and visibility state.

## Static hosting and compatibility

[mockup.html](../mockup.html) is an exact copy of `index.html` for local UI testing on the same server. It loads the same `styles.css` and `js/main.js`, so it shares the preset storage key and reference behavior with the live app. Update it from `index.html` when the live markup changes.

Serve the project over HTTP(S). Native module imports are relative and include their `.js` extensions; local stylesheet, font, and document links are relative as well. This supports both the site root and GitHub Pages repository subpaths without a bundler or base-URL setting. Google Fonts is the sole external asset origin. Direct `file://` opening is no longer supported because browsers restrict module loading there.

For local use, run `python3 -m http.server 8000 --bind 127.0.0.1` from this directory and open `http://localhost:8000/`. Inter loads when Google Fonts is reachable; otherwise the browser uses the declared sans-serif fallback without affecting instrument behavior. GitHub Pages can publish the repository root from a branch; `.nojekyll` disables Jekyll processing. No build workflow is required. Modern browsers need ES modules, Web Audio, SVG, pointer events, File/Blob APIs, and localStorage for persistence. AudioContext creation/resume remains tied to user actions.

The preset storage key and version-1 bank format remain unchanged. Storage is origin-scoped; changing from a local file to localhost or GitHub Pages does not transfer saved slots. Export/import the bank to migrate. Sites on the same origin may share the existing key. Reference files remain in memory and are neither uploaded nor saved in presets. Network requests fetch application assets plus the Inter stylesheet and font files from Google Fonts; no audio or preset data is included in those requests.

## Parameter contract

The app uses a centered 16 px SVG repeat icon with two opposing arrows for the Loop button.

The Key tooltip describes pitch without MIDI references. A red (`#ff0000`), underlined lowercase readme link below the control sections opens [readme.html](../readme.html) with `target="_blank"` and `rel="noopener noreferrer"`. The standalone HTML guide includes only the TLDR section (including heading variants such as tl;dr) and Using the instrument section from README.md, in that order, beneath the app title. It preserves their wording, capitalization, links, and emphasis, along with the existing navigation and styling. Like the app, the page uses Inter from Google Fonts except for the TNR Bitmap FreeKickTool header; it uses semantic headings, paragraphs, and lists with no JavaScript. Its inline stylesheet uses a white background, black text, underlined blue (#0000ee) links, and `color-scheme: light`. Relative asset and navigation URLs support localhost and GitHub Pages repository subpaths. Whenever README.md changes, update readme.html in the same edit using those two sections only, as required by AGENTS.md; no runtime Markdown renderer or build step is required.

The page body uses `user-select: none` and `-webkit-user-select: none`. Number and text inputs override these properties with `text` to support direct value editing.

The interface uses Material 3 CSS color, shape, spacing, motion, and typescale tokens in a dark-only scheme. All shape corner tokens are 0, so every control has square edges. Range inputs use the Material 3 standard slider style: a 4 px track, a 20 px handle, and a state layer on hover, focus, and press in both WebKit/Blink and Firefox pseudo-elements. The WebKit thumb has a −8 px top margin to center it on the track.

The main column uses a 1120 px maximum width. The preview card keeps a 668 px maximum width. At 1136 px and wider, the control card and the Output card stack in a 320–420 px right column beside the preview card, with the Output card below the control card. Below 1136 px, all three cards stack and stay centered at 668 px. Both preview SVGs use `preserveAspectRatio="none"` inside bordered plot frames at 120 px height. The second plot frame adds 8 px top margin. The waveform plot draws a horizontal center guide line; the spectrum peak-hold trace stays in the DOM but is hidden. The preview card orders the plots, reference controls, transport, and preset bank. The control card uses accessible tabs with `role="tablist"`, `role="tab"`, and `role="tabpanel"`; only the selected panel is visible, and ArrowLeft/ArrowRight move between tabs. Tabs are Sine pitch env., Sine amplitude env., Noise amplitude env., and Tone. The selected tab uses a primary-container filled highlight. The Output card holds Gain, Length, Fade out, and the Bounce WAV button with a 24 px Material download icon in its header; its three sliders sit in one row above 720 px and stack below it.

The app uses a normal, non-sticky header block with a 28 px/32 px TNR Bitmap title (weight 400) and a TNR Bitmap opening paragraph (16 px/24 px, 62ch maximum width). The paragraph reads “An open source no-nonsense kick generator tool. It’s made of sine and noise, with some controls and handy referencing tools.” Interface text uses TNR Bitmap, including card titles and 20 px tab labels. Tooltips, value readouts, editable values (outputs, inputs, key frequency, key name, pitch readouts, and spectrum grid labels), and preset slot numbers use Inter. Slider titles (control labels) are 16 px/24 px. The click frequency label is “Click freq.” The readme link uses red (#ff0000) and stays underlined. Hidden tooltips use `display: none` and only show on hover or focus, so they never add horizontal overflow at any viewport width. The Reset control is a Material reset icon button (`restart_alt` path) with `aria-label="Reset"`.

| Control | Range | Step | Default |
| --- | --- | --- | --- |
| Key | C1–B1, note numbers 24–35 | 1 semitone | E1, 28 |
| Pitch Amount | 0–48 st | 1 st | 24 st |
| Pitch Time | 1–250 ms | 1 ms | 45 ms |
| Pitch Curve | −100–100 | 1 stored unit | 0 |
| Pitch Curve vertical | −100–100 | 1 stored unit | 0 |
| Body Attack | 0–100 ms | 1 ms | 1 ms |
| Body Decay | 20–2,000 ms | 1 ms | 500 ms |
| Body Curve | −100–100 | 1 stored unit | 0 |
| Body Curve vertical | −100–100 | 1 stored unit | 0 |
| Click level | −60–0 dB | 1 dB | −32 dB |
| Click frequency | 300–10,000 Hz | 100 Hz | 3,500 Hz |
| Click width | 0.25–4 oct | 0.25 oct | 1 oct |
| Click Attack | 0–50 ms | 1 ms | 1 ms |
| Click Decay | 1–250 ms | 1 ms | 25 ms |
| Drive | 0–100% | 1 percentage point | 20% |
| Band EQ | 20–1,000 Hz | 1 Hz | 120 Hz |
| Band Q | 0.1–10 | 0.1 | 2 |
| Band gain | −6–+6 dB | 0.1 dB | 0 dB |
| Gain | −36–+6 dB | 0.1 dB | 0.0 dB |
| Length | 100–2,000 ms | 1 ms | 600 ms |
| Fade out | 0–200 ms | 1 ms | 10 ms |
| BPM | 30–300 | 1 BPM UI step | 120 BPM |

The sound controls are captured in presets. BPM and loop state belong to the preview transport. Numeric readouts associated with labeled slider rows accept double-click editing. Enter or blur commits a finite value after clamping and step rounding, and Escape cancels. Both curves support pointer capture and dragging in two dimensions at two shape units per CSS pixel. Left/right arrow keys adjust the horizontal axis and up/down adjust the vertical axis in increments of five. Home/End set the horizontal limits. Enter or double-click resets both axes. The existing time, amount, attack, and decay controls retain their values while the handles move.

Key uses − and + buttons backed by a value with minimum 24 and maximum 35. Each click moves one semitone within those bounds. Preset recall and Reset update the same value, and rendering refreshes the note and frequency readouts.

## Synthesis and rendering

The Tone control labels are Drive, Band EQ, Band Q, and Band gain. Their stored parameter names remain `drive`, `eqFrequency`, `eqQ`, and `eqGain`. Imported EQ frequencies above 1,000 Hz clamp to the current maximum.

`generateSamples(parameters, sampleRate)` returns a mono `Float32Array` with `ceil(sampleRate × lengthSeconds)` samples. It serves the waveform preview at 24 kHz, the audition buffer at the AudioContext sample rate, and WAV export at 48 kHz.

1. **Sine pitch.** Convert Key to hertz using `440 × 2^((key − 69) / 12)`. Starting pitch is the base frequency multiplied by `2^(amount / 12)`. Integrate the instantaneous frequency into the sine phase. Internally, Pitch Time has a 4 ms floor even though the UI permits values down to 1 ms.
2. **Sine amplitude.** Attack is a linear rise. The post-attack fall uses `Decay / 5.5` as its base time constant and applies the amplitude Curve.
3. **Noise click.** Use deterministic pseudo-random white noise with seed 19. Cascade a first-order high-pass and low-pass. Nominal cutoffs are `frequency / 2^(width / 2)` and `frequency × 2^(width / 2)`, with frequency capped at 0.45 times the sample rate, a 20 Hz floor on the high-pass, and the same sample-rate cap on the low-pass. Apply a linear attack, exponential decay, and the Click level gain.
4. **Tone.** Sum body and click. At Drive 0%, pass the sum through the saturation stage directly. Above 0%, apply `tanh((body + click) × drive) / tanh(drive)`, where `drive = 1 + Drive / 25`. Feed this result into a peaking bell EQ controlled by Frequency, Q, and Gain.
5. **Output.** Multiply the Tone result by `10^(outputDb / 20)` and a linear tail fade, then clamp to `[-1, 1]`. Cap the fade duration at Length. Final output clamping still applies at Drive 0% if the signal exceeds full scale.

The EQ uses normalized peaking biquad coefficients computed once per rendered buffer. Define `A = 10^(gainDb / 40)`, `w = 2 × pi × frequency / sampleRate`, and `alpha = sin(w) / (2 × Q)`. The numerator coefficients before normalization are `[1 + alpha × A, -2 × cos(w), 1 - alpha × A]` and the denominator is `[1 + alpha / A, -2 × cos(w), 1 - alpha / A]`. Divide each coefficient by the denominator’s first value. A transposed direct-form II filter applies these coefficients with fresh state for each one-shot. Gain 0 dB bypasses the filter for an exact pass-through. Frequency is capped internally at 0.45 times the render sample rate, including the 24 kHz preview. All synthesis render paths use the same filter implementation.

Tone adds numeric `eqFrequency`, `eqQ`, and `eqGain` fields to each saved preset. Existing version 1 banks remain compatible, with absent EQ fields initialized to 120 Hz, Q 2, and 0 dB respectively. The shared parameter definitions supply their defaults, preset range validation, and reset values. UI controls preserve the same limits and numeric entry behavior.

The sine pitch and amplitude share the following fall function. Pitch uses elapsed time since trigger and amplitude uses elapsed time after Attack.

```text
scale = 2^(3 × shape / 100)
exponent = 2^(-2 × verticalShape / 100)
progress = elapsedSeconds / timeConstantSeconds
level = exp(-progress)
fall = (level / (level + (1 - level) / scale))^exponent

instantaneousHz = baseHz × (1 + (2^(amount / 12) - 1) × fall)
bodyAmplitude = attackGain × fall
```

With both shape axes at zero, the fall is the original exponential. Negative horizontal values shift the fall earlier and positive values shift it later. Positive vertical values raise the curve and negative values lower it. The pitch approaches Key asymptotically, and Amount 0 holds it at Key. Each SVG Curve graph samples the same fall function over 5.5 time constants and includes the attack segment for amplitude. The handle uses the base fall’s 25% time position, with its height adjusted by the exponent, so it stays on the edited fall. Vertical shaping leaves the starting level and final asymptote intact.

Preset slots also store numeric `pitchCurveVertical` and `bodyCurveVertical` fields, each clamped to −100–100. Missing vertical fields default to zero when importing or recalling older presets.

## Playback and analysis

- **Synth transport.** Create or resume a Web Audio `AudioContext` on demand. Each hit plays through an `AudioBufferSourceNode` and an `AnalyserNode`. A new synth hit stops the previous source. A `setTimeout` preview loop triggers immediately when enabled and repeats at `60000 / BPM` ms. Long tails can be truncated on retrigger. The UI's `bindPlaybackShortcuts` binds case-insensitive F to generated playback and R to independent reference playback. R only acts while a reference is loaded. The handler ignores repeated, composing, already-prevented, Ctrl, Command/Meta, and Alt events, plus events inside non-range inputs, textarea, select, or editable content. Focused range inputs explicitly allow F/R unless they are inside editable content; numeric value editors and the BPM field continue to block shortcuts. Buttons and sliders can retain focus while letter shortcuts work. Playback buttons declare `aria-keyshortcuts` as F and R respectively. Space is no longer a global audition shortcut; normal focused-button keyboard activation remains available.
- **Waveform.** The SVG samples 420 points across the longer of the synthesized kick and any loaded reference. The shorter signal is padded visually with a zero line. Hiding a loaded reference changes visibility while keeping the shared time scale.
- **Live spectrum.** The synth analyzer uses a 4,096-point FFT, a −100 to −10 dB display range, and 0.65 smoothing. A `requestAnimationFrame` loop plots 320 log-spaced points with peak hold reset on a new hit. The grid spans 20 Hz to 20 kHz. The live trace caps its axis at Nyquist when the device sample rate is below 40 kHz.
- **Reference audio.** Decode a selected file with `decodeAudioData`. Average its channels to mono, detect onset at the first sample reaching 1% of the absolute peak, and keep up to two seconds from there. Reference playback routes directly to the audio destination and bypasses the synth analyzer, envelope, Drive, and Gain. Reference data lives in memory. Its static spectrum averages power from 4,096-sample Hann windows with 50% overlap and maps the result to the 20 Hz–20 kHz grid.

## Peak frequency readouts

FKT and REF omit `data-help` tooltips. Load reference and preset action buttons keep `data-help` text but show no button tooltip; slider labels still show tooltips. Empty preset slots use the same outline as filled slots. The readme link stretches across the column so the whole row is clickable. Curve editors use a 48×48 viewBox with 6-unit padding, a 36-unit plot, and an 8-unit handle. Text buttons use a unit line height for a compact, vertically centered text line.

The reference controls place the X clear icon immediately before headphone playback. Both use centered 14 px SVGs in 30 px buttons and retain the accessible labels Clear reference and Play reference.

Readout source labels are FreeKickTool and Reference. FKT and REF buttons in the reference control row call `setGeneratedVisibility` and `setReferenceVisibility` respectively. Each uses `aria-pressed` to reflect visibility and switch between eye and crossed-out-eye SVG groups. Generated visibility covers the waveform, current and peak spectrum traces, and generated pitch readout. Reference visibility covers its waveform, spectrum, and pitch readout. The grid remains visible. REF is disabled until a reference is loaded. Loading or clearing a reference resets its visibility to shown, while generated visibility is independent.

The main spectrum SVG has a 1 px CSS outline in `var(--line)` (#3a3a3a), matching the minor grid lines and preserving the plot’s layout dimensions. Both plot frames use a local light palette: white background, black generated traces, medium red (`#c62828`) reference overlays, light gray minor grid and center guide lines, darker gray major grid lines, and dark gray grid labels. Pitch readouts inside the spectrum frame use black and medium red text on a near-white background.

The spectrum wrapper carries right-aligned HTML text overlays labeled FreeKickTool and Reference, colored white and light gray respectively, with an 8 px right inset. Generated detection runs on the 24 kHz preview buffer after each render. Reference detection runs once per successful file load and its readout follows reference visibility and clearing. Both use `detectPeakFrequency` on audio samples. The labels show frequency to one decimal place, or “No peak detected” for silent input.

The detector sums power across 4,096-sample Hann-windowed FFT frames with 50% overlap over the whole one-shot. It selects the strongest spectral bin from 20 Hz to the lower of 20 kHz and the usable Nyquist bins, then refines its frequency with a log-power parabolic fit. A louder harmonic can determine the displayed frequency. Audio with a peak amplitude below 0.00001 returns no detected peak.

## File formats and persistence

- **Preset bank.** Store one object with `version: 1` and exactly six `slots` in `localStorage` under the existing `kickbot-preset-bank-v1` key. Slots are `null` or objects with numeric `key`, `pitchAmount`, `pitchTime`, `pitchCurve`, `bodyAttack`, `bodyDecay`, `bodyCurve`, `clickFrequency`, `clickWidth`, `clickLevel`, `clickAttack`, `clickDecay`, `drive`, `output`, `length`, `fadeOut`, `eqFrequency`, `eqQ`, `eqGain`, `pitchCurveVertical`, and `bodyCurveVertical`. Normalize imported values to current bounds and steps. Missing curve fields default to zero. An import replaces the bank and selects its first populated slot, or slot 1 if all are empty. Startup selects slot 1 and recalls it if populated. Export uses `FreeKickTool_presets.json`. Storage availability depends on browser context. JSON imports support moving a bank across contexts.
- **WAV bounce.** Generate a fresh one-shot and encode little-endian RIFF/WAVE, signed 24-bit PCM, mono, at 48,000 Hz. Download through a Blob URL. The name follows `FreeKickTool_<key>_<length>ms_yyyymmdd_hhmm.wav`. Convert the sharp symbol to `sharp` for filenames. Obtain the suffix from the browser’s local date and 24-hour clock.

## Verification checklist

`npm test` runs the dependency-free Node.js test suite in `tests/regression.test.js` (Node 18+). The package manifest marks JavaScript as ES modules and provides this test command; it introduces no runtime dependency or build step. Tests cover parameter limits against HTML, deterministic rendering, duration/sample bounds, WAV headers and PCM endpoints, strongest-peak analysis, old/new preset banks, reference preparation, independent audio routing, app workflows, storage failure, and static asset paths for the main app and HTML readme. The application factory accepts a view factory, audio engine, storage accessor, and animation scheduler for checks without a browser DOM.

During the split, 20 render cases across 24, 44.1, 48, and 96 kHz were compared with the original implementation. Samples, peak detection, and encoded WAV bytes matched exactly. The extracted CSS and HTML markup were also compared with the original. Live browser checks at a repository-style subpath verified startup, editing and clamping, two-axis keyboard curve adjustment, playback startup, preset recall, local reference loading/listening/visibility/clearing, and Repeat/Reset. No browser errors or warnings were observed. These checks do not substitute for listening tests across browsers.

- Serve the app over HTTP and check Play/F generated playback, headphone/R reference playback, Loop at 120 BPM, and Reset. Check uppercase shortcuts, R without a loaded reference, F/R with slider focus after pointer adjustment, value-editor/BPM typing and browser-shortcut guards, and that Space no longer globally auditions. Verify that changing parameters affects the next hit and that Reset leaves stored presets and reference data available.
- Inspect range bounds and exact-value editing, then verify both curve directions, double-click reset, keyboard adjustment, and separate preset recall for the two curves.
- Load a local mono or stereo sample. Check onset alignment, visual Hide/Show, independent listening, and Clear. Try malformed and silent input to confirm that the loader reports an error.
- Export at the minimum, default, and maximum Length. Confirm a 48 kHz, 24-bit mono WAV with 4,800, 28,800, or 96,000 frames respectively. Check zero-padding and local 24-hour naming across midnight.
- Round-trip all six preset slots, including empty slots and an older file without curve fields. Check invalid JSON and storage-denied behavior. Verify the main app and HTML readme over HTTP, including from a repository subpath.

See [PRD.md](PRD.md) for product scope and [CHANGELOG.md](CHANGELOG.md) for the release history and future work.
