# FreeKickTool Changelog

Entries run oldest to newest in 24-hour WIB (Asia/Jakarta). When an entry groups edits for the same change, the timestamp marks the final edit in that group. Version 1 and Version 2 are UI layouts that share the browser app and synthesis engine.

## 2026-11-27 20:29 WIB — Initial Kickbot development plan

Wrote the [development plan](DEVELOPMENT_PLAN.md) for a personal macOS AU and VST3 kick instrument with MIDI-triggered one-shots. Built-in sequencing was outside the plan.

## 2026-11-27 20:36 WIB — Fixed Key and WAV export requirements

Specified a fixed note independent of the triggering MIDI note, using E1 at 41.2 Hz as the example. Added a WAV export action to the plan.

## 2026-11-27 20:40 WIB — Sine and noise sound sources

Defined a sine body with adjustable pitch and amplitude envelopes and a separate noise click with an adjustable amplitude envelope.

## 2026-11-27 20:47 WIB — Velocity and interface requirements

Specified constant trigger loudness regardless of MIDI velocity, plus a black interface with white text, grayscale controls, and functional copy.

## 2026-11-27 20:50 WIB — First visual mockup

Created `ui-mockup.html` with the two sound sources, envelope controls, Key, Drive, Output, Reset, and a WAV export button.

## 2026-11-27 20:58 WIB — One-column layout and waveform

Removed cards and title dividers, switched to sentence-case headings and a single column, set B1 as the upper Key limit, and added the waveform visualization.

## 2026-11-27 21:05 WIB — Compact layout and C1–B1 range

Capped the Key range at C1–B1, reduced the panel to 500 px, and introduced Times New Roman typography and square slider handles.

## 2026-11-27 21:08 WIB — Length and Fade out

Added explicit Length and Fade out controls with defaults of 600 ms and 10 ms.

## 2026-11-27 21:12 WIB — Standalone browser synthesis

Turned the visual mockup into a local browser instrument with working synthesis, WAV export, a Play button, and Space-key audition.

## 2026-11-27 21:22 WIB — Parameter tooltips

Added help on hover and keyboard focus to explain each control and what increasing or decreasing it does.

## 2026-11-27 21:35 WIB — Output gain, reset, and bundled font

Renamed Output to Output gain, set its default to 0 dB, and added double-click slider reset. Added the saturation formula to Drive help, removed the waveform heading, aligned the interface top-left, and loaded the bundled TNR Bitmap font.

## 2026-11-27 21:47 WIB — BPM audition loop

Placed Play, BPM, Loop, and Reset below the waveform. The loop triggers a kick once per beat.

## 2026-11-27 21:55 WIB — Noise click filter controls

Added Click frequency and Click width to shape the noise transient.

## 2026-11-27 22:00 WIB — Live spectrum analyzer

Added a logarithmic 20 Hz–20 kHz spectrum below the waveform with separate live and peak-hold traces.

## 2026-11-27 22:17 WIB — Version 2 two-column layout

Kept a Version 1 entry for the one-column layout. Made Version 2 the default, with two columns from Sine pitch envelope onward and a single-column layout on narrow screens.

## 2026-11-27 22:21 WIB — Preview and export alignment

Left-aligned the waveform and spectrum, matched Key to the other slider widths, and placed the Export group below Output with a text-width button.

## 2026-11-27 22:23 WIB — Export beside Key

Moved the Export group to the right of Key in the wide Version 2 layout.

## 2026-11-27 22:24 WIB — Single-row export controls

Put Length, Fade out, and the WAV export button on one row.

## 2026-11-27 22:27 WIB — Key slider width experiment

Adjusted the Key slider to match the combined Length and Fade out widths in Version 2.

## 2026-11-27 22:28 WIB — Key slider width rollback

Reverted the combined-width Key slider adjustment.

## 2026-11-27 22:34 WIB — Export controls moved into Output

Moved Click level above Click frequency. In Version 2, moved Length, Fade out, and WAV export into Output and removed the separate Export group.

## 2026-11-27 22:36 WIB — Bounce button label and alignment

Renamed the Version 2 export button to **Bounce .wav** and aligned it to the right.

