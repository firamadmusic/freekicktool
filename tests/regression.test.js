import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createApplication } from '../js/app.js';
import { bindPlaybackShortcuts } from '../js/ui.js';
import { defaults, parameterDefinitions, normalizePreset, normalizePresetBank, presetStorageKey } from '../js/parameters.js';
import { AudioEngine, generateSamples, detectPeakFrequency, detectFundamentalFrequency, frequency, normalizeReference } from '../js/audio-engine.js';

const soundDefaults = () => Object.fromEntries(Object.keys(parameterDefinitions).map(name => [name, defaults[name]]));

function rms(samples, sampleRate, fromMs, toMs) {
  const from = Math.floor(sampleRate * fromMs / 1000);
  const to = Math.min(samples.length, Math.floor(sampleRate * toMs / 1000));
  let sum = 0;
  for (let i = from; i < to; i += 1) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.max(1, to - from));
}

function maxAbs(samples, sampleRate, fromMs, toMs) {
  const from = Math.floor(sampleRate * fromMs / 1000);
  const to = Math.min(samples.length, Math.floor(sampleRate * toMs / 1000));
  let peak = 0;
  for (let i = from; i < to; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
  return peak;
}

function risingZeroCrossings(samples, sampleRate, fromMs, toMs) {
  const from = Math.floor(sampleRate * fromMs / 1000);
  const to = Math.min(samples.length, Math.floor(sampleRate * toMs / 1000));
  let count = 0;
  for (let i = Math.max(1, from); i < to; i += 1) {
    if (samples[i - 1] < 0 && samples[i] >= 0) count += 1;
  }
  return count / ((to - from) / sampleRate);
}

test('v3 sine amplitude Attack is 0 to 50 ms in 0.1 ms steps with a 1.5 ms default', () => {
  const rule = parameterDefinitions.bodyAttack;
  assert.equal(rule.min, 0);
  assert.equal(rule.max, 50);
  assert.equal(rule.step, 0.1);
  assert.equal(rule.default, 1.5);
  assert.equal(normalizePreset(soundDefaults()).bodyAttack, 1.5);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<input id="body-attack" type="range" min="0" max="50" step="0\.1" value="1\.5">/);
});

test('v3 mockup waveform includes the Fade out triangle shape', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<polygon class="waveform-fade" id="waveform-fade" points=""><\/polygon>/);
});

test('v3 sine pitch Time, Hold, Decay, and Click gain, Attack, Decay use 0.1 steps', () => {
  for (const name of ['pitchTime', 'bodyHold', 'bodyDecay', 'clickLevel', 'clickAttack', 'clickDecay']) {
    assert.equal(parameterDefinitions[name].step, 0.1, name);
    const value = normalizePreset({ ...soundDefaults(), [name]: parameters_defaults_min(name) })[name];
    assert.equal(Number(value.toFixed(1)), value, name);
  }
});

function parameters_defaults_min(name) {
  const rule = parameterDefinitions[name];
  return rule.min + 0.1;
}

test('v3 Length defaults to 1/8 bar at the set BPM', () => {
  assert.equal(defaults.bpm, 135);
  assert.equal(defaults.length, 222);
  assert.equal(parameterDefinitions.length.max, 1000);
  const { actions, state } = appHarness();
  assert.equal(state.parameters.length, 222);
  actions.bpmChanged(100);
  assert.equal(state.parameters.length, 300);
  actions.change({ ...state.parameters, length: 750 });
  actions.bpmChanged(120);
  assert.equal(state.parameters.length, 750, 'manual Length stays put');
});

test('v3 mockup sound defaults match the requested values', () => {
  const expected = {
    start: 175.4, pitchTime: 45, bodyAttack: 1.5, bodyHold: 59.9, bodyDecay: 115,
    clickWidth: 0.5, clickLevel: -48, clickAttack: 1.5, clickDecay: 28, midFrequency: 250, midGain: -2, drive: 1
  };
  for (const [name, value] of Object.entries(expected)) assert.equal(defaults[name], value, name);
  assert.equal(defaults.end, 28, 'E1');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<g id="waveform-markers" aria-hidden="true"><\/g>/);
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.waveform-marker \{[^}]*dasharray: 2 3;/);
  assert.match(css, /\.waveform-marker-beat \{[^}]*dasharray: 6 4;/);
});

