import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createApplication } from '../js/app.js';
import { bindPlaybackShortcuts } from '../js/ui.js';
import { defaults, parameterDefinitions, normalizePreset, normalizePresetBank, presetStorageKey } from '../js/parameters.js';
import { AudioEngine, generateSamples, detectPeakFrequency, analyzeReferenceSpectrum, encodeWav24, frequency } from '../js/audio-engine.js';

const soundDefaults = () => Object.fromEntries(Object.keys(parameterDefinitions).map(name => [name, defaults[name]]));

test('render lengths, deterministic noise, and sample bounds across supported parameters', () => {
  const settings = [
    soundDefaults(),
    ...['min', 'max'].map(bound => Object.fromEntries(Object.entries(parameterDefinitions).map(([name, rule]) => [name, rule[bound]])))
  ];
  for (const parameters of settings) {
    for (const rate of [24000, 44100, 48000, 96000]) {
      const samples = generateSamples(parameters, rate);
      assert.equal(samples.length, Math.ceil(rate * parameters.length / 1000));
      assert.ok(samples.every(sample => Number.isFinite(sample) && Math.abs(sample) <= 1));
      assert.deepEqual(samples, generateSamples(parameters, rate));
    }
  }
  assert.ok(Math.abs(frequency(28) - 41.2034446) < 0.000001);
});

test('WAV bounce is mono signed 24-bit PCM at 48 kHz for each supported length', () => {
  for (const length of [100, 600, 2000]) {
    const samples = generateSamples({ ...soundDefaults(), length }, 48000);
    const bytes = encodeWav24(samples, 48000);
    const view = new DataView(bytes);
    assert.equal(Buffer.from(bytes).toString('ascii', 0, 4), 'RIFF');
    assert.equal(Buffer.from(bytes).toString('ascii', 8, 12), 'WAVE');
    assert.equal(view.getUint16(20, true), 1);
    assert.equal(view.getUint16(22, true), 1);
    assert.equal(view.getUint32(24, true), 48000);
    assert.equal(view.getUint16(34, true), 24);
    assert.equal(view.getUint32(40, true), samples.length * 3);
    assert.equal(bytes.byteLength, 44 + samples.length * 3);
  }
  const encoded = new Uint8Array(encodeWav24(new Float32Array([-1, 0, 1]), 48000));
  assert.deepEqual([...encoded.slice(44)], [0, 0, 128, 0, 0, 0, 255, 255, 127]);
});

test('detector selects the louder spectral peak and handles silence', () => {
  const samples = Float32Array.from({ length: 48000 }, (_, i) =>
    0.1 * Math.sin(2 * Math.PI * 440 * i / 48000) + 0.8 * Math.sin(2 * Math.PI * 880 * i / 48000));
  assert.ok(Math.abs(detectPeakFrequency(samples, 48000) - 880) < 2);
  assert.equal(detectPeakFrequency(new Float32Array(4800), 48000), null);
  const levels = analyzeReferenceSpectrum({ samples, sampleRate: 48000 });
  assert.equal(levels.length, 320);
  assert.ok(levels.every(level => Number.isFinite(level) && level >= 0 && level <= 1));
});

test('preset compatibility, bounds, decimal steps, and six-slot bank validation', () => {
  const oldPreset = soundDefaults();
  for (const name of ['pitchCurve', 'bodyCurve', 'pitchCurveVertical', 'bodyCurveVertical', 'eqFrequency', 'eqQ', 'eqGain']) delete oldPreset[name];
  assert.deepEqual(normalizePreset(oldPreset), soundDefaults());
  const normalized = normalizePreset({ ...soundDefaults(), key: 100, length: 9999, output: -2.34, eqFrequency: 20000 });
  assert.equal(normalized.key, 35);
  assert.equal(normalized.length, 2000);
  assert.equal(normalized.eqFrequency, 1000);
  assert.equal(normalized.output, -2.3);
  const bank = { version: 1, slots: [null, soundDefaults(), null, normalized, null, null] };
  assert.deepEqual(normalizePresetBank(JSON.parse(JSON.stringify(bank))), bank);
  assert.throws(() => normalizePresetBank({ version: 1, slots: [] }));
  assert.throws(() => normalizePreset({ ...soundDefaults(), pitchCurve: 'invalid' }));
  assert.equal(presetStorageKey, 'kickbot-preset-bank-v1');
});