## 2026-11-27 22:38 WIB — Output control spacing

Matched the spacing between Output controls to the other sections at 15 px.

## 2026-11-27 22:39 WIB — Top-aligned controls

Aligned the contents of the Version 2 control groups to the top.

## 2026-11-27 22:44 WIB — 250 px columns

Set each wide-layout column to 250 px and reduced the overall panel width to 566 px.

## 2026-11-27 22:47 WIB — 200 px columns

Reduced each wide-layout column to 200 px and the overall panel width to 466 px.

## 2026-11-28 07:34 WIB — Slider hover and focus

Gave the square sliders consistent custom styling and an opacity transition on hover or keyboard focus.

## 2026-11-28 07:45 WIB — White slider progress

Filled the part of each track left of the handle in white and kept the remaining track gray.

## 2026-11-28 07:49 WIB — Direct slider value entry

Made slider readouts editable on double-click. Values observe each control’s minimum, maximum, and step.

## 2026-11-28 07:51 WIB — Inline editor border

Removed the outer focus outline from the numeric editor and kept its thin border.

## 2026-11-28 08:13 WIB — Reference matching experiment

Added Load kick and Regenerate. The browser analyzed a local sample and applied estimated synth settings directly.

## 2026-11-28 08:30 WIB — Reference matching rollback

Removed the matching workflow, including its loader, estimator, and Regenerate button.

## 2026-11-28 08:37 WIB — Two-second Length limit

Reduced maximum Length from 4,000 ms to 2,000 ms and retained the 600 ms default.

## 2026-11-28 08:52 WIB — Six preset slots

Added six browser-local slots for saving and recalling sound settings, with whole-bank JSON import and export.

## 2026-11-28 09:12 WIB — Preset row and Clear

Moved the slots and actions into one row at the bottom, added Clear for the selected slot, and added button help.

## 2026-11-28 09:19 WIB — Presets below the spectrum

Moved the preset row below the spectrum. Removed the slot-number tooltips, kept help on the preset actions, and moved the Space hint from the Play label to its tooltip.

## 2026-11-28 09:40 WIB — Play icon and tooltip positioning

Replaced the Play text with a triangle icon and anchored the preset action tooltips to the left edge of the row.

## 2026-11-28 09:43 WIB — Matching transport heights

Set Play, BPM, Loop, and Reset to 30 px to match the preset actions. Removed the Play tooltip.

## 2026-11-28 09:45 WIB — Centered Play icon

Replaced the font glyph with a centered SVG play icon.

## 2026-11-28 10:05 WIB — Spectrum frequency grid

Added logarithmic grid lines and labels at 100 Hz, 1 kHz, and 10 kHz.

## 2026-11-28 10:20 WIB — Independent audio reference

Added session-only local sample loading, separate playback and Clear, and light-gray waveform and averaged spectrum overlays. Loading a sample leaves synth settings intact.

## 2026-11-28 10:35 WIB — Reference overlay visibility

Added Hide and Show to toggle both overlays while keeping the sample loaded and playable.

## 2026-11-28 10:57 WIB — Reference controls and headphone icon

Ordered the preview as waveform, spectrum, reference controls, synth transport, and presets. Changed the reference playback icon to headphones.

## 2026-11-28 11:00 WIB — Reference privacy tooltip

Added a tooltip to Load reference explaining that the audio stays local.

## 2026-11-28 11:09 WIB — Key in Sine pitch envelope

Moved Key into Sine pitch envelope, before Amount and Time.

## 2026-11-28 20:24 WIB — Sine curve editors

Added two 96 × 96 px graphs. Horizontal dragging shapes the pitch drop or body decay, and double-click resets the graph. The shapes apply to waveform preview, playback, WAV bounce, and presets.

## 2026-11-28 20:33 WIB — FreeKickTool rename and timestamped WAVs

Renamed Kickbot to **FreeKickTool** and `ui-mockup.html` to [Index.html](../Index.html). Updated the Version 1 shortcut and download branding. Shrunk both curve graphs to 32 × 32 px and added Curve labels and tooltips. WAV filenames now append the local 24-hour timestamp `_yyyymmdd_hhmm`.

