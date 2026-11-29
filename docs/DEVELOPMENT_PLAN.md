# FreeKickTool — Development Plan

## Goal

Build a small macOS MIDI instrument that makes a tunable electronic kick. It will build in AU and VST3 formats and be installed for personal use. MIDI note-ons trigger the kick, but their note numbers never change its pitch. A Key control sets the kick’s fixed body frequency; note-off does not cut the one-shot short. The interface can also export the current kick as a WAV file.

## Scope

### Version 1 includes

- Two sound sources: a sine oscillator for the kick body and a noise oscillator/generator for the click.
- An adjustable downward pitch envelope and adjustable amplitude envelope for the sine oscillator.
- A separate adjustable amplitude envelope and level for the noise source; no pitch envelope on noise.
- Soft saturation for added harmonics and weight.
- A Key control that sets the final/body frequency as a musical note and displays its frequency in Hz.
- A compact native JUCE interface and host-automatable controls.
- An Export button that renders one kick from the current settings to a WAV file.
- Saved parameter state so a DAW project reopens with the same sound.
- macOS AU and VST3 builds using the same DSP and interface.

### Explicitly out of scope

- Built-in sequencer, pattern editor, or transport sync.
- Drum kits, sample playback, multi-voice synthesis, or MIDI output.
- Public release, commercial installer, licensing/activation system, or public notarization workflow.
- Windows/Linux builds unless needed later.

## Proposed technical choices

| Area | Choice |
|---|---|
| Language and framework | C++ with JUCE; pin the JUCE version when the project is bootstrapped |
| Build | CMake and Xcode on macOS |
| Plugin type | MIDI instrument, no audio input, stereo output |
| Formats | AU and VST3; treat “VST” as VST3, not legacy VST2 |
| UI | Native JUCE controls; avoid a web UI for this small control surface |
| UI style and copy | Black background, white text, grayscale controls only; show functional labels, values, units, actions, and status messages only |
| Triggering | Any MIDI note-on starts the same kick; note number and velocity do not affect its sound, note-off is ignored, and Key sets pitch |
| Key mapping | Equal temperament with A4 = 440 Hz; use scientific pitch notation and display note plus computed Hz (E1 = 41.2 Hz) |
| WAV export | One fresh mono 24-bit PCM kick at 48 kHz by default, rendered from current control values |
| Installation | Per-user plug-in folders, no public installer |

Use one shared processor and DSP engine for both plugin formats. Keep a stable plugin identity and stable parameter IDs so saved DAW projects and automation continue to refer to the same controls. MIDI note number and velocity are only trigger data; neither transposes nor changes the level of the kick. The selected Key sets the sine oscillator’s final/body frequency. For example, E1 is approximately 41.2 Hz using A4 = 440 Hz. The sine pitch envelope starts above this frequency and falls to it.

## Sound engine

### Signal path

```text
Any MIDI note-on → reset both sources
  Key → sine oscillator → pitch envelope → body amplitude envelope ─┐
  noise generator → click amplitude envelope ──────────────────────┼→ mix → soft drive → output
                                                                   ┘
```

The MIDI note number does not transpose the sine oscillator. A selected Key (note name plus octave) defines its ending/body frequency; display the equivalent Hz value so the user can verify the tuning. The sine pitch envelope and sine amplitude envelope are independently adjustable. The noise source has its own amplitude envelope and level, with no pitch envelope.

Use two independent sources. The sine oscillator supplies the low body and receives both the downward pitch envelope and its own amplitude envelope. The noise oscillator/generator supplies the click and receives a separate amplitude envelope; it does not need a pitch envelope. Add the two enveloped sources, then apply drive and output level. Consider oversampling only if listening checks show audible aliasing at useful drive settings.

Keep the interface strictly monochromatic: black background with white text and grayscale-only controls, borders, and states. Use text only where it helps operate or understand the plugin: control names, note/frequency values, units, actions, and necessary status or error messages. The plugin name may identify the window; omit slogans, decorative descriptions, and nonfunctional copy. Group headings are allowed when they help locate controls.

### Initial control set

