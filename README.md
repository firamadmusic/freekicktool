# FreeKickTool

A local browser tool for making electronic kick one-shots with a sine body and a filtered-noise click.

Serve this folder with a local HTTP server, or publish it to GitHub Pages. Everything runs in the browser; reference audio and presets are never uploaded.

The app’s lowercase readme link opens [readme.html](readme.html), a browser-readable copy of this guide, in a new tab. Keep both versions in sync when updating the guide.

## Run locally

From the project folder, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://localhost:8000/](http://localhost:8000/). Stop the server with Ctrl+C. The app uses native JavaScript modules, so opening `index.html` directly through `file://` is not supported. Localhost use needs no internet connection once the project files are on your computer.

## GitHub Pages

1. Put the contents of this folder at the root of your GitHub repository and push them to the branch you want to publish, for example `main`.
2. In the repository’s **Settings → Pages**, select **Deploy from a branch**, choose that branch and **/(root)**, then save.
3. Open the site URL shown by GitHub Pages after deployment completes.

The lowercase [index.html](index.html) is the entry point. All CSS, module, font, and document URLs are relative, so the app supports a repository site at `https://<owner>.github.io/<repository>/` as well as a root site. `.nojekyll` keeps this a plain static deployment. No dependencies, build command, backend, API keys, or server-side audio processing are required. GitHub serves the application files; selected reference samples remain on the device.

Browser storage belongs to an origin, not a downloaded folder. Before moving from the old local-file version or another host/port/browser, use **EXP** to export the six-slot preset bank, then **IMP** on the new URL. Keep that JSON as a backup. The existing storage key and bank format are unchanged. Projects on the same GitHub Pages origin share that storage key.

## Code organization

| Layer | Files | Responsibility |
| --- | --- | --- |
| UI | `index.html`, `styles.css`, `js/ui.js` | Layout, labels, tooltips, control interaction, SVG plots, file pickers, and downloads. |
| Audio engine | `js/audio-engine.js` | Synthesis, envelope math, FFT analysis, reference decoding, Web Audio playback, and WAV encoding. |
| Application logic | `js/main.js`, `js/app.js`, `js/parameters.js` | Startup, current settings, parameter contract, transport, reference state, six-slot presets, storage, and coordinating UI/audio. |

The audio engine accepts plain parameter objects and has no DOM or browser-storage dependencies. The application layer owns the current sound; UI edits report values back to it. Both envelope graphics and synthesis use the same curve math.

## Development checks

With Node.js 18 or later installed, run `npm test`. No `npm install` is needed. The suite covers synthesis duration and bounds, WAV encoding, spectral peak detection, preset compatibility, playback routing, reference preparation, application workflows, and static entry points. Browser checks are still needed for visual layout and audible output.

## Using the instrument

- Use the Key buttons to choose the body pitch from C1 to B1.
- Shape the sine pitch and amplitude with the sliders and square curve handles. Drag handles horizontally and vertically, and double-click to reset their shapes.
- Adjust the noise click and Tone controls. Drive at 0% bypasses saturation. Band EQ, Band Q, and Band gain shape a bell EQ after Drive.
- Audition with Play or Space when the page has focus. Use BPM and Repeat to loop hits.
- Load a local reference sample to hear it with the headphone button and compare its waveform, spectrum, and detected peak frequency. REF toggles its visuals and the X button unloads it. FKT independently toggles the generated kick’s visuals. Eye icons indicate visibility. Audio stays local.
- Select a preset slot and use SAV to save or DEL to empty it. EXP and IMP export and import the complete six-slot bank.
- Use Bounce .wav to download a mono 48 kHz, 24-bit WAV with the selected Length and a local timestamp in its name.

Double-click a slider to restore its default. Double-click a numeric slider readout to type an exact value, then press Enter to apply it or Escape to cancel.

## Complete audio signal path

### Generated kick