## 2026-11-28 20:41 WIB — Core project documentation

Added the [PRD](PRD.md), [technical specification](TECHNICAL_SPEC.md), and changelog.

## 2026-11-28 20:47 WIB — Key selection buttons

Removed the Key slider. The − and + buttons select the note within C1–B1, with note and frequency readouts. Updated the product requirements and technical specification.

## 2026-11-28 20:52 WIB — Two-axis sine curve handles

Enabled horizontal and vertical dragging on both sine curve graphs. Each square stays on its edited curve, and double-click resets both shape axes. Playback, waveform, and WAV bounce use the two-axis shape. Presets store the new vertical values, with zero used for older banks. Updated the curve tooltips, keyboard controls, product requirements, and technical specification.

## 2026-11-28 21:07 WIB — Detected body pitch overlays

Added Generated and Reference note and frequency readouts over the spectrum, in white and light gray. The detector measures stable body periodicity from audio and reports “Pitch unclear” for insufficient or unstable material. The reference readout follows Hide/Show and Clear. Updated the product requirements and technical specification.

## 2026-11-28 21:10 WIB — Compact pitch readouts on the right

Moved the spectrum pitch readouts to the right side and shortened their labels to Gen. and Ref. Updated the product requirements and technical specification.

## 2026-11-28 21:10 WIB — Short preset action labels

Shortened Save, Clear, Export, and Import to SAV, DEL, EXP, and IMP in the preset row. Updated the product requirements.

## 2026-11-28 21:16 WIB — Disable interface text selection

Disabled selection of interface labels and readouts while allowing selection inside editable input fields. Updated the product requirements and technical specification.

## 2026-11-28 21:33 WIB — Clean saturation bypass at zero Drive

Made Drive at 0% pass the mixed sine and noise through the saturation stage directly. Updated the Drive tooltip, product requirements, and output-stage specification.

## 2026-11-28 21:41 WIB — Tone section with post-Drive bell EQ

Moved Drive into a new Tone section, followed by EQ Frequency, Q, and Gain. The bell EQ processes audio after Drive and before Output gain. Frequency defaults to 120 Hz over 20 Hz–20 kHz, Q defaults to 1 over 0.1–10, and Gain defaults to 0 dB over −6–+6 dB. A 0 dB EQ bypass preserves the original sound. Added the controls to presets, numeric entry, and reset, with default EQ values for older banks. Updated the product requirements and technical specification.

## 2026-11-28 21:42 WIB — Default EQ Q of 2

Changed Q’s initial value, reset value, and fallback for presets without EQ settings to 2. Updated the product requirements and technical specification.

## 2026-11-28 22:00 WIB — Band EQ labels and frequency range

Set the EQ frequency range to 20–1,000 Hz and renamed the controls to Band EQ, Band Q, and Band gain. Updated the tooltip, product requirements, and technical specification. Preset import clamps frequency values to the revised range.

## 2026-11-28 22:03 WIB — Revised noise envelope defaults

Set Click level to −32 dB, Click frequency to 3,500 Hz, Click width to 1 oct, Attack to 1 ms, and Decay to 25 ms. Applied these values to initial controls and reset defaults. Updated the product requirements and technical specification.

## 2026-11-28 22:18 WIB — Static UI testing mockup

Added ui_dummy.html as a separate static copy of the default interface, with populated sample graphs and control values for visual refinement. Documented the mockup in the technical specification.

## 2026-11-28 22:20 WIB — Five-column mockup layout

Arranged the static UI mockup’s five control sections in one row with 200 px columns. Kept the waveform and spectrum at their existing 434 px desktop width. Updated the technical specification.

## 2026-11-28 22:22 WIB — Narrower mockup columns

Reduced the static mockup’s five columns to 100 px each and its panel to 668 px. Adjusted label wrapping, Key layout, and bounce button padding to fit the narrow columns. Waveform and spectrum retain their 434 px width. Updated the technical specification.

## 2026-11-28 22:25 WIB — Mockup title underlines and bounce alignment

