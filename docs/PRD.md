# FreeKickTool Product Requirements

FreeKickTool is a personal, local browser instrument for shaping and bouncing electronic kick one-shots. A producer can tune a sine body to a fixed note, shape the transient and tail, compare the result with a local sample, and bring the finished WAV into a DAW.

## Users and goals

- Electronic music producers making tuned kicks, including long 808-style one-shots and shorter, click-heavy kicks.
- Workflows that need fast auditioning, precise parameter entry, repeatable presets, and a WAV ready to drag into a project.
- Personal use through a local HTTP server or GitHub Pages. Reference audio is processed in the browser.

## Main workflow

1. Open the locally served or GitHub Pages [app](../index.html) and choose the kick’s Key.
2. Shape the sine pitch and amplitude, then adjust the noise click and output.
3. Audition a generated hit with Play or F, or preview repeated hits at the chosen BPM.
4. Optionally load a reference sample, audition it independently with the headphone button or R, and compare its waveform and spectrum with the synthesized kick.
5. Save the sound in one of six slots or bounce it as a WAV. Export the full preset bank to back it up or move it between browsers.

## Product requirements

| Area | Required behavior |
| --- | --- |
| Fixed tuning | Key selects the sine body’s base note from C1 to B1 using − and + buttons. Show the note and frequency. Default to E1, displayed as 41.2 Hz. |
| Sine pitch | Keep Key, Amount, and Time directly editable. A 52 × 52 px Curve editor shapes the pitch drop relative to Key. |
| Sine amplitude | Keep Attack and Decay directly editable. A second 52 × 52 px Curve editor shapes the decay after the attack. |
| Curve interaction | Show a square handle on each graph. Drag horizontally and vertically to bend the envelope. Left or down brings the fall forward, and right or up holds more level. Double-click resets both axes. Keep Amount, Time, Attack, and Decay at their selected values while shaping. Show explanatory help on each Curve label. |
| Noise click | Shape the transient with Click level, Click frequency, Click width, Attack, and Decay. Default to −32 dB, 3,500 Hz, 1 oct, 1 ms, and 25 ms respectively. The click frequency is independent of Key. |
| Tone | Provide Drive followed by a bell EQ with Band EQ, Band Q, and Band gain. Drive at 0% bypasses saturation. Band EQ defaults to 120 Hz with a 20–1,000 Hz range. Band Q defaults to 2 with a 0.1–10 range. Band gain defaults to 0 dB with a −6 to +6 dB range. Process the EQ after Drive and before Gain. |
| Output | Provide Gain, Length, and Fade out. Length controls the duration used for playback and WAV bounce, from 100 to 2,000 ms. Gain defaults to 0.0 dB and adjusts in 0.1 dB steps with a one-decimal readout. |
| Editing | Show each applicable slider’s value and units. Double-click a numeric readout to type a value within the control’s bounds and step size. Double-click the slider itself to restore its default. |
| Audition | Play the current synth settings from the Play icon or F when focus permits. R plays a loaded reference independently and does nothing without one. Shortcuts are case-insensitive and remain active while a slider is focused. Disable them during value-editor, BPM, and other text entry, while retaining the guards for held-key repeats and Ctrl/Command/Alt combinations. Loop previews one hit per beat at 30–300 BPM. Reset restores synth and transport defaults. |
| Visual feedback | Show a synth waveform and a live log-frequency spectrum with peak hold. The waveform and spectrum plots use a light scheme inside the dark UI: white background, black traces, and gray guides. Include major grid labels at 100 Hz, 1 kHz, and 10 kHz. Overlay the detected strongest spectral peak’s frequency at the right side, labeled FreeKickTool in black and Reference in medium red (`#c62828`) for a loaded reference. Display “No peak detected” for silent input. FKT and REF toggle buttons independently show or hide each source’s waveform, spectrum, and pitch readout. Use an eye icon when visible and a crossed-out eye when hidden. |
| Reference comparison | Open a local audio file in a browser-supported format. Play it with the headphone button. Overlay its onset-aligned waveform and averaged spectrum in medium red (`#c62828`). Hide or show both overlays together, and clear the sample independently. Reference actions leave synth parameters intact. |
| Presets | Select one of six slots. SAV captures the current sound, including both curve shapes. DEL empties the selected slot and keeps the current sound loaded. EXP exports the whole bank as one JSON file, and IMP imports a bank. |
| WAV bounce | Download a mono 48 kHz, 24-bit PCM WAV of the synthesized kick using the current settings. Append the browser’s local date and 24-hour time as `_yyyymmdd_hhmm` before the extension. |

## Interface

Use the 🥁 drum emoji as the browser site icon for the app and HTML readme.

Disable selection of interface text. Allow selection inside editable values so users can replace typed numbers.