| Control | DSP role | Design note |
|---|---|---|
| Key | Fixed body frequency | Choose a note name and octave; show Hz (for example, E1 / 41.2 Hz) |
| Pitch Env Amount | Sine pitch-envelope depth | Sets how far above Key the sine oscillator starts |
| Pitch Env Time | Sine pitch-envelope duration | Sets how quickly the sine pitch falls to Key |
| Body Attack | Sine amplitude-envelope attack | Shapes how quickly the low body reaches full level |
| Body Decay | Sine amplitude-envelope decay | Sets a tight body through a longer, boomy tail |
| Click Level | Noise amplitude | Sets the noise source level relative to the sine body |
| Click Attack | Noise amplitude-envelope attack | Shapes the noise transient onset |
| Click Decay | Noise amplitude-envelope decay | Sets how quickly the noise transient fades |
| Drive | Soft saturation | Adds harmonics and density |
| Output | Final level | Provides level matching after drive |
| Export | File action | Renders the current sound once and opens a WAV save dialog; not an audio parameter |

Finalize units, ranges, taper, and defaults during design by ear. Expose each sound-shaping control as a host parameter and smooth changes where abrupt steps could create clicks. Export is a UI action, not a host-automatable sound parameter.

Use equal-tempered pitch conversion with A4 = 440 Hz. The export action should create a fresh one-shot using a snapshot of the current controls, without requiring MIDI input or recording the live output. For version 1, use mono 24-bit PCM WAV at 48 kHz; include the whole natural decay and end cleanly. Keep the save dialog, rendering, and file writing off the real-time audio callback. A sample-rate/bit-depth selector can be added later if personal use calls for it.

## Implementation phases

### 0. Project bootstrap

- Confirm the target DAW(s), macOS architecture, and installed Xcode/toolchain.
- Create a JUCE/CMake project with AU and VST3 targets and MIDI input enabled.
- Build and load the empty instrument in a plugin host before writing DSP.
- Pick a stable plugin name, manufacturer code, plugin IDs, and permanent parameter IDs.

**Done when:** both formats build and are visible to at least one host, and a MIDI track can route notes to the instrument.

### 1. Core kick DSP

- Implement the sine oscillator with adjustable pitch-envelope depth/time and its own adjustable attack/decay amplitude envelope.
- Implement a separate noise oscillator/generator for the click with its own adjustable level and attack/decay amplitude envelope; do not apply the pitch envelope to noise.
- Mix the two sources and add soft drive.
- Define retrigger behavior: a new note-on restarts both sources and their envelopes cleanly.
- Keep the audio callback real-time safe: no allocations, file I/O, logging, or blocking locks in the processing path.

**Done when:** the sine body and noise click can be shaped independently, the sine pitch sweep lands on Key, and rapid retriggers do not leave clicks or stuck tails.

### 2. MIDI, parameters, and project state

- Trigger at the MIDI event’s sample position inside the audio block.
- Treat every MIDI note number identically: it triggers but does not transpose the kick.
- Ignore note velocity for synthesis: different velocities produce the same output level and pitch. Preserve the MIDI convention that a note-on with zero velocity is a note-off.
- Ignore note-off so the one-shot rings out independently of MIDI note length.
- Map the Key control to the fixed ending/body frequency and display the resulting Hz value.
- Connect Key, pitch-envelope, body-envelope, noise-envelope, level, drive, and output controls to stable host parameters; save/restore all parameter values.
- Handle prepare/release, sample-rate changes, arbitrary block sizes, and silence when no note is active.

**Done when:** automation works, project save/reopen restores both sources and all envelope settings, all MIDI pitches trigger the same kick, and both wrappers trigger it at the same MIDI position.

### 3. Small interface

- Add clearly grouped controls: Key; sine Pitch Env Amount/Time and Body Attack/Decay; noise Click Level/Attack/Decay; Drive; Output.
- Use a black background, white text, and grayscale-only control and state colors.
- Limit visible text to functional control/group labels, values, units, the plugin identifier, Export, and necessary status/error feedback.
- Show parameter values and provide a reset/default sound.
- Add an Export WAV button and a save dialog. Render one fresh hit from the current settings, not the incoming MIDI note or live output stream.
- Keep the interface readable at a practical fixed size; skip visualizations unless they materially help sound design.

**Done when:** every exposed control is discoverable, reflects host automation, and edits the same parameter as the DAW; export produces a correctly named WAV with the selected Key, both sources, and full tail.

### 4. WAV export

- Render the kick offline through the same DSP implementation used by live playback, starting at phase zero with a fresh envelope.
- Snapshot the current parameter values when Export is pressed; MIDI note number does not affect the render.
- Write mono 24-bit PCM WAV at 48 kHz and include the full decay without an abrupt cut.
- Keep rendering and disk I/O off the audio callback; handle canceled saves and write errors cleanly.

**Done when:** a WAV exported from a given setting imports into a DAW, has the expected key/frequency and tail, and matches the plugin’s live sound at the same settings.