test('v3 Start max is 500 Hz and Drive defaults to 1%', () => {
  assert.equal(parameterDefinitions.start.max, 500);
  assert.equal(parameterDefinitions.drive.default, 1);
  const normalized = normalizePreset({ ...soundDefaults(), start: 2000, drive: 250 });
  assert.equal(normalized.start, 500);
  assert.equal(normalized.drive, 100);
});

test('v3 render lengths, deterministic noise, and sample bounds across supported parameters', () => {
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
});

test('Hold keeps the body at full level between Attack and Decay', () => {
  const rate = 48000;
  const base = { ...soundDefaults(), clickLevel: -60, bodyAttack: 0, bodyDecay: 500, drive: 0, output: 0, fadeOut: 0 };
  const withoutHold = generateSamples({ ...base, bodyHold: 0 }, rate);
  const withHold = generateSamples({ ...base, bodyHold: 100 }, rate);
  assert.ok(maxAbs(withHold, rate, 60, 99) > 0.95, 'body stays at full level during hold');
  assert.ok(maxAbs(withoutHold, rate, 60, 99) < 0.6, 'body decays without hold');
  assert.ok(rms(withHold, rate, 20, 95) > rms(withoutHold, rate, 20, 95) * 1.3);
  assert.ok(maxAbs(withHold, rate, 450, 590) < 0.05, 'decay starts after hold');
});

test('Start equals End, or Start below End, holds one steady pitch; a higher Start sweeps down to End', () => {
  const rate = 48000;
  const base = { ...soundDefaults(), length: 600, clickLevel: -60, bodyAttack: 0, bodyHold: 400, bodyDecay: 2000, pitchTime: 1, drive: 0, output: 0, midGain: 0, fadeOut: 0 };
  const flat = generateSamples({ ...base, end: 35, start: 61.7 }, rate);
  const clamped = generateSamples({ ...base, end: 35, start: 10 }, rate);
  assert.deepEqual(flat, clamped);
  assert.ok(Math.abs(detectPeakFrequency(flat, rate) - frequency(35)) < 1);
  const swept = generateSamples({ ...base, end: 28, start: 800, bodyHold: 300, pitchTime: 20 }, rate);
  assert.ok(risingZeroCrossings(swept, rate, 0, 25) > 200, 'starts high');
  assert.ok(Math.abs(risingZeroCrossings(swept, rate, 250, 400) - frequency(28)) < 3, 'settles on End');
});

test('Phase moves the sine start point without changing the click', () => {
  const rate = 48000;
  const base = { ...soundDefaults(), clickLevel: -60, bodyAttack: 0, bodyHold: 0, drive: 0, output: 0, midGain: 0, fadeOut: 0, pitchTime: 1, start: 164.8, end: 28 };
  const zero = generateSamples({ ...base, phase: 0 }, rate);
  const quarter = generateSamples({ ...base, phase: 90 }, rate);
  assert.ok(Math.abs(zero[0]) < 0.05);
  assert.ok(quarter[0] > 0.99);
});

test('Mid EQ cuts only, bypasses at 0 dB, and cuts around Mid freq.', () => {
  const rate = 48000;
  const base = { ...soundDefaults(), length: 700, clickLevel: -60, drive: 0, output: 0, fadeOut: 0, bodyDecay: 2000 };
  const bypass = generateSamples({ ...base, midGain: 0, midFrequency: 120, midQ: 0.1 }, rate);
  const alsoBypass = generateSamples({ ...base, midGain: 0, midFrequency: 1400, midQ: 10 }, rate);
  assert.deepEqual(bypass, alsoBypass);
  const cut = generateSamples({ ...base, midGain: -12, midFrequency: frequency(28), midQ: 2 }, rate);
  assert.ok(rms(cut, rate, 100, 600) < rms(bypass, rate, 100, 600) * 0.35);
  const normalized = normalizePreset({ ...soundDefaults(), midGain: 6, midFrequency: 20000, start: 5, bodyHold: -50, phase: 400 });
  assert.equal(normalized.midGain, 0);
  assert.equal(normalized.midFrequency, 1500);
  assert.equal(normalized.start, 30);
  assert.equal(normalized.bodyHold, 0);
  assert.equal(normalized.phase, 180);
  assert.equal(presetStorageKey, 'freekicktool-preset-bank-v1');
  assert.notEqual(presetStorageKey, 'kickbot-preset-bank-v1');
});

