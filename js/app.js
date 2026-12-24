import { createUI } from './ui.js?v=11';
import { defaults, parameterDefinitions, presetStorageKey, normalizePresetBank } from './parameters.js?v=11';
import { AudioEngine, generateSamples, frequency, detectFundamentalFrequency, analyzeReferenceSpectrum, encodeWav24, noteLabel, normalizeReference } from './audio-engine.js?v=11';

// Coordinates state and workflows; the UI and audio engine communicate through this layer.
export function createApplication({
  createView = createUI,
  engine = new AudioEngine(),
  getStorage = () => localStorage,
  requestFrame = callback => requestAnimationFrame(callback)
} = {}) {
  let parameters = Object.fromEntries(Object.keys(parameterDefinitions).map(name => [name, defaults[name]]));
  let bpm = defaults.bpm;
  let loopEnabled = false;
  let loopTimer = null;
  let spectrumRunning = false;
  let reference = null;
  let referenceNormalized = false;
  let referenceVisible = true;
  let generatedVisible = true;
  let selectedSlot = 0;
  let bank = { version: 1, slots: Array(4).fill(null) };
  const ui = createView({
    change: next => { parameters = next; render(); },
    play: triggerPlay,
    toggleLoop: () => setLoopEnabled(!loopEnabled),
    bpmChanged,
    reset,
    bounce,
    selectPreset,
    loadPreset,
    savePreset,
    clearPreset,
    exportPresets: () => {
      ui.download(JSON.stringify(bank, null, 2), 'application/json', 'FreeKickTool_presets.json');
      ui.notify('Preset bank exported.');
    },
    importPresets,
    loadReference,
    toggleReferenceNormalize,
    playReference: () => engine.playReference(referenceDisplay()),
    clearReference,
    toggleReference: () => { referenceVisible = !referenceVisible; ui.setReferenceVisibility(referenceVisible); },
    toggleGenerated: () => { generatedVisible = !generatedVisible; ui.setGeneratedVisibility(generatedVisible); }
  });

  function render() {
    const preview = generateSamples(parameters, 24000);
    ui.render(parameters, preview, referenceDisplay(), frequency(parameters.end), bpm);
  }

  // 1/8 bar (half a beat) at a BPM, in whole milliseconds within the Length range.
  function beatLength(value) {
    return Math.min(1000, Math.max(100, Math.round(30000 / value)));
  }

  function bpmChanged(value) {
    const previousLength = beatLength(bpm);
    bpm = Math.max(30, Math.min(300, value || defaults.bpm));
    if (parameters.length === previousLength) parameters = { ...parameters, length: beatLength(bpm) };
    if (loopEnabled) scheduleLoop();
    render();
  }

  function persistBank() {
    try {
      getStorage().setItem(presetStorageKey, JSON.stringify(bank));
    } catch (_) {
      ui.notify('The preset bank could not be stored in this browser.');
    }
  }

  function refreshPresets() { ui.updatePresets(bank, selectedSlot); }

  function selectPreset(index) {
    selectedSlot = index;
    refreshPresets();
  }

  function loadPreset() {
    if (!bank.slots[selectedSlot]) return;
    parameters = { ...bank.slots[selectedSlot] };
    render();
    ui.notify(`Preset ${selectedSlot + 1} loaded.`);
  }

  function savePreset() {
    bank.slots[selectedSlot] = { ...parameters };
    persistBank();
    refreshPresets();
    ui.notify(`Preset saved to slot ${selectedSlot + 1}.`);
  }

  function clearPreset() {
    bank.slots[selectedSlot] = null;
    persistBank();
    refreshPresets();
    ui.notify(`Preset ${selectedSlot + 1} cleared.`);
  }

  async function importPresets(file) {
    try {
      const imported = normalizePresetBank(JSON.parse(await file.text()));
      bank = imported;
      selectedSlot = Math.max(0, bank.slots.findIndex(preset => preset !== null));
      persistBank();
      selectPreset(selectedSlot);
      ui.notify('Preset bank imported.');
    } catch (error) {
      ui.notify(error.message || 'The preset file could not be imported.');
    }
  }

  // The reference view shown and played: raw, or boosted so its peak is 0 dB.
  function referenceDisplay() {
    if (!reference) return null;
    return referenceNormalized ? normalizeReference(reference) : reference;
  }

  function toggleReferenceNormalize() {
    if (!reference) return;
    referenceNormalized = !referenceNormalized;
    ui.setReferenceNormalized(referenceNormalized);
    const shown = referenceDisplay();
    ui.setReference(shown, detectFundamentalFrequency(shown.samples, shown.sampleRate), analyzeReferenceSpectrum(shown));
    ui.setReferenceVisibility(referenceVisible);
    render();
  }

  async function loadReference(file) {
    ui.setReferenceLoading(true);
    try {
      const loaded = await engine.loadReference(file);
      const fundamental = detectFundamentalFrequency(loaded.samples, loaded.sampleRate);
      const spectrum = analyzeReferenceSpectrum(loaded);
      engine.stopReference();
      reference = loaded;
      referenceNormalized = false;
      referenceVisible = true;
      ui.setReferenceNormalized(false);
      ui.setReference(loaded, fundamental, spectrum);
      render();
    } catch (error) {
      ui.notify(error.message || 'The selected reference could not be loaded.');
    } finally {
      ui.setReferenceLoading(false);
    }
  }

  function clearReference() {
    engine.stopReference();
    reference = null;
    referenceNormalized = false;
    referenceVisible = true;
    ui.setReferenceNormalized(false);
    ui.setReference(null, null, null);
    render();
  }

  function drawSpectrum() {
    ui.drawSpectrum(engine.readSpectrum());
    requestFrame(drawSpectrum);
  }

  async function playKick() {
    await engine.playKick(parameters);
    ui.resetPeaks();
    if (!spectrumRunning) { spectrumRunning = true; drawSpectrum(); }
  }

  function clearLoopTimer() {
    if (loopTimer !== null) clearTimeout(loopTimer);
    loopTimer = null;
  }

  function scheduleLoop() {
    clearLoopTimer();
    if (!loopEnabled) return;
    loopTimer = setTimeout(async () => {
      await playKick();
      if (loopEnabled) scheduleLoop();
    }, 60000 / bpm);
  }

  // Play stops the loop first, then plays one kick.
  async function triggerPlay() {
    if (loopEnabled) {
      loopEnabled = false;
      ui.setLoop(false);
      clearLoopTimer();
    }
    await playKick();
  }

  async function setLoopEnabled(enabled) {
    loopEnabled = enabled;
    ui.setLoop(enabled);
    clearLoopTimer();
    if (enabled) {
      await playKick();
      if (loopEnabled) scheduleLoop();
    }
  }

  function reset() {
    setLoopEnabled(false);
    bpm = defaults.bpm;
    ui.setBpm(bpm);
    engine.stopKick();
    ui.resetPeaks();
    parameters = Object.fromEntries(Object.keys(parameterDefinitions).map(name => [name, defaults[name]]));
    render();
    ui.notify('All controls reset to default.');
  }

  function wavTimestamp(date) {
    const pad = (value) => String(value).padStart(2, '0');
    const day = `${String(date.getFullYear()).padStart(4, '0')}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
    const time = `${pad(date.getHours())}${pad(date.getMinutes())}`;
    return `${day}_${time}`;
  }

  function bounce() {
    const sampleRate = 48000;
    const wav = encodeWav24(generateSamples(parameters, sampleRate), sampleRate);
    const safeEnd = noteLabel(parameters.end).replace('♯', 'sharp');
    ui.download(wav, 'audio/wav', `FreeKickTool_${safeEnd}_${parameters.length}ms_${wavTimestamp(new Date())}.wav`);
  }

  try {
    const saved = getStorage().getItem(presetStorageKey);
    if (saved) bank = normalizePresetBank(JSON.parse(saved));
  } catch (_) {
    bank = { version: 1, slots: Array(4).fill(null) };
  }
  if (bank.slots[0]) parameters = { ...bank.slots[0] };
  refreshPresets();
  render();
}