Underlined the static mockup’s five section titles and aligned Bounce .wav to the left within Output. Updated the technical specification.

## 2026-11-28 22:29 WIB — Mockup header and italic titles

Increased the static mockup header to 36 px and replaced the five section-title underlines with italics. Updated the technical specification.

## 2026-11-28 22:33 WIB — Highlighted mockup section titles

Changed the static mockup’s five section titles to non-italic black text on white highlights. Updated the technical specification.

## 2026-11-28 22:34 WIB — Inline title highlights

Refined the mockup section highlights to follow the text on each wrapped line, like text selection, and removed the padded heading background. Updated the technical specification.

## 2026-11-28 22:38 WIB — Light-gray mockup highlights and subheader

Changed section title highlights to light gray and added a light-gray placeholder subheader below FreeKickTool in the static mockup. Updated the technical specification.

## 2026-11-28 22:47 WIB — Mockup subheader copy and click label

Replaced the mockup’s placeholder subheader with the supplied app description and shortened Click frequency to Click freq. Updated the technical specification.

## 2026-11-28 22:54 WIB — Mockup repeat icon

Replaced the mockup’s circular Loop glyph with a centered, two-arrow music-player repeat icon. Updated the technical specification.

## 2026-11-28 23:00 WIB — Mockup Key help and Readme link

Removed the MIDI sentence from the mockup’s Key tooltip. Added a blue, underlined Readme link at the bottom and a README with usage instructions. Updated the technical specification.

## 2026-11-28 23:01 WIB — Lowercase readme link in new tab

Changed the mockup link text to readme and set it to open the README in a new tab. Updated the technical specification.

## 2026-11-28 23:09 WIB — Refined mockup UI applied to the working app

Applied the mockup’s five 100 px columns, compact control layout, 36 px header, descriptive subheader, inline gray title highlights, Repeat icon, Click freq. label, left-aligned bounce action, and lowercase readme link to Index.html. Kept the live waveform and spectrum in a 434 px preview region. Preserved the application script and all input parameter contracts. Updated the product requirements and technical specification.

## 2026-11-28 23:19 WIB — Full-width waveform and spectrum

Expanded the main app’s preview region to 636 px, matching the full five-column control row including gaps. Made both SVG plots fill that width while retaining their height. Updated the product requirements and technical specification.

## 2026-11-28 23:29 WIB — Spectrum analyzer outline

Added a 1 px outline around the main spectrum analyzer in the same gray as its minor grid lines. Updated the product requirements and technical specification.

## 2026-11-28 23:34 WIB — Source visibility controls and full pitch labels

Renamed the spectrum pitch labels to FreeKickTool and Reference. Replaced the reference Hide/Show button with independent FKT and REF visual toggles, each with eye and crossed-out-eye states. Each toggle covers its source’s waveform, spectrum, and pitch readout. Updated the product requirements, technical specification, and readme.

## 2026-11-28 23:38 WIB — Reference clear icon and listen order

Replaced reference Clear text with an X icon and moved headphone playback immediately to its right. Preserved the accessible Clear reference label and existing controls’ behavior. Updated the product requirements, technical specification, and readme.

## 2026-11-28 23:42 WIB — Decimal Output gain

Changed Output gain to 0.1 dB increments with a one-decimal readout. Direct numeric entry and preset normalization use the revised step. Updated the tooltip, product requirements, and technical specification.

## 2026-11-28 23:45 WIB — Complete audio signal path in readme

Documented the sine and noise branches, Drive, post-Drive bell EQ, Output gain, fade, clipping, and one-shot duration. Added the audition, analysis, WAV bounce, and independent reference routes with signal-flow diagrams.

## 2026-11-28 23:51 WIB — Strongest spectral peak note detection

Changed both generated and reference note readouts to use the strongest peak in the whole one-shot’s averaged power spectrum, including louder harmonics. Added interpolated peak frequency measurement and a No peak detected state for silent input. Updated the product requirements, technical specification, and readme.

## 2026-11-29 00:00 WIB — Project folder rename

Renamed the project folder from kickbot to freekicktool.

## 2026-11-29 00:03 WIB — Frequency-only spectrum readouts