```text
Key + Pitch Amount + Pitch Time + Pitch Curve
                    |
                    v
              Sine oscillator
                    |
       Sine amplitude envelope
       Attack + Decay + Curve
                    |
                    +-----------------------+
                                            |
White noise                                 |
    |                                       |
High-pass filter                            |
    |                                       |
Low-pass filter                             |
Click freq. + Click width                    |
    |                                       |
Noise amplitude envelope                    |
Attack + Decay                              |
    |                                       |
Click level                                 |
    |                                       |
    +-------------------------------------> Sum
                                            |
                                          Drive
                                            |
                                         Bell EQ
                               Band EQ + Band Q + Band gain
                                            |
                                       Output gain
                                            |
                                         Fade out
                                            |
                                  Clamp to full scale
                                            |
                              Mono one-shot at selected Length
```

Key sets the sine’s destination frequency from C1 to B1. Amount determines how far above that frequency the oscillator starts, and Time and the two-axis pitch Curve shape its fall. Amount at 0 st holds the oscillator at the selected note. The sine amplitude envelope supplies a linear Attack followed by the shaped Decay. The body Curve changes the decay shape.

The click starts as repeatable white noise. Click freq. and Click width set the cutoffs of a high-pass followed by a low-pass filter, producing a broad band-pass response. Its own Attack, exponential Decay, and Click level scale the filtered noise before it joins the sine body.

Drive saturates the sum of both sources. At 0%, the saturation stage passes the signal through directly. Above 0%, it uses `tanh(signal × drive) / tanh(drive)`, where `drive = 1 + Drive / 25`.

The bell EQ follows Drive, so it can shape harmonics introduced by saturation. Band EQ chooses its center frequency, Band Q sets its width, and Band gain boosts or cuts the band. Band gain at 0 dB bypasses the EQ.

Output gain scales the complete sound in 0.1 dB steps. Fade out applies a linear fade at the end of Length, with its duration capped at Length. The final stage clamps samples to full scale, between −1 and +1. This clamp also applies when Drive is 0%, so gain or EQ boosts can still cause clipping. Length fixes the one-shot duration at 100–2,000 ms, including the fade.

### Audition, analysis, and WAV bounce

All generated audio routes use the signal path above with a fresh oscillator phase, noise seed, and EQ state for each hit.

| Route | Source and processing | Destination |
| --- | --- | --- |
| Play, Space, and Repeat | Render a fresh mono one-shot at the browser AudioContext sample rate. | Audio buffer source → live spectrum analyzer → browser audio output. |
| Waveform and detected peak frequency | Render the current settings at 24 kHz. | Waveform plot and FreeKickTool frequency readout. |
| Bounce .wav | Render the current settings at 48 kHz. | Mono 24-bit PCM WAV download. |

Repeat triggers one hit per beat at the selected BPM. Each new generated hit stops the preceding generated hit, so a long tail can end at the next beat. The live analyzer displays the post-output signal, with peak hold restarted on each hit. The frequency readout measures the strongest peak in the whole sample’s averaged power spectrum. A louder harmonic determines the displayed frequency even when the fundamental is lower. Silent input displays “No peak detected”.

WAV bounce generates the complete selected Length independently of audition playback. It encodes the final samples as signed 24-bit PCM and adds the browser’s local `_yyyymmdd_hhmm` timestamp to the filename.

### Reference sample

```text
Local audio file
    |
Browser audio decoder
    |
Average channels to mono
    |
Align onset at 1% of the sample peak
    |
Keep up to 2 seconds from the onset
    |
    +--> Headphone button --> Audio buffer source --> Browser audio output
    |
    +--> Reference waveform
    |
    +--> Averaged spectrum
    |
    +--> Strongest spectral peak --> Reference frequency
```

Reference playback uses the decoded sample rate and routes directly to browser output. Synth envelopes, Drive, bell EQ, Output gain, and Fade out apply to the generated kick. The headphone route plays the prepared reference at its retained sample level.

The reference spectrum averages power across Hann-windowed FFT frames. Its waveform shares a timeline with the generated waveform, using the longer duration of the two. Reference audio and overlays stay in browser memory for the session.

FKT and REF control visual visibility. They leave both audio routes active and independent. If both sources are played together, they mix at the browser audio destination. WAV bounce contains the generated kick.

## Project documents

Planning, requirements, technical details, change history, and maintenance instructions live in `docs/`. README.md and readme.html remain at the project root.

- [Product requirements](docs/PRD.md)
- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Chronological changelog](docs/CHANGELOG.md)