function fakeContext(channels = [new Float32Array(4800)]) {
  const context = {
    state: 'suspended', sampleRate: 48000, destination: {}, sources: [],
    async resume() { this.state = 'running'; },
    createBuffer(count, length, rate) {
      return { numberOfChannels: count, length, sampleRate: rate, copyToChannel(samples) { this.samples = samples; } };
    },
    createBufferSource() {
      const source = {
        connect(target) { this.target = target; },
        start() { this.started = true; },
        stop() { this.stopped = true; this.onended?.(); }
      };
      this.sources.push(source);
      return source;
    },
    createAnalyser() {
      return { frequencyBinCount: 2048, connect(target) { this.target = target; }, getFloatFrequencyData(data) { data.fill(-100); } };
    },
    async decodeAudioData() {
      return { length: channels[0].length, numberOfChannels: channels.length, sampleRate: 48000, getChannelData: index => channels[index] };
    }
  };
  return context;
}

test('audio playback is lazy, retriggers generated hits, and keeps reference routing independent', async () => {
  const context = fakeContext();
  let contexts = 0;
  const engine = new AudioEngine({ createContext: () => { contexts++; return context; } });
  assert.equal(contexts, 0);
  assert.equal(engine.readSpectrum(), null);
  await engine.playKick(soundDefaults());
  assert.equal(contexts, 1);
  const first = context.sources[0];
  assert.equal(first.target, engine.analyser);
  assert.equal(engine.analyser.target, context.destination);
  await engine.playReference({ samples: new Float32Array(4800), sampleRate: 48000 });
  assert.equal(context.sources[1].target, context.destination);
  assert.ok(!first.stopped);
  await engine.playKick(soundDefaults());
  assert.ok(first.stopped);
  assert.ok(!context.sources[1].stopped);
  assert.equal(engine.readSpectrum().data.length, 2048);
  engine.stopReference();
  engine.stopKick();
  assert.ok(context.sources.every(source => source.stopped));
});

test('reference loading averages channels, aligns onset, caps duration, and rejects silence', async () => {
  const left = new Float32Array(150000);
  const right = new Float32Array(150000);
  left.fill(0.8, 100);
  right.fill(0.4, 100);
  const engine = new AudioEngine({ createContext: () => fakeContext([left, right]) });
  const reference = await engine.loadReference({ arrayBuffer: async () => new ArrayBuffer(1) });
  assert.equal(reference.samples.length, 96000);
  assert.ok(Math.abs(reference.samples[0] - 0.6) < 0.000001);
  const silentEngine = new AudioEngine({ createContext: () => fakeContext() });
  await assert.rejects(silentEngine.loadReference({ arrayBuffer: async () => new ArrayBuffer(1) }), /silent/);
});

function appHarness({ saved = null, denied = false } = {}) {
  let actions;
  const state = { downloads: [], alerts: [], plays: 0, referencesPlayed: 0, frames: [] };
  const storage = {
    getItem: () => saved,
    setItem: (key, value) => { if (denied) throw new Error('denied'); state.saved = value; state.storageKey = key; }
  };
  const engine = {
    async playKick(parameters) { state.plays++; state.played = { ...parameters }; },
    stopKick() { state.stopped = true; },
    readSpectrum: () => null,
    async loadReference() { return { samples: generateSamples(soundDefaults(), 24000), sampleRate: 24000 }; },
    async playReference() { state.referencesPlayed++; },
    stopReference() {}
  };
  createApplication({
    engine, getStorage: () => storage, requestFrame: callback => state.frames.push(callback),
    createView(callbacks) {
      actions = callbacks;
      return {
        render(parameters, preview, reference) { state.parameters = { ...parameters }; state.reference = reference; },
        updatePresets(bank, selected) { state.bank = structuredClone(bank); state.selected = selected; },
        setReference(reference) { state.reference = reference; },
        setGeneratedVisibility(visible) { state.generatedVisible = visible; },
        setReferenceVisibility(visible) { state.referenceVisible = visible; },
        setReferenceLoading(loading) { state.loading = loading; },
        setLoop(enabled) { state.loop = enabled; },
        setBpm(bpm) { state.bpm = bpm; },
        resetPeaks() {}, drawSpectrum() {},
        notify: message => state.alerts.push(message),
        download: (contents, type, filename) => state.downloads.push({ contents, type, filename })
      };
    }
  });
  return { actions, state };
}