Removed nearest-note text from both spectrum readouts. FreeKickTool and Reference now show their measured peak frequency in hertz. Updated the product requirements, technical specification, and readme.

## 2026-11-29 00:05 WIB — Source visibility tooltips

Added tooltips to FKT and REF explaining that each shows or hides its source’s waveform, spectrum, and frequency readout. Updated the product requirements and technical specification.

## 2026-11-29 00:07 WIB — Visibility tooltip rollback and button text alignment

Removed the FKT and REF tooltips. Centered button and Key-stepper contents vertically and horizontally, with a compact line height for text buttons. Updated the product requirements and technical specification.

## 2026-11-29 08:50 WIB — Three-layer app and GitHub Pages preparation

Split the instrument into UI (`index.html`, `styles.css`, `js/ui.js`), audio engine (`js/audio-engine.js`), and application logic (`js/app.js`, `js/parameters.js`). The audio engine now receives plain parameter objects, with synthesis, analysis, playback, and WAV encoding separated from DOM and preset workflows. Preserved the controls, envelope interactions, reference tools, six-slot preset format/storage key, transport, layouts, and bounce behavior.

Renamed the entry point from `Index.html` to lowercase `index.html`, updated the version-1 redirect, and added `.nojekyll` for build-free GitHub Pages hosting. All assets and imports use relative paths. Local use now requires an HTTP server for native modules. Documented local startup, branch/root Pages deployment, architecture contracts, and preset migration between origins in README, PRD, and TECHNICAL_SPEC. Repository creation and publication remain manual.

Added a small startup module and a dependency-free Node test command (`npm test`) with nine regression tests covering audio, presets, reference processing, application workflows, and static hosting contracts. Verified 20 bit-identical sample, detected-frequency, and WAV comparisons against the original engine, preserved HTML/CSS, and checked the main and legacy layouts, local reference workflow, and Repeat/Reset in the browser from a repository-style URL. Added a Git ignore rule for macOS metadata.

## 2026-11-29 09:14 WIB — Browser-readable readme

Added `readme.html` as a standalone HTML copy of the complete usage guide, including local startup, GitHub Pages setup, and audio signal paths. Updated the main app and static mockup’s lowercase readme link to open this page in a new tab, retaining the existing link style and safe new-tab attributes. Kept README.md as the Markdown source and documented the HTML guide in README, PRD, and TECHNICAL_SPEC.

## 2026-11-29 10:16 WIB — Project documents moved into docs

Moved AGENTS.md, CHANGELOG.md, DEVELOPMENT_PLAN.md, PRD.md, and TECHNICAL_SPEC.md into `docs/`, preserving their filenames. Updated project-document links in both readmes and relative links from the moved documents to app assets. Updated the maintenance instructions to use project-root-relative documentation paths and documented the new layout in the technical specification. README.md, readme.html, and the app entry point remain at the project root.

## 2026-11-29 10:18 WIB — Removed UI variant references

Recorded the intentional removal of `ui-v1.html` and `ui_dummy.html`. Removed their links and descriptions from both readmes and the current technical specification, and clarified that the main browser app is the maintained interface. Updated the static-hosting regression check to validate the main app and HTML readme instead of requiring the deleted redirect. Preserved earlier changelog entries as chronological history.

## Unreleased proposals

| Priority | Proposed change | Acceptance target |
| --- | --- | --- |
| 1 | Validate localhost and GitHub Pages operation in the target browsers. Make storage status clear where persistence is unavailable. | Saving, refreshing, importing, and restoring a bank have predictable outcomes and understandable feedback. |
| 2 | Harden the single-row preset controls for narrow windows while preserving their order. | All six slots and four actions remain reachable by keyboard and pointer on a narrow viewport. |
| 3 | Share one frequency mapping between the spectrum grid, live trace, and reference trace at every supported sample rate. | A reference and synth test tone at the same frequency appear at the same horizontal position. |

Multi-point envelope editing is deferred. The native AU/VST3 build remains a separate option under the [original development plan](DEVELOPMENT_PLAN.md). The removed estimation feature has no scheduled return.
