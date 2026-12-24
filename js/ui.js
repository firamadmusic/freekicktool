import { defaults } from './parameters.js?v=11';
import { frequency, noteLabel, curveScale, curveExponent, envelopeFall } from './audio-engine.js?v=11';

// DOM, layout, control interactions, and SVG presentation only.
export function createUI(actions) {
  const root = document.querySelector('.plugin');
  if (new URLSearchParams(window.location.search).get('version') === '1') {
    root.classList.remove('version-2');
  }
  const tabs = [...document.querySelectorAll('.tab')];
  function selectTab(tab) {
    tabs.forEach((item) => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(index + step + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    });
  });
  const end = { value: 28, min: 24, max: 35 };
  const endName = document.getElementById('end-name');
  const endFrequency = document.getElementById('end-frequency');
  const waveformPath = document.getElementById('waveform-path');
  const waveformMarkers = document.getElementById('waveform-markers');
  const waveformFade = document.getElementById('waveform-fade');
  const waveformAfter = document.getElementById('waveform-after');
  const waveformViewButton = document.getElementById('waveform-view');
  const waveformViewLabel = document.getElementById('waveform-view-label');
  const waveformReferencePath = document.getElementById('waveform-reference');
  const spectrumGrid = document.getElementById('spectrum-grid');
  const spectrumReferencePath = document.getElementById('spectrum-reference');
  const spectrumCurrentPath = document.getElementById('spectrum-current');
  const spectrumPeakPath = document.getElementById('spectrum-peak');
  const generatedPitchReadout = document.getElementById('generated-pitch');
  const referencePitchReadout = document.getElementById('reference-pitch');
  const playButton = document.getElementById('play');
  const bpmInput = document.getElementById('bpm');
  const loopButton = document.getElementById('loop');
  const exportButton = document.getElementById('export-wav');
  const presetButtons = [...document.querySelectorAll('[data-preset-slot]')];
  const loadPresetButton = document.getElementById('load-preset');
  const savePresetButton = document.getElementById('save-preset');
  const clearPresetButton = document.getElementById('clear-preset');
  const exportPresetsButton = document.getElementById('export-presets');
  const importPresetsButton = document.getElementById('import-presets');
  const presetFileInput = document.getElementById('preset-file');
  const toast = document.getElementById('toast');
  let toastTimer = null;
  const loadReferenceButton = document.getElementById('load-reference');
  const playReferenceButton = document.getElementById('play-reference');
  const normalizeReferenceButton = document.getElementById('normalize-reference');
  const clearReferenceButton = document.getElementById('clear-reference');
  const toggleReferenceButton = document.getElementById('toggle-reference');
  const toggleGeneratedButton = document.getElementById('toggle-generated');
  const referenceFileInput = document.getElementById('reference-file');
  const fields = {
    start: document.getElementById('start'),
    pitchTime: document.getElementById('pitch-time'),
    bodyAttack: document.getElementById('body-attack'),
    bodyHold: document.getElementById('body-hold'),
    bodyDecay: document.getElementById('body-decay'),
    clickFrequency: document.getElementById('click-frequency'),
    clickWidth: document.getElementById('click-width'),
    clickLevel: document.getElementById('click-level'),
    clickAttack: document.getElementById('click-attack'),
    clickDecay: document.getElementById('click-decay'),
    drive: document.getElementById('drive'),
    phase: document.getElementById('phase'),
    midFrequency: document.getElementById('mid-frequency'),
    midGain: document.getElementById('mid-gain'),
    midQ: document.getElementById('mid-q'),
    output: document.getElementById('output'),
    length: document.getElementById('length'),
    fadeOut: document.getElementById('fade-out')
  };

  const envelopeCurves = {
    pitchCurve: document.getElementById('pitch-curve'),
    bodyCurve: document.getElementById('body-curve')
  };
  const envelopeShapes = { pitchCurve: 0, bodyCurve: 0, pitchCurveVertical: 0, bodyCurveVertical: 0 };
  const curvePlotStart = 6;
  const curvePlotSize = 36;

  let referenceData = null;
  let currentBpm = defaults.bpm;
  // Waveform zoom window as a fraction of one beat (1/4 bar), independent of Length.
  const waveformViews = [
    { label: '1/4', beatFraction: 1 },
    { label: '1/8', beatFraction: 0.5 },
    { label: '1/16', beatFraction: 0.25 }
  ];
  let waveformViewIndex = 0;
  const spectrumPeaks = new Float32Array(320);
  function render() { actions.change(captureParameters()); }
  function captureParameters() {
    // Start is held at or above End so the pitch always falls.
    const endHz = frequency(Number(end.value));
    if (Number(fields.start.value) < endHz) fields.start.value = String(Math.ceil(endHz * 10) / 10);
    return { end: Number(end.value), ...envelopeShapes,
      ...Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, Number(field.value)])) };
  }
  function setParameters(parameters) {
    end.value = parameters.end;
    Object.entries(fields).forEach(([name, field]) => { field.value = String(parameters[name]); });
    Object.keys(envelopeShapes).forEach((name) => { envelopeShapes[name] = parameters[name]; });
  }
  function setOutput(input, value, unit, prefix = '') {
    input.previousElementSibling.querySelector('output').textContent = `${prefix}${value}${unit}`;
  }

  function updateRangeProgress(input) {
    const minimum = Number(input.min);
    const maximum = Number(input.max);
    const progress = ((Number(input.value) - minimum) / (maximum - minimum)) * 100;
    input.style.setProperty('--range-progress', `${progress}%`);
  }

  function pitchTimeConstant() {
    return Math.max(0.004, Number(fields.pitchTime.value) / 1000);
  }

  function bodyTimeConstant() {
    return Math.max(0.02, Number(fields.bodyDecay.value) / 1000) / 5.5;
  }

  function curveGeometry(name) {
    const isPitch = name === 'pitchCurve';
    const attack = isPitch ? 0 : Number(fields.bodyAttack.value) / 1000;
    const hold = isPitch ? 0 : Number(fields.bodyHold.value) / 1000;
    const timeConstant = isPitch ? pitchTimeConstant() : bodyTimeConstant();
    const duration = attack + hold + 5.5 * timeConstant;
    return {
      attackWidth: curvePlotSize * attack / duration,
      holdWidth: curvePlotSize * hold / duration,
      timeConstantWidth: curvePlotSize * timeConstant / duration,
      hasSweep: isPitch ? Number(fields.start.value) > frequency(Number(end.value)) : true
    };
  }

  // Horizontal position uses the base fall's 25% point. Vertical shaping moves its level.
  function curveHandleProgress(scale) {
    return Math.log1p(3 * scale);
  }

  function renderEnvelopeCurves() {
    Object.entries(envelopeCurves).forEach(([name, graph]) => {
      const shape = envelopeShapes[name];
      const scale = curveScale(shape);
      const vertical = envelopeShapes[name + 'Vertical'];
      const exponent = curveExponent(vertical);
      const { attackWidth, holdWidth, timeConstantWidth, hasSweep } = curveGeometry(name);
      const bottom = curvePlotStart + curvePlotSize;
      const top = curvePlotStart;
      const startX = curvePlotStart + attackWidth + holdWidth;
      const commands = [];
      if (attackWidth > 0) {
        commands.push(`M${curvePlotStart} ${bottom}`, `L${(curvePlotStart + attackWidth).toFixed(2)} ${top}`);
      }
      if (holdWidth > 0) {
        const holdX = startX.toFixed(2);
        commands.push(`${commands.length ? 'L' : 'M'}${holdX} ${top}`);
      }

      for (let i = 0; i <= 48; i += 1) {
        const offset = (curvePlotSize - attackWidth - holdWidth) * i / 48;
        const level = hasSweep ? envelopeFall(offset / timeConstantWidth, scale, exponent) : 0;
        const x = startX + offset;
        const y = bottom - curvePlotSize * level;
        commands.push(`${commands.length ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`);
      }

      const handle = graph.querySelector('rect');
      const handleX = startX + (curvePlotSize - attackWidth - holdWidth) * curveHandleProgress(scale) / Math.log1p(3) * 0.45;
      const handleY = bottom - (hasSweep ? curvePlotSize * 0.25 ** exponent : 0);
      handle.setAttribute('x', String(handleX - 4));
      handle.setAttribute('y', String(handleY - 4));
      graph.querySelector('path').setAttribute('d', commands.join(' '));
      graph.setAttribute('aria-valuenow', String(shape));
      graph.setAttribute('aria-valuetext', `Horizontal ${shape}, vertical ${vertical}`);
    });
  }

  function bindEnvelopeCurve(name, graph) {
    let drag = null;

    const verticalName = name + 'Vertical';

    function setShape(value, verticalValue = envelopeShapes[verticalName]) {
      const shape = Math.round(Math.max(-100, Math.min(100, value)));
      const vertical = Math.round(Math.max(-100, Math.min(100, verticalValue)));
      if (envelopeShapes[name] === shape && envelopeShapes[verticalName] === vertical) return;
      envelopeShapes[name] = shape;
      envelopeShapes[verticalName] = vertical;
      render();
    }

    graph.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || drag) return;
      graph.focus({ preventScroll: true });
      graph.setPointerCapture(event.pointerId);
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startShape: envelopeShapes[name],
        startVertical: envelopeShapes[verticalName]
      };
    });

    graph.addEventListener('pointermove', (event) => {
      if (drag?.pointerId !== event.pointerId) return;
      setShape(
        drag.startShape + (event.clientX - drag.startX) * 2,
        drag.startVertical - (event.clientY - drag.startY) * 2
      );
    });

    graph.addEventListener('lostpointercapture', (event) => {
      if (drag?.pointerId === event.pointerId) drag = null;
    });
    graph.addEventListener('dblclick', () => setShape(0, 0));
    graph.addEventListener('keydown', (event) => {
      const shape = envelopeShapes[name];
      const vertical = envelopeShapes[verticalName];
      switch (event.key) {
        case 'ArrowLeft': setShape(shape - 5); break;
        case 'ArrowRight': setShape(shape + 5); break;
        case 'ArrowDown': setShape(shape, vertical - 5); break;
        case 'ArrowUp': setShape(shape, vertical + 5); break;
        case 'Home': setShape(-100); break;
        case 'End': setShape(100); break;
        case 'Enter': setShape(0, 0); break;
        default: return;
      }
      event.preventDefault();
    });
  }

  function beginValueEdit(display, range) {
    if (display.querySelector('.value-editor')) return;

    const editor = document.createElement('input');
    editor.type = 'number';
    editor.className = 'value-editor';
    editor.min = range.min;
    editor.max = range.max;
    editor.step = range.step || '1';
    editor.value = range.value;
    editor.setAttribute('aria-label', `Enter ${range.id} value`);
    display.replaceChildren(editor);
    editor.focus();
    editor.select();

    let finished = false;
    const finish = (commit) => {
      if (finished) return;
      finished = true;

      if (commit && editor.value.trim() !== '') {
        const minimum = Number(range.min);
        const maximum = Number(range.max);
        const entered = Number(editor.value);

        if (Number.isFinite(entered)) {
          let nextValue = Math.min(maximum, Math.max(minimum, entered));
          const step = range.step === 'any' ? null : Number(range.step || 1);
          if (step && Number.isFinite(step)) {
            nextValue = minimum + Math.round((nextValue - minimum) / step) * step;
            nextValue = Math.min(maximum, Math.max(minimum, nextValue));
            const precision = (String(step).split('.')[1] || '').length;
            nextValue = Number(nextValue.toFixed(precision));
          }
          range.value = String(nextValue);
        }
      }

      render();
    };

    editor.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        finish(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        finish(false);
      }
    });
    editor.addEventListener('blur', () => finish(true));
  }

  function updatePresetButtons(presetBank, selectedPresetSlot) {
    presetButtons.forEach((button, index) => {
      const filled = presetBank.slots[index] !== null;
      const active = index === selectedPresetSlot;
      button.dataset.filled = String(filled);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', `Preset ${index + 1}, ${filled ? 'has a preset' : 'no preset'}${active ? ', active' : ''}`);
    });
    loadPresetButton.disabled = presetBank.slots[selectedPresetSlot] === null;
  }

  function renderPreview(parameters, preview, reference, detectedFrequency, bpm = defaults.bpm) {
    currentBpm = bpm;
    setParameters(parameters);
    referenceData = reference;
    renderEnvelopeCurves();
    Object.values(fields).forEach(updateRangeProgress);
    const midi = Number(end.value);
    endName.textContent = noteLabel(midi);
    endFrequency.textContent = `${frequency(midi).toFixed(1)} Hz`;
    setOutput(fields.start, Number(fields.start.value).toFixed(1), ' Hz');
    setOutput(fields.pitchTime, Number(fields.pitchTime.value).toFixed(1), ' ms');
    setOutput(fields.bodyAttack, Number(fields.bodyAttack.value).toFixed(1), ' ms');
    setOutput(fields.bodyHold, Number(fields.bodyHold.value).toFixed(1), ' ms');
    setOutput(fields.bodyDecay, Number(fields.bodyDecay.value).toFixed(1), ' ms');
    setOutput(fields.clickFrequency, fields.clickFrequency.value, ' Hz');
    setOutput(fields.clickWidth, fields.clickWidth.value, ' oct');
    setOutput(fields.clickLevel, Number(fields.clickLevel.value).toFixed(1), ' dB');
    setOutput(fields.clickAttack, Number(fields.clickAttack.value).toFixed(1), ' ms');
    setOutput(fields.clickDecay, Number(fields.clickDecay.value).toFixed(1), ' ms');
    setOutput(fields.drive, fields.drive.value, '%');
    setOutput(fields.phase, fields.phase.value, '°');
    setOutput(fields.midFrequency, fields.midFrequency.value, ' Hz');
    setOutput(fields.midGain, Number(fields.midGain.value).toFixed(1), ' dB');
    setOutput(fields.midQ, fields.midQ.value, '');
    setOutput(fields.output, Number(fields.output.value).toFixed(1), ' dB');
    setOutput(fields.length, fields.length.value, ' ms');
    setOutput(fields.fadeOut, fields.fadeOut.value, ' ms');

    const width = 640;
    const height = 150;
    const center = height / 2;
    const points = 420;
    const previewSampleRate = 24000;
    generatedPitchReadout.textContent = pitchReadoutText('FreeKickTool', detectedFrequency);
    const view = waveformViews[waveformViewIndex];
    const timelineDuration = (60 / currentBpm) * view.beatFraction;
    const path = [];
    const referencePath = [];

    for (let i = 0; i < points; i += 1) {
      const ratio = i / (points - 1);
      const time = ratio * timelineDuration;
      const sampleIndex = Math.floor(time * previewSampleRate);
      const sample = sampleIndex < preview.length ? preview[sampleIndex] : 0;
      const x = ratio * width;
      const y = center - sample * 58;
      path.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`);

      if (referenceData) {
        const referenceIndex = Math.floor(time * referenceData.sampleRate);
        const referenceSample = referenceIndex < referenceData.samples.length ? referenceData.samples[referenceIndex] : 0;
        const referenceY = center - referenceSample * 58;
        referencePath.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${referenceY.toFixed(2)}`);
      }
    }
    waveformPath.setAttribute('d', path.join(' '));
    waveformReferencePath.setAttribute('d', referencePath.join(' '));
    renderBpmMarkers(bpm, timelineDuration, width, height);
    renderFadeTriangle(timelineDuration, width, center);
    renderAfterFade(timelineDuration, width, center);
  }

  // Shade the part of the view after Fade out at the same height as the fade
  // triangle. With a fade, both parts join into one outlined shape.
  function renderAfterFade(timelineDuration, width, center) {
    const fadeSeconds = Number(fields.fadeOut.value) / 1000;
    const soundSeconds = Number(fields.length.value) / 1000;
    const top = center - 58;
    const bottom = center + 58;
    if (!(timelineDuration > 0) || !(soundSeconds > 0) || soundSeconds >= timelineDuration) {
      waveformAfter.setAttribute('width', '0');
      return;
    }
    const xEnd = (soundSeconds / timelineDuration) * width;
    if (fadeSeconds > 0) {
      const fadeStart = Math.max(0, soundSeconds - fadeSeconds);
      const xStart = (fadeStart / timelineDuration) * width;
      waveformFade.setAttribute('points', `${xStart.toFixed(2)},${top} ${width},${top} ${width},${bottom} ${xEnd.toFixed(2)},${bottom}`);
      waveformAfter.setAttribute('width', '0');
      return;
    }
    waveformAfter.setAttribute('x', xEnd.toFixed(2));
    waveformAfter.setAttribute('y', String(top));
    waveformAfter.setAttribute('width', Math.max(0, width - xEnd).toFixed(2));
    waveformAfter.setAttribute('height', String(bottom - top));
  }

  function updateWaveformViewButton() {
    const { label } = waveformViews[waveformViewIndex];
    waveformViewLabel.textContent = label;
    waveformViewButton.setAttribute('aria-label', `Waveform view ${label} bar. Click to change.`);
  }

  // Right triangle at the end of the sound: flat top and vertical right edge
  // meet at the top-right corner; the sloped edge is the linear fade ramp.
  function renderFadeTriangle(timelineDuration, width, center) {
    const fadeSeconds = Number(fields.fadeOut.value) / 1000;
    const soundSeconds = Number(fields.length.value) / 1000;
    if (!(timelineDuration > 0) || !(fadeSeconds > 0) || !(soundSeconds > 0)) {
      waveformFade.setAttribute('points', '');
      return;
    }
    const fadeStart = Math.max(0, soundSeconds - fadeSeconds);
    const xStart = (Math.min(fadeStart, timelineDuration) / timelineDuration) * width;
    const xEnd = (Math.min(soundSeconds, timelineDuration) / timelineDuration) * width;
    const top = center - 58;
    const bottom = center + 58;
    waveformFade.setAttribute('points', `${xStart.toFixed(2)},${top} ${xEnd.toFixed(2)},${top} ${xEnd.toFixed(2)},${bottom}`);
  }

  // A dashed marker each 1/4 bar (one beat at the set BPM) and a dotted
  // marker each 1/16 bar on the waveform timeline.
  function renderBpmMarkers(bpm, timelineDuration, width, height) {
    waveformMarkers.replaceChildren();
    if (!(timelineDuration > 0) || !(bpm > 0)) return;
    const sixteenthDuration = 60 / bpm / 4;
    const namespace = 'http://www.w3.org/2000/svg';
    for (let steps = 1; steps * sixteenthDuration <= timelineDuration + 1e-6; steps += 1) {
      const x = (steps * sixteenthDuration / timelineDuration) * width;
      const line = document.createElementNS(namespace, 'line');
      line.setAttribute('x1', x.toFixed(2));
      line.setAttribute('x2', x.toFixed(2));
      line.setAttribute('y1', '0');
      line.setAttribute('y2', String(height));
      line.setAttribute('class', steps % 4 === 0 ? 'waveform-marker waveform-marker-beat' : 'waveform-marker');
      waveformMarkers.append(line);
    }
  }

  function pitchReadoutText(source, hz) {
    if (hz === null) return `${source} · No peak detected`;
    return `${source} · ${hz.toFixed(1)} Hz`;
  }

  function setGeneratedVisibility(visible) {
    waveformPath.style.display = visible ? '' : 'none';
    spectrumCurrentPath.style.display = visible ? '' : 'none';
    spectrumPeakPath.style.display = visible ? '' : 'none';
    generatedPitchReadout.hidden = !visible;
    toggleGeneratedButton.setAttribute('aria-pressed', String(visible));
    toggleGeneratedButton.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} FreeKickTool visuals`);
  }

  function setReferenceVisibility(visible) {
    waveformReferencePath.style.display = visible ? '' : 'none';
    spectrumReferencePath.style.display = visible ? '' : 'none';
    referencePitchReadout.hidden = !visible || !referenceData;
    toggleReferenceButton.setAttribute('aria-pressed', String(visible));
    toggleReferenceButton.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} reference overlays`);
  }

  function renderSpectrumGrid() {
    const namespace = 'http://www.w3.org/2000/svg';
    const width = 640;
    const height = 150;
    const minimumFrequency = 20;
    const maximumFrequency = 20000;
    const majorLabels = new Map([
      [100, '100Hz'],
      [1000, '1kHz'],
      [10000, '10kHz']
    ]);
    const labels = [];
    spectrumGrid.replaceChildren();

    for (let exponent = 1; exponent <= 4; exponent += 1) {
      for (let multiplier = 1; multiplier <= 9; multiplier += 1) {
        const hz = multiplier * Math.pow(10, exponent);
        if (hz < minimumFrequency || hz > maximumFrequency) continue;
        const ratio = Math.log(hz / minimumFrequency) / Math.log(maximumFrequency / minimumFrequency);
        const x = ratio * width;
        const line = document.createElementNS(namespace, 'line');
        line.setAttribute('x1', x.toFixed(2));
        line.setAttribute('x2', x.toFixed(2));
        line.setAttribute('y1', '0');
        line.setAttribute('y2', String(height));
        line.setAttribute('class', `spectrum-grid-line${majorLabels.has(hz) ? ' spectrum-grid-line-major' : ''}`);
        spectrumGrid.append(line);

        if (majorLabels.has(hz)) labels.push({ x, text: majorLabels.get(hz) });
      }
    }

    labels.forEach(({ x, text }) => {
      const label = document.createElementNS(namespace, 'text');
      label.setAttribute('x', String(Math.min(width - 42, x + 7)));
      label.setAttribute('y', '14');
      label.setAttribute('class', 'spectrum-grid-label');
      label.textContent = text;
      spectrumGrid.append(label);
    });
  }

  function drawSpectrum(snapshot) {
    if (!snapshot) return;
    const { data: spectrumData, sampleRate, fftSize, minDecibels, maxDecibels } = snapshot;
    const width = 640;
    const height = 150;
    const minimumFrequency = 20;
    const maximumFrequency = Math.min(20000, sampleRate / 2);
    const binWidth = sampleRate / fftSize;
    const currentPath = [];
    const peakPath = [];

    for (let i = 0; i < spectrumPeaks.length; i += 1) {
      const ratio = i / (spectrumPeaks.length - 1);
      const frequencyAtPoint = minimumFrequency * Math.pow(maximumFrequency / minimumFrequency, ratio);
      const bin = Math.min(spectrumData.length - 1, Math.round(frequencyAtPoint / binWidth));
      const decibels = Number.isFinite(spectrumData[bin]) ? spectrumData[bin] : minDecibels;
      const normalized = Math.max(0, Math.min(1, (decibels - minDecibels) / (maxDecibels - minDecibels)));
      spectrumPeaks[i] = Math.max(spectrumPeaks[i], normalized);
      const x = ratio * width;
      const currentY = height - normalized * height;
      const peakY = height - spectrumPeaks[i] * height;
      currentPath.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${currentY.toFixed(2)}`);
      peakPath.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${peakY.toFixed(2)}`);
    }

    spectrumCurrentPath.setAttribute('d', currentPath.join(' '));
    spectrumPeakPath.setAttribute('d', peakPath.join(' '));
  }


  function setReference(reference, detectedFrequency, levels) {
    referenceData = reference;
    referencePitchReadout.textContent = reference ? pitchReadoutText('Reference', detectedFrequency) : '';
    [playReferenceButton, clearReferenceButton, toggleReferenceButton, normalizeReferenceButton].forEach(button => { button.disabled = !reference; });
    if (!reference) referenceFileInput.value = '';
    const path = levels ? Array.from(levels, (level, i) =>
      `${i ? 'L' : 'M'}${(i / (levels.length - 1) * 640).toFixed(2)} ${(150 - level * 150).toFixed(2)}`).join(' ') : '';
    spectrumReferencePath.setAttribute('d', path);
    setReferenceVisibility(true);
  }

  function download(contents, type, filename) {
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  Object.entries(envelopeCurves).forEach(([name, graph]) => bindEnvelopeCurve(name, graph));
  root.addEventListener('input', (event) => {
    if (event.target.matches('input[type="range"]')) render();
  });
  root.addEventListener('dblclick', (event) => {
    const display = event.target.closest('.control-head output');
    if (!display) return;
    const range = display.closest('.control-row').querySelector('input[type="range"]');
    beginValueEdit(display, range);
  });
  function startDefault() {
    // Start default is two octaves above the current End, rounded to the slider step.
    return Math.round(frequency(Number(end.value)) * 4 * 10) / 10;
  }
  function lengthDefault() {
    // Length default is 1/8 bar (half a beat) at the current BPM, in whole milliseconds.
    return Math.min(1000, Math.max(100, Math.round(30000 / currentBpm)));
  }
  Object.entries(fields).forEach(([name, field]) => {
    field.addEventListener('dblclick', () => {
      field.value = name === 'start' ? startDefault() : name === 'length' ? lengthDefault() : defaults[name];
      render();
    });
  });
  presetButtons.forEach((button, index) => {
    button.addEventListener('click', () => actions.selectPreset(index));
  });
  loadPresetButton.addEventListener('click', actions.loadPreset);
  savePresetButton.addEventListener('click', actions.savePreset);
  clearPresetButton.addEventListener('click', actions.clearPreset);
  exportPresetsButton.addEventListener('click', actions.exportPresets);
  importPresetsButton.addEventListener('click', () => {
    presetFileInput.value = '';
    presetFileInput.click();
  });
  presetFileInput.addEventListener('change', () => {
    const [file] = presetFileInput.files;
    if (file) actions.importPresets(file);
  });
  normalizeReferenceButton.addEventListener('click', actions.toggleReferenceNormalize);
  loadReferenceButton.addEventListener('click', () => {
    referenceFileInput.value = '';
    referenceFileInput.click();
  });
  referenceFileInput.addEventListener('change', () => {
    const [file] = referenceFileInput.files;
    if (file) actions.loadReference(file);
  });
  playReferenceButton.addEventListener('click', actions.playReference);
  clearReferenceButton.addEventListener('click', actions.clearReference);
  toggleReferenceButton.addEventListener('click', actions.toggleReference);
  toggleGeneratedButton.addEventListener('click', actions.toggleGenerated);
  waveformViewButton.addEventListener('click', () => {
    waveformViewIndex = (waveformViewIndex + 1) % waveformViews.length;
    updateWaveformViewButton();
    render();
  });
  playButton.addEventListener('click', actions.play);
  loopButton.addEventListener('click', actions.toggleLoop);
  bpmInput.addEventListener('input', () => {
    actions.bpmChanged(Number(bpmInput.value));
  });
  bpmInput.addEventListener('change', () => {
    bpmInput.value = Math.max(30, Math.min(300, Number(bpmInput.value) || defaults.bpm));
    actions.bpmChanged(Number(bpmInput.value));
  });
  exportButton.addEventListener('click', actions.bounce);
  bindPlaybackShortcuts(window, {
    play: actions.play,
    playReference: actions.playReference,
    canPlayReference: () => !playReferenceButton.disabled
  });
  document.getElementById('end-down').addEventListener('click', () => { end.value = Math.max(Number(end.min), Number(end.value) - 1); render(); });
  document.getElementById('end-up').addEventListener('click', () => { end.value = Math.min(Number(end.max), Number(end.value) + 1); render(); });
  document.getElementById('reset').addEventListener('click', actions.reset);

  renderSpectrumGrid();
  updateWaveformViewButton();
  return {
    render: renderPreview,
    setReference,
    setGeneratedVisibility,
    setReferenceVisibility,
    drawSpectrum,
    resetPeaks: () => spectrumPeaks.fill(0),
    updatePresets: updatePresetButtons,
    setReferenceNormalized: normalized => {
      normalizeReferenceButton.setAttribute('aria-pressed', String(normalized));
      normalizeReferenceButton.setAttribute('aria-label', `${normalized ? 'Turn off' : 'Turn on'} reference normalization`);
    },
    setLoop: enabled => loopButton.setAttribute('aria-pressed', String(enabled)),
    setBpm: bpm => { bpmInput.value = String(bpm); },
    setReferenceLoading: loading => {
      loadReferenceButton.disabled = loading;
      loadReferenceButton.textContent = loading ? 'Loading…' : 'Load reference';
    },
    notify: message => {
      if (!toast) return;
      clearTimeout(toastTimer);
      toast.textContent = message;
      toast.hidden = false;
      requestAnimationFrame(() => toast.classList.add('show'));
      toastTimer = setTimeout(() => {
        toast.classList.remove('show');
        toastTimer = setTimeout(() => { toast.hidden = true; }, 200);
      }, 2600);
    },
    download
  };
}

export function bindPlaybackShortcuts(target, { play, playReference, canPlayReference }) {
  const onKeyDown = (event) => {
    if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const control = event.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
    const isRange = control?.tagName === 'INPUT' && control.type === 'range' && !control.isContentEditable;
    if (control && !isRange) return;
    const key = event.key?.toLowerCase();
    if (key === 'f') {
      event.preventDefault();
      play();
    } else if (key === 'r' && canPlayReference()) {
      event.preventDefault();
      playReference();
    }
  };
  target.addEventListener('keydown', onKeyDown);
  return () => target.removeEventListener('keydown', onKeyDown);
}