test('presets require the current parameter set and four-slot banks', () => {
  assert.throws(() => normalizePreset({ key: 28 }));
  const preset = soundDefaults();
  const bank = { version: 1, slots: [null, preset, null, null] };
  assert.deepEqual(normalizePresetBank(JSON.parse(JSON.stringify(bank))), bank);
  assert.throws(() => normalizePresetBank({ version: 1, slots: [] }));
  assert.throws(() => normalizePresetBank({ version: 1, slots: [null, null, null, null, null, null] }));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal([...html.matchAll(/data-preset-slot=/g)].length, 4);
  assert.match(html, /id="load-preset"[^>]*disabled/);
});

test('index.html ranges match the parameter contract and load the live modules', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<title>FreeKickTool<\/title>/);
  assert.match(html, /<script type="module" src="\.\/js\/main\.js(?:\?v=\d+)?"><\/script>/);
  for (const file of ['main.js', 'app.js', 'ui.js']) {
    const source = readFileSync(new URL('../js/' + file, import.meta.url), 'utf8');
    const specifiers = [...source.matchAll(/from '([^']+)'/g)].map(match => match[1]);
    assert.ok(specifiers.length > 0, file);
    assert.ok(specifiers.every(specifier => /\?v=\d+$/.test(specifier)), file + ' imports use a cache-busting version');
  }
  assert.ok(!html.includes('v3 mockup'));
  assert.ok(!/js\/v3/i.test(html), 'index.html does not load js/v3');
  for (const [tag] of html.matchAll(/<input[^>]*type="range"[^>]*>/g)) {
    const attributes = Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(match => [match[1], match[2]]));
    const name = attributes.id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    const rule = parameterDefinitions[name];
    assert.ok(rule, name);
    assert.equal(+attributes.min, rule.min, name);
    assert.equal(+attributes.max, rule.max, name);
    assert.equal(+(attributes.step || 1), rule.step, name);
    assert.equal(+attributes.value, rule.default, name);
  }
  for (const [, path] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const resolved = new URL(path, new URL('../index.html', import.meta.url));
    if (resolved.protocol !== 'file:') continue;
    assert.ok(existsSync(resolved), path);
  }
  assert.ok(existsSync(new URL('../.nojekyll', import.meta.url)));
});

test('v3 waveform markers show 1/16 bar dotted lines and 1/4 bar dashed lines', () => {
  const source = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.match(source, /const sixteenthDuration = 60 \/ bpm \/ 4;/);
  assert.match(source, /steps % 4 === 0 \? 'waveform-marker waveform-marker-beat' : 'waveform-marker'/);
  // 120 BPM: 1/16 bar = 0.125 s. A 0.3 s timeline holds markers at 0.125 s and 0.25 s.
  const timeline = 0.3, width = 300, bpm = 120;
  const xs = [];
  for (let steps = 1; steps * (60 / bpm / 4) <= timeline + 1e-6; steps += 1) xs.push(Number(((steps * (60 / bpm / 4) / timeline) * width).toFixed(2)));
  assert.deepEqual(xs, [125, 250]);
});

test('v3 waveform view button cycles 1/4, 1/8, 1/16 before FKT and greys after Fade out', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const viewIndex = html.indexOf('id="waveform-view"');
  const fktIndex = html.indexOf('id="toggle-generated"');
  assert.ok(viewIndex > 0 && viewIndex < fktIndex, 'view button sits before FKT');
  assert.match(html, /id="waveform-view"[^>]*>.*<span id="waveform-view-label">1\/4<\/span><\/button>/);
  assert.match(html, /<rect class="waveform-fade waveform-after" id="waveform-after" x="0" y="0" width="0" height="0"><\/rect>/);
  const source = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(source, /\{ label: '1\/4', beatFraction: 1 \}/);
  assert.match(source, /\{ label: '1\/8', beatFraction: 0\.5 \}/);
  assert.match(source, /\{ label: '1\/16', beatFraction: 0\.25 \}/);
  assert.match(source, /const timelineDuration = \(60 \/ currentBpm\) \* view\.beatFraction;/);
  assert.match(source, /waveformViewIndex = \(waveformViewIndex \+ 1\) % waveformViews\.length;/);
  assert.match(source, /renderAfterFade\(timelineDuration, width, center\);/);
  assert.match(source, /const fadeStart = Math\.max\(0, soundSeconds - fadeSeconds\);/);
  assert.match(source, /\$\{xStart\.toFixed\(2\)\},\$\{top\} \$\{width\},\$\{top\} \$\{width\},\$\{bottom\} \$\{xEnd\.toFixed\(2\)\},\$\{bottom\}/);
  assert.match(source, /waveformAfter\.setAttribute\('height', String\(bottom - top\)\);/);
  assert.match(css, /#waveform-view-label \{ font-family: "Inter", sans-serif; \}/);
  // 135 BPM: 1/4 bar is 444 ms, 1/8 is 222 ms, 1/16 is 111 ms, whatever Length is.
  const fractions = [1, 0.5, 0.25];
  assert.deepEqual(fractions.map(f => Math.round((60 / 135) * f * 1000)), [444, 222, 111]);
});