Frame the spectrum analyzer with a thin gray border matching its minor frequency grid. Keep the waveform and spectrum plot frames light: white background and black traces, while the rest of the interface stays dark.

Center button text vertically and horizontally. FKT and REF use their labels and eye states without tooltips.

Order the reference controls as Load reference, an X icon to clear the sample, the headphone listen button, FKT, and REF.

Use the Material 3 dark theme with neutral monochrome tokens. Use Google Fonts Inter for interface text. Use the bundled TNR Bitmap font for the FreeKickTool header, card titles, tab labels, and button labels. All corners stay square. Use contextual help on labels and preset buttons. Range sliders use the Material 3 standard style: 4 px track, 20 px handle, and a state layer on hover, focus, and press.

Center the main column. Show a top header, then a waveform and spectrum preview card, a tabbed control card, and an Output card. The preview card has a maximum width of 668 px and stays centered. At 1136 px and wider, the control card and Output card stack in a narrower right column beside the preview card, with the Output card below the control card. Below 1136 px, all three cards stack and center at 668 px. Inside the preview card, show two framed plots, then the reference controls row, the transport row, and the preset bank. Inside the preview, the reference controls are Load reference, an X clear icon, a headphone play icon, FKT, and REF. The transport holds the Play button, BPM field, Loop icon button, and a Material reset icon button at one height.

The control card has four tabs: Sine pitch env., Sine amplitude env., Noise amplitude env., and Tone. Only the selected tab panel shows. The selected tab has a filled highlight in the primary-container color. The Output card holds Gain, Length, and Fade out in one row on wide screens, with the Bounce WAV button and a Material download icon in the card header. Shorten the click frequency label to Click freq. A red, underlined lowercase readme link at the bottom opens the browser-readable `readme.html` usage guide in a new tab. That guide contains only the README.md TLDR introduction and Using the instrument section, synchronized whenever README.md changes. The HTML guide uses a white background and black text, with underlined blue links.

## Scope boundaries

- The maintained interface is the main browser app at `index.html`; separate UI preview pages are outside the current scope.

- The browser app generates and previews one-shots. BPM looping is an audition tool. Step sequencing, Web MIDI input, MIDI velocity, DAW sync, and native plugin builds are outside the current browser scope.
- The reference layer is for listening and visual comparison. It neither estimates settings nor contributes audio to synth exports. Reference audio is session-only and is capped at two seconds after onset.
- Each Curve editor has one square handle with two shape axes. Multi-point envelopes are deferred. The [original plugin plan](DEVELOPMENT_PLAN.md) describes a separate macOS AU/VST3 project.
- The six-slot bank persists where browser storage is available. Exported JSON is the portable copy. Browser storage is scoped to the URL’s origin; moving to localhost or GitHub Pages requires exporting and importing the bank.
- Hosting is static and build-free, with no account, backend, or uploaded audio. The only third-party runtime request is the Inter stylesheet/font from Google Fonts; a sans-serif fallback preserves functionality when it is unavailable. Direct local-file opening is replaced by HTTP(S) serving so separate UI, audio-engine, and application modules can load.

## Acceptance criteria

- E1 displays 41.2 Hz. With Amount set to 0 st, the sine stays at the Key frequency. Each graph independently changes its envelope, and resetting it restores the default shape.
- Tone appears in the order Drive, Band EQ, Band Q, Band gain. At 0 dB, the EQ passes audio through directly. All Tone controls support direct entry, double-click reset, and preset save/recall. Older banks recall a flat EQ at its defaults.
- Changing a parameter or curve updates the synth waveform. Playback and bounce use the same synthesis and envelope rules. A 600 ms bounce contains 28,800 samples and downloads with the expected name.
- Loading, playing, hiding, and clearing a reference leave the current synth parameters and preset data unchanged. A reference is absent after reload.
- Detect the strongest spectral peak from the generated audio and reference audio. Show measured hertz beside each source label. REF also toggles its pitch readout, and Clear removes it. FKT independently toggles all generated visuals. Both visibility controls leave playback and sound settings intact.
- Saving and recalling a slot restores its sound, including curves. Export and import preserve all six slots and their empty positions. Older banks open with default shapes when the curve fields are absent.
- The page can render, audition, and bounce with no internet connection when served locally, using the sans-serif fallback if Google Fonts is unavailable. When reachable, the supplied Google Fonts stylesheet renders interface text in Inter while the FreeKickTool header remains TNR Bitmap. The app also loads at a GitHub Pages repository subpath using the lowercase `index.html` entry point.
- The UI layout, synthesis, reference workflows, preset format, and exports retain their behavior after the three-layer split.

See the [technical specification](TECHNICAL_SPEC.md) for implementation details and the [changelog](CHANGELOG.md) for iteration history and proposed changes.