### 5. Host validation and sound tuning

- Validate AU and VST3 separately in the intended DAWs (for example, Logic Pro for AU and REAPER for VST3, if available).
- Check MIDI timing, host automation, saved project state, repeated notes, and plug-in rescans.
- Listen at common sample rates and across short/long decay and low/high drive settings.
- Export at different Keys and verify both the note label and measured pitch, including E1 at about 41.2 Hz.
- Import exported WAVs into a DAW and check format, duration, tail, and sound against the plugin.
- Check output for unexpected DC, NaN/Inf values, clipping surprises, and tail discontinuities.
- Compare the AU and VST3 outputs using the same controls and MIDI input.

**Done when:** both formats load reliably, restore state, respond to automation, and produce consistent sound without audible triggering artifacts.

### 6. Personal installation

- Make a repeatable local build/install command for the user plug-in folders.
- Install the AU and VST3 builds, rescan the host(s), and reopen a saved project using FreeKickTool.
- Keep the build configuration and a short recovery note in the project folder.

**Done when:** FreeKickTool is available in the user’s DAW without manually copying build products each time. Skip public distribution steps; use local signing only if macOS or the chosen host requires it.

## Validation checklist

- [ ] A MIDI note-on triggers one hit; note-off does not truncate it.
- [ ] MIDI velocity has no effect: identical settings produce the same output level and pitch at low and high velocities.
- [ ] A new note-on retriggers cleanly, including during an active tail.
- [ ] Changing Key changes the kick body frequency; changing the MIDI note number does not.
- [ ] Key labels and displayed Hz agree (E1 displays about 41.2 Hz).
- [ ] Sine pitch-envelope amount and time adjust the sweep, which ends at the selected Key.
- [ ] Sine body attack/decay shape the body independently of the click.
- [ ] Noise click level/attack/decay shape the click independently of the sine body; noise has no pitch envelope.
- [ ] Drive and Output each have an audible, predictable effect.
- [ ] Export creates a mono 24-bit, 48 kHz WAV from the current settings, without MIDI input.
- [ ] Exported WAV includes the full tail and sounds like the live kick at the same settings.
- [ ] The hit starts at the incoming MIDI event position, including events later in a processing block.
- [ ] DAW automation updates the sound without parameter zipper noise.
- [ ] Saving and reopening a project restores FreeKickTool’s parameter state.
- [ ] AU and VST3 load in the chosen hosts and sound consistent.
- [ ] The interface uses only black, white, and grayscale, and all visible text serves an operating or informational purpose.
- [ ] No-note playback is silent; tails end without clicks; extreme controls do not produce invalid output.

## Main risks and responses

- **Kick quality is subjective:** tune the sine and noise sources and their independent envelopes by ear before adding more controls or layers.
- **Drive can alias:** start with mild soft saturation; add oversampling only if it improves the sound enough to justify the cost.
- **Retriggers can click:** reset phase/envelopes deliberately and test note-ons during an existing tail.
- **Host behavior varies:** validate AU and VST3 in the DAWs actually used, rather than relying on a successful compile alone.
- **Identity changes can break sessions:** settle the plugin IDs and parameter IDs before saving real projects.
- **Export must not affect live playback:** render and write the WAV outside the audio callback using a snapshot of the current parameters.

## Effort estimate

This is a **moderate, roughly 3/5** plugin project: the synthesis is small, while MIDI timing, host state, format builds, WAV rendering, and host validation add integration work. A developer already comfortable with C++/JUCE could make a usable personal version in several focused days to a few weeks. Learning the toolchain and DSP at the same time can make it a multi-month project.

## References

- [JUCE: Create a basic Audio/MIDI plugin](https://juce.com/tutorials/tutorial_create_projucer_basic_plugin/) — JUCE’s AU and VST3 plugin workflow.
- [JUCE: Plugin examples](https://juce.com/tutorials/tutorial_plugin_examples/) — MIDI, parameters, and processor examples.
- [JUCE: Configuring plugin bus layouts](https://juce.com/tutorials/tutorial_audio_bus_layouts/) — bus configuration and AU validation.
- [Apple: Audio Unit v3 Plug-Ins](https://developer.apple.com/documentation/audiotoolbox/audio-unit-v3-plug-ins) — Apple’s current Audio Unit documentation.
- [Steinberg: VST 3 SDK overview](https://steinbergmedia.github.io/vst3_dev_portal/pages/What%2Bis%2Bthe%2BVST%2B3%2BSDK/Index.html) — VST3 SDK and host test tools.