test('app coordinates presets, bounce, reference visibility, reset, playback, and loop', async () => {
  const { actions, state } = appHarness();
  const custom = { ...soundDefaults(), key: 35, output: -2.3, pitchCurveVertical: 42 };
  actions.change(custom);
  actions.savePreset();
  assert.equal(state.storageKey, presetStorageKey);
  actions.reset();
  assert.deepEqual(state.parameters, soundDefaults());
  actions.selectPreset(0);
  assert.deepEqual(state.parameters, custom);
  actions.exportPresets();
  const bank = state.downloads[0].contents;
  actions.clearPreset();
  assert.equal(state.bank.slots[0], null);
  assert.deepEqual(state.parameters, custom);
  await actions.importPresets({ text: async () => bank });
  assert.deepEqual(state.parameters, custom);
  actions.bounce();
  assert.match(state.downloads[1].filename, /^FreeKickTool_B1_600ms_\d{8}_\d{4}\.wav$/);
  assert.equal(new DataView(state.downloads[1].contents).getUint32(24, true), 48000);
  await actions.loadReference({});
  assert.ok(state.reference);
  assert.equal(state.loading, false);
  assert.deepEqual(state.parameters, custom);
  actions.toggleReference();
  actions.toggleGenerated();
  assert.equal(state.referenceVisible, false);
  assert.equal(state.generatedVisible, false);
  await actions.playReference();
  assert.equal(state.referencesPlayed, 1);
  await actions.play();
  assert.deepEqual(state.played, custom);
  assert.equal(state.frames.length, 1);
  await actions.toggleLoop();
  assert.equal(state.loop, true);
  await actions.toggleLoop();
  assert.equal(state.loop, false);
  actions.reset();
  assert.ok(state.reference);
  assert.equal(state.bpm, 120);
  actions.clearReference();
  assert.equal(state.reference, null);
  assert.equal(state.alerts.length, 0);
});

test('startup recalls slot one, and invalid imports or unavailable storage report safely', async () => {
  const preset = { ...soundDefaults(), length: 2000 };
  const saved = JSON.stringify({ version: 1, slots: [preset, null, null, null, null, null] });
  const { actions, state } = appHarness({ saved, denied: true });
  assert.equal(state.parameters.length, 2000);
  actions.savePreset();
  assert.equal(state.alerts.length, 1);
  const previous = structuredClone(state.bank);
  await actions.importPresets({ text: async () => '{"version":1,"slots":[]}' });
  assert.deepEqual(state.bank, previous);
  assert.equal(state.alerts.length, 2);
  const invalid = appHarness({ saved: 'bad json' });
  assert.deepEqual(invalid.state.parameters, soundDefaults());
});

