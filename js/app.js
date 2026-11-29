import { createUI } from './ui.js';
import { defaults, parameterDefinitions, presetStorageKey, normalizePresetBank } from './parameters.js';
import { AudioEngine, generateSamples, detectPeakFrequency, analyzeReferenceSpectrum, encodeWav24, noteLabel } from './audio-engine.js';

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
  let referenceVisible = true;
  let generatedVisible = true;
  let selectedSlot = 0;
  let bank = { version: 1, slots: Array(6).fill(null) };
  const ui = createView({
    change: next => { parameters = next; render(); },
    play: triggerPlay,
    toggleLoop: () => setLoopEnabled(!loopEnabled),
    bpmChanged: value => { bpm = Math.max(30, Math.min(300, value || defaults.bpm)); if (loopEnabled) scheduleLoop(); },
    reset,
    bounce,
    selectPreset,
    savePreset,
    clearPreset,
    exportPresets: () => ui.download(JSON.stringify(bank, null, 2), 'application/json', 'FreeKickTool_presets.json'),
    importPresets,
    loadReference,
    playReference: () => engine.playReference(reference),
    clearReference,
    toggleReference: () => { referenceVisible = !referenceVisible; ui.setReferenceVisibility(referenceVisible); },
    toggleGenerated: () => { generatedVisible = !generatedVisible; ui.setGeneratedVisibility(generatedVisible); }
  });

  function render() {
    const preview = generateSamples(parameters, 24000);
    ui.render(parameters, preview, reference, detectPeakFrequency(preview, 24000));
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
    if (bank.slots[index]) { parameters = { ...bank.slots[index] }; render(); }
  }

  function savePreset() {
    bank.slots[selectedSlot] = { ...parameters };
    persistBank();
    refreshPresets();
  }

  function clearPreset() {
    bank.slots[selectedSlot] = null;
    persistBank();
    refreshPresets();
  }

  async function importPresets(file) {
    try {
      const imported = normalizePresetBank(JSON.parse(await file.text()));
      bank = imported;
      selectedSlot = Math.max(0, bank.slots.findIndex(preset => preset !== null));
      persistBank();
      selectPreset(selectedSlot);
    } catch (error) {
      ui.notify(error.message || 'The preset file could not be imported.');
    }
  }

  async function loadReference(file) {
    ui.setReferenceLoading(true);
    try {
      const loaded = await engine.loadReference(file);
      const peak = detectPeakFrequency(loaded.samples, loaded.sampleRate);
      const spectrum = analyzeReferenceSpectrum(loaded);
      engine.stopReference();
      reference = loaded;
      referenceVisible = true;
      ui.setReference(reference, peak, spectrum);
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
    referenceVisible = true;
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
      scheduleLoop();
    }, 60000 / bpm);
  }

  async function triggerPlay() {
    await playKick();
    if (loopEnabled) scheduleLoop();
  }

  async function setLoopEnabled(enabled) {
    loopEnabled = enabled;
    ui.setLoop(enabled);
    clearLoopTimer();
    if (enabled) await triggerPlay();
  }

  function reset() {
    setLoopEnabled(false);
    bpm = defaults.bpm;
    ui.setBpm(bpm);
    engine.stopKick();
    ui.resetPeaks();
    parameters = Object.fromEntries(Object.keys(parameterDefinitions).map(name => [name, defaults[name]]));
    render();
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
    const safeKey = noteLabel(parameters.key).replace('♯', 'sharp');
    ui.download(wav, 'audio/wav', `FreeKickTool_${safeKey}_${parameters.length}ms_${wavTimestamp(new Date())}.wav`);
  }

  try {
    const saved = getStorage().getItem(presetStorageKey);
    if (saved) bank = normalizePresetBank(JSON.parse(saved));
  } catch (_) {
    bank = { version: 1, slots: Array(6).fill(null) };
  }
  if (bank.slots[0]) parameters = { ...bank.slots[0] };
  refreshPresets();
  render();
}