function fakeContext() {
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
      return { length: 4800, numberOfChannels: 1, sampleRate: 48000, getChannelData: () => new Float32Array(4800) };
    }
  };
  return context;
}

test('v3 playback retriggers generated hits and keeps reference routing independent', async () => {
  const context = fakeContext();
  const engine = new AudioEngine({ createContext: () => context });
  await engine.playKick(soundDefaults());
  const first = context.sources[0];
  assert.equal(first.target, engine.analyser);
  await engine.playReference({ samples: new Float32Array(4800), sampleRate: 48000 });
  assert.equal(context.sources[1].target, context.destination);
  assert.ok(!first.stopped);
  await engine.playKick(soundDefaults());
  assert.ok(first.stopped);
  assert.ok(!context.sources[1].stopped);
  assert.equal(engine.readSpectrum().data.length, 2048);
});

function appHarness({ saved = null, reference = { samples: generateSamples(soundDefaults(), 24000), sampleRate: 24000 } } = {}) {
  let actions;
  const state = { downloads: [], alerts: [], plays: 0, frames: [] };
  const storage = {
    getItem: () => saved,
    setItem: (key, value) => { state.saved = value; state.storageKey = key; }
  };
  const engine = {
    async playKick(parameters) { state.plays++; state.played = { ...parameters }; },
    stopKick() {},
    readSpectrum: () => null,
    async loadReference() { return reference; },
    async playReference() {},
    stopReference() {}
  };
  createApplication({
    engine, getStorage: () => storage, requestFrame: callback => state.frames.push(callback),
    createView(callbacks) {
      actions = callbacks;
      return {
        render(parameters, preview, reference, detectedFrequency) { state.parameters = { ...parameters }; state.reference = reference; state.generatedPitch = detectedFrequency; },
        updatePresets(bank, selected) { state.bank = structuredClone(bank); state.selected = selected; },
        setReference(reference, detectedFrequency) { state.reference = reference; state.referencePitch = detectedFrequency; },
        setReferenceNormalized(normalized) { state.normalized = normalized; },
        setGeneratedVisibility() {},
        setReferenceVisibility() {},
        setReferenceLoading() {},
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

test('app stores presets under the live key, bounces with the End note, and restores slot one', async () => {
  const custom = { ...soundDefaults(), end: 35, output: -2.3, phase: 45, bodyHold: 120, midGain: -6 };
  const { actions, state } = appHarness();
  actions.change(custom);
  actions.savePreset();
  assert.equal(state.storageKey, 'freekicktool-preset-bank-v1');
  actions.reset();
  assert.deepEqual(state.parameters, soundDefaults());
  actions.selectPreset(0);
  assert.deepEqual(state.parameters, soundDefaults(), 'selecting a slot does not load it');
  actions.loadPreset();
  assert.deepEqual(state.parameters, custom);
  actions.bounce();
  assert.match(state.downloads[0].filename, /^FreeKickTool_B1_222ms_\d{8}_\d{4}\.wav$/);
  assert.equal(new DataView(state.downloads[0].contents).getUint32(24, true), 48000);
  await actions.play();
  assert.deepEqual(state.played, custom);
  const saved = JSON.stringify({ version: 1, slots: [custom, null, null, null] });
  const restored = appHarness({ saved });
  assert.deepEqual(restored.state.parameters, custom);
  actions.exportPresets();
  assert.ok(state.alerts.includes('Preset bank exported.'));
  assert.deepEqual(JSON.parse(state.downloads[1].contents).slots.length, 4);
});

test('Play stops the loop, and user actions show a notification', async () => {
  const { actions, state } = appHarness();
  await actions.toggleLoop();
  assert.equal(state.loop, true);
  assert.equal(state.plays, 1);
  await actions.play();
  assert.equal(state.loop, false);
  assert.equal(state.plays, 2);
  actions.change({ ...soundDefaults(), end: 33 });
  actions.savePreset();
  assert.equal(state.alerts.at(-1), 'Preset saved to slot 1.');
  actions.reset();
  assert.equal(state.alerts.at(-1), 'All controls reset to default.');
  actions.selectPreset(0);
  actions.loadPreset();
  assert.equal(state.alerts.at(-1), 'Preset 1 loaded.');
  actions.clearPreset();
  assert.equal(state.alerts.at(-1), 'Preset 1 cleared.');
  actions.exportPresets();
  assert.equal(state.alerts.at(-1), 'Preset bank exported.');
  await actions.importPresets({ text: async () => JSON.stringify({ version: 1, slots: [soundDefaults(), null, null, null] }) });
  assert.equal(state.alerts.at(-1), 'Preset bank imported.');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="reset"[^>]*data-help="Sets every control back/);
});

test('normalize reference boosts the peak to 0 dB and updates the shown reference', async () => {
  const raw = new Float32Array([0.1, -0.25, 0.2]);
  const boosted = normalizeReference({ samples: raw, sampleRate: 24000 });
  assert.equal(Math.max(...boosted.samples.map(Math.abs)), 1);
  assert.equal(boosted.samples[1], -1);
  const { actions, state } = appHarness({ reference: { samples: raw, sampleRate: 24000 } });
  await actions.loadReference({});
  assert.equal(state.normalized, false);
  assert.equal(Math.max(...state.reference.samples.map(Math.abs)), 0.25);
  actions.toggleReferenceNormalize();
  assert.equal(state.normalized, true);
  assert.equal(Math.max(...state.reference.samples.map(Math.abs)), 1);
  actions.toggleReferenceNormalize();
  assert.equal(state.normalized, false);
  assert.equal(Math.max(...state.reference.samples.map(Math.abs)), 0.25);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="play-reference"[^>]*>[\s\S]*?<\/button>\s*<button class="icon-button" id="normalize-reference"/);
});

test('spectrum readouts show the fundamental frequency, not the loudest peak', async () => {
  const rate = 24000;
  for (const hz of [30, 41.2, 55, 82.4]) {
    const samples = new Float32Array(Math.floor(rate * 0.4));
    for (let i = 0; i < samples.length; i += 1) {
      const t = i / rate;
      samples[i] = Math.sin(2 * Math.PI * hz * t) * Math.exp(-8 * t);
    }
    assert.ok(Math.abs(detectFundamentalFrequency(samples, rate) - hz) < 0.2, `${hz} Hz`);
  }
  assert.equal(detectFundamentalFrequency(new Float32Array(4800), rate), null);
  const { actions, state } = appHarness();
  assert.ok(Math.abs(state.generatedPitch - frequency(defaults.end)) < 0.001);
  const reference = new Float32Array(rate * 0.4);
  for (let i = 0; i < reference.length; i += 1) {
    const t = i / rate;
    reference[i] = Math.sin(2 * Math.PI * 55 * t) * Math.exp(-8 * t);
  }
  const loaded = appHarness({ reference: { samples: reference, sampleRate: rate } });
  await loaded.actions.loadReference({});
  assert.ok(Math.abs(loaded.state.referencePitch - 55) < 0.2);
});

test('the app uses Material icons, including Hearing for normalize', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="normalize-reference"[^>]*>[\s\S]*?<path d="M17 20c-\.29 0-\.56-\.06-\.76-\.15/);
  assert.ok(!/stroke="currentColor"/.test(html), 'all button icons are filled Material paths');
  const icons = html.match(/<svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>/g) || [];
  assert.ok(icons.length >= 13);
  for (const icon of icons) assert.match(icon, /<path[^>]*d="M/);
});