test('HTML control ranges match the parameter contract and static assets support subpaths', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.ok(!html.includes('<style>'));
  assert.match(html, /<script type="module" src="\.\/js\/main.js"><\/script>/);
  assert.match(html, /fonts\.googleapis\.com\/css2\?family=Inter/);
  assert.match(css, /body\s*\{[^}]*font-family: "Inter", sans-serif/s);
  assert.match(css, /\.name\s*\{[^}]*font-family: "TNR Bitmap"/s);
  assert.match(css, /::-webkit-slider-thumb\s*\{[^}]*width: 20px;[^}]*height: 20px;/s);
  assert.match(css, /::-moz-range-thumb\s*\{[^}]*width: 20px;[^}]*height: 20px;/s);
  for (const [tag] of html.matchAll(/<input[^>]*type="range"[^>]*>/g)) {
    const attributes = Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(match => [match[1], match[2]]));
    const name = attributes.id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    const rule = parameterDefinitions[name];
    assert.equal(+attributes.min, rule.min, name);
    assert.equal(+attributes.max, rule.max, name);
    assert.equal(+(attributes.step || 1), rule.step, name);
    assert.equal(+attributes.value, rule.default, name);
  }
  for (const filename of ['index.html', 'readme.html']) {
    const page = readFileSync(new URL('../' + filename, import.meta.url), 'utf8');
    for (const [, path] of page.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const resolved = new URL(path, new URL('../' + filename, import.meta.url));
      if (resolved.protocol !== 'file:') continue;
      assert.ok(!path.startsWith('/'), filename + ': ' + path);
      assert.ok(existsSync(resolved), filename + ': ' + path);
    }
  }
  const guide = readFileSync(new URL('../readme.html', import.meta.url), 'utf8');
  assert.match(guide, /fonts\.googleapis\.com\/css2\?family=Inter/);
  assert.match(guide, /body\s*\{[^}]*font-family: "Inter", sans-serif/s);
  assert.match(guide, /h1\s*\{[^}]*font-family: "TNR Bitmap"/s);
  assert.ok(existsSync(new URL('../.nojekyll', import.meta.url)));
});

test('F/R shortcuts work on focused sliders while preserving text entry and browser shortcuts', () => {
  const target = new EventTarget();
  let generated = 0;
  let reference = 0;
  let loaded = false;
  const unbind = bindPlaybackShortcuts(target, {
    play: () => { generated++; },
    playReference: () => { reference++; },
    canPlayReference: () => loaded
  });
  function press(key, overrides = {}, focusedControl = null) {
    const event = new Event('keydown', { cancelable: true });
    Object.defineProperties(event, Object.fromEntries(Object.entries({
      key, repeat: false, isComposing: false, ctrlKey: false, metaKey: false, altKey: false,
      target: { closest: () => focusedControl }, ...overrides
    }).map(([name, value]) => [name, { value }])));
    target.dispatchEvent(event);
    return event;
  }
  assert.equal(press('f').defaultPrevented, true);
  assert.equal(press('F').defaultPrevented, true);
  assert.equal(generated, 2);
  assert.equal(press('r').defaultPrevented, false);
  assert.equal(reference, 0);
  loaded = true;
  assert.equal(press('r').defaultPrevented, true);
  assert.equal(press('R').defaultPrevented, true);
  assert.equal(reference, 2);
  const slider = { tagName: 'INPUT', type: 'range', isContentEditable: false };
  for (const key of ['f', 'F', 'r', 'R']) {
    assert.equal(press(key, {}, slider).defaultPrevented, true);
  }
  assert.equal(generated, 4);
  assert.equal(reference, 4);
  const editingControls = [
    { tagName: 'INPUT', type: 'number', className: 'value-editor' },
    { tagName: 'INPUT', type: 'number', id: 'bpm' },
    { tagName: 'INPUT', type: 'text' },
    { tagName: 'TEXTAREA' },
    { tagName: 'SELECT' },
    { tagName: 'DIV', isContentEditable: true },
    { tagName: 'INPUT', type: 'range', isContentEditable: true }
  ];
  for (const key of ['f', 'r']) {
    for (const flag of ['repeat', 'isComposing', 'ctrlKey', 'metaKey', 'altKey']) {
      assert.equal(press(key, { [flag]: true }, slider).defaultPrevented, false);
    }
    for (const control of editingControls) {
      assert.equal(press(key, {}, control).defaultPrevented, false);
    }
    press(key, { defaultPrevented: true }, slider);
  }
  assert.equal(press(' ', { code: 'Space' }, slider).defaultPrevented, false);
  assert.equal(press('x', {}, slider).defaultPrevented, false);
  assert.equal(generated, 4);
  assert.equal(reference, 4);
  loaded = false;
  assert.equal(press('R', {}, slider).defaultPrevented, false);
  assert.equal(reference, 4);
  unbind();
  press('f', {}, slider);
  assert.equal(generated, 4);
});
