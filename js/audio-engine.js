// Audio synthesis, analysis, encoding, and Web Audio playback. No DOM or storage access.
const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

function noteLabel(midi) {
  return `${noteNames[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

function frequency(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function curveScale(shape) {
  return 2 ** (shape * 3 / 100);
}

function curveExponent(vertical) {
  return 2 ** (-vertical * 2 / 100);
}

function envelopeFall(progress, scale, exponent = 1) {
  const level = Math.exp(-progress);
  // Shift the fall earlier or later while keeping its starting level and exponential tail.
  return (level / (level + (1 - level) / scale)) ** exponent;
}

function bellEqCoefficients(sampleRate, centerFrequency, q, gainDb) {
  if (gainDb === 0) return null;
  const hz = Math.min(centerFrequency, sampleRate * 0.45);
  const omega = 2 * Math.PI * hz / sampleRate;
  const amplitude = 10 ** (gainDb / 40);
  const alpha = Math.sin(omega) / (2 * q);
  const cosine = Math.cos(omega);
  const a0 = 1 + alpha / amplitude;
  return {
    b0: (1 + alpha * amplitude) / a0,
    b1: -2 * cosine / a0,
    b2: (1 - alpha * amplitude) / a0,
    a1: -2 * cosine / a0,
    a2: (1 - alpha / amplitude) / a0
  };
}

function biquadCoefficients(sampleRate, cutoff, kind, q) {
  const hz = Math.min(cutoff, sampleRate * 0.45);
  const omega = 2 * Math.PI * hz / sampleRate;
  const alpha = Math.sin(omega) / (2 * q);
  const cosine = Math.cos(omega);
  const a0 = 1 + alpha;
  const edge = kind === 'highpass' ? (1 + cosine) / 2 : (1 - cosine) / 2;
  return {
    b0: edge / a0,
    b1: -2 * cosine / a0,
    b2: edge / a0,
    a1: -2 * cosine / a0,
    a2: (1 - alpha) / a0
  };
}

function generateSamples(parameters, sampleRate) {
  const duration = parameters.length / 1000;
  const sampleCount = Math.max(1, Math.ceil(sampleRate * duration));
  const samples = new Float32Array(sampleCount);
  const base = frequency(parameters.end);
  const start = Math.max(parameters.start, base);
  const sweepRange = start - base;
  const pitchTime = Math.max(0.004, parameters.pitchTime / 1000);
  const pitchScale = curveScale(parameters.pitchCurve);
  const pitchExponent = curveExponent(parameters.pitchCurveVertical);
  const bodyAttack = parameters.bodyAttack / 1000;
  const bodyHold = parameters.bodyHold / 1000;
  const bodyTime = Math.max(0.02, parameters.bodyDecay / 1000) / 5.5;
  const bodyScale = curveScale(parameters.bodyCurve);
  const bodyExponent = curveExponent(parameters.bodyCurveVertical);
  const clickAttack = parameters.clickAttack / 1000;
  const clickDecay = Math.max(0.001, parameters.clickDecay / 1000);
  const clickFrequency = Math.min(sampleRate * 0.45, parameters.clickFrequency);
  const clickWidth = parameters.clickWidth;
  const clickGain = Math.pow(10, parameters.clickLevel / 20);
  const outputGain = Math.pow(10, parameters.output / 20);
  const driveAmount = parameters.drive;
  const tape = driveAmount > 0 ? createTapeHack2(sampleRate, driveAmount) : null;
  const phaseOffset = parameters.phase * Math.PI / 180;
  const eq = bellEqCoefficients(sampleRate, parameters.midFrequency, parameters.midQ, parameters.midGain);
  let eqState1 = 0;
  let eqState2 = 0;
  const fadeOut = Math.min(duration, parameters.fadeOut / 1000);
  const fadeStart = duration - fadeOut;
  const widthRatio = Math.pow(2, clickWidth / 2);
  const highPassCutoff = Math.max(20, clickFrequency / widthRatio);
  const lowPassCutoff = Math.min(sampleRate * 0.45, clickFrequency * widthRatio);
  // 12 dB/oct high-pass (2nd order Butterworth), then 24 dB/oct low-pass (4th order Butterworth).
  const highPass = biquadCoefficients(sampleRate, highPassCutoff, 'highpass', Math.SQRT1_2);
  const lowPassA = biquadCoefficients(sampleRate, lowPassCutoff, 'lowpass', 0.54119610);
  const lowPassB = biquadCoefficients(sampleRate, lowPassCutoff, 'lowpass', 1.30656296);
  let phase = 0;
  let seed = 19;
  let hpState1 = 0;
  let hpState2 = 0;
  let lpAState1 = 0;
  let lpAState2 = 0;
  let lpBState1 = 0;
  let lpBState2 = 0;
  const toneInput = new Float64Array(sampleCount);
  let dryEnergy = 0;
  let drivenEnergy = 0;

  for (let i = 0; i < sampleCount; i += 1) {
    const t = i / sampleRate;
    const sweep = envelopeFall(t / pitchTime, pitchScale, pitchExponent);
    const hz = base + sweepRange * sweep;
    phase += (Math.PI * 2 * hz) / sampleRate;

    let bodyEnvelope;
    if (bodyAttack > 0 && t < bodyAttack) bodyEnvelope = t / bodyAttack;
    else if (t < bodyAttack + bodyHold) bodyEnvelope = 1;
    else bodyEnvelope = envelopeFall(Math.max(0, t - bodyAttack - bodyHold) / bodyTime, bodyScale, bodyExponent);
    const body = Math.sin(phase + phaseOffset) * bodyEnvelope;

    seed = (seed * 16807) % 2147483647;
    // Click gain scales the white noise before the filters.
    const noiseValue = ((seed / 2147483647) * 2 - 1) * clickGain;
    let bandPassedNoise = highPass.b0 * noiseValue + hpState1;
    hpState1 = highPass.b1 * noiseValue - highPass.a1 * bandPassedNoise + hpState2;
    hpState2 = highPass.b2 * noiseValue - highPass.a2 * bandPassedNoise;
    let highPassedNoise = lowPassA.b0 * bandPassedNoise + lpAState1;
    lpAState1 = lowPassA.b1 * bandPassedNoise - lowPassA.a1 * highPassedNoise + lpAState2;
    lpAState2 = lowPassA.b2 * bandPassedNoise - lowPassA.a2 * highPassedNoise;
    bandPassedNoise = lowPassB.b0 * highPassedNoise + lpBState1;
    lpBState1 = lowPassB.b1 * highPassedNoise - lowPassB.a1 * bandPassedNoise + lpBState2;
    lpBState2 = lowPassB.b2 * highPassedNoise - lowPassB.a2 * bandPassedNoise;
    const clickRise = clickAttack > 0 && t < clickAttack ? t / clickAttack : 1;
    const clickTime = Math.max(0, t - clickAttack);
    const clickEnvelope = clickRise * Math.exp(-6 * clickTime / clickDecay);
    const click = bandPassedNoise * 2 * clickEnvelope;

    const mixed = body + click;
    if (tape) {
      const driven = tapeHack2Sample(tape, mixed);
      dryEnergy += mixed * mixed;
      drivenEnergy += driven * driven;
      toneInput[i] = driven;
    } else {
      toneInput[i] = mixed;
    }
  }

  // Match overall level (RMS) to the dry signal so Tape drive does not change loudness.
  const driveTrim = tape && drivenEnergy > 1e-24 ? Math.sqrt(dryEnergy / drivenEnergy) : 1;
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i / sampleRate;
    const fadeGain = fadeOut > 0 && t > fadeStart ? Math.max(0, (duration - t) / fadeOut) : 1;
    const driven = toneInput[i] * driveTrim;
    let toned = driven;
    if (eq) {
      toned = eq.b0 * driven + eqState1;
      eqState1 = eq.b1 * driven - eq.a1 * toned + eqState2;
      eqState2 = eq.b2 * driven - eq.a2 * toned;
    }
    samples[i] = Math.max(-1, Math.min(1, toned * outputGain * fadeGain));
  }

  return samples;
}

// Mono port of the Airwindows TapeHack2 stage: input gain, slew-driven softening
// filters, a sine-shaped saturator, and post smoothing. State starts fresh each render.
function createTapeHack2(sampleRate, driveAmount) {
  const overallscale = sampleRate / 44100;
  let spacing = Math.floor(overallscale * 2);
  spacing = Math.max(2, Math.min(32, spacing));
  // Active averaging stages: C++ uses a stage of `size` samples when spacing > size - 1.
  const stages = [32, 16, 8, 4, 2]
    .filter(size => spacing > size - 1)
    .map(size => ({ size, avg: new Float64Array(size), post: new Float64Array(size) }));
  return {
    // Map Tape drive 1–100% to TapeHack2 input 0.1–0.99, which is gain 1–9.9.
    inputGain: 1 + (driveAmount - 1) * 8.9 / 99,
    overallscale,
    stages,
    avgPos: 0,
    lastDark: 0
  };
}

function tapeHack2Sample(tape, input) {
  const driven = input * tape.inputGain;
  let dark = driven;
  for (const stage of tape.stages) {
    stage.avg[tape.avgPos % stage.size] = dark;
    let sum = 0;
    for (let k = 0; k < stage.size; k += 1) sum += stage.avg[k];
    dark = sum / stage.size;
  }

  let slew = Math.min(Math.abs(tape.lastDark - driven) * 0.12 * tape.overallscale, 1);
  slew = 1 - (1 - slew - slew);
  const filteredIn = driven * (1 - slew) + dark * slew;
  tape.lastDark = dark;

  let shaped = Math.max(-2.305929007734908, Math.min(2.305929007734908, filteredIn));
  const shapedSquared = shaped * shaped;
  let power = shaped * shapedSquared;
  shaped -= power / 6;
  power *= shapedSquared;
  shaped += power / 69;
  power *= shapedSquared;
  shaped -= power / 2530.08;
  power *= shapedSquared;
  shaped += power / 224985.6;
  power *= shapedSquared;
  shaped -= power / 9979200;

  dark = shaped;
  for (const stage of tape.stages) {
    stage.post[tape.avgPos % stage.size] = dark;
    let sum = 0;
    for (let k = 0; k < stage.size; k += 1) sum += stage.post[k];
    dark = sum / stage.size;
  }
  tape.avgPos = (tape.avgPos + 1) % 32;

  return shaped * (1 - slew) + dark * slew;
}

function detectPeakFrequency(samples, sampleRate) {
  const fftSize = 4096;
  const hopSize = fftSize / 2;
  const binCount = fftSize / 2;
  const powers = new Float64Array(binCount);
  let peakAmplitude = 0;
  for (const sample of samples) peakAmplitude = Math.max(peakAmplitude, Math.abs(sample));
  if (peakAmplitude < 0.00001) return null;

  for (let start = 0; start < samples.length; start += hopSize) {
    const real = new Float64Array(fftSize);
    const imaginary = new Float64Array(fftSize);
    for (let i = 0; i < fftSize; i += 1) {
      const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (fftSize - 1));
      real[i] = (samples[start + i] || 0) * window;
    }
    fftInPlace(real, imaginary);
    for (let bin = 0; bin < binCount; bin += 1) {
      powers[bin] += real[bin] ** 2 + imaginary[bin] ** 2;
    }
  }

  const binWidth = sampleRate / fftSize;
  const firstBin = Math.max(1, Math.ceil(20 / binWidth));
  const lastBin = Math.min(binCount - 2, Math.floor(20000 / binWidth));
  let strongestBin = firstBin;
  for (let bin = firstBin + 1; bin <= lastBin; bin += 1) {
    if (powers[bin] > powers[strongestBin]) strongestBin = bin;
  }
  if (!(powers[strongestBin] > 0)) return null;

  // Refine the strongest bin using its neighbors in log-power space.
  let offset = 0;
  if (strongestBin > firstBin && strongestBin < lastBin) {
    const left = Math.log(Math.max(Number.MIN_VALUE, powers[strongestBin - 1]));
    const center = Math.log(powers[strongestBin]);
    const right = Math.log(Math.max(Number.MIN_VALUE, powers[strongestBin + 1]));
    const curvature = left - 2 * center + right;
    if (curvature < 0) offset = Math.max(-0.5, Math.min(0.5, (left - right) / (2 * curvature)));
  }
  return (strongestBin + offset) * binWidth;
}

// Estimate the fundamental of the settled tail with normalized autocorrelation.
function detectFundamentalFrequency(samples, sampleRate) {
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  if (peak < 0.00001) return null;
  let activeEnd = samples.length - 1;
  while (activeEnd > 0 && Math.abs(samples[activeEnd]) < peak * 0.01) activeEnd -= 1;
  const activeLength = activeEnd + 1;
  const segment = samples.subarray(Math.floor(activeLength * 0.7), Math.max(1, Math.floor(activeLength * 0.98)));
  const length = segment.length;
  const minLag = Math.max(1, Math.floor(sampleRate / 500));
  const maxLag = Math.min(length - 2, Math.ceil(sampleRate / 25));
  if (maxLag <= minLag) return detectPeakFrequency(samples, sampleRate);

  const correlation = new Float64Array(maxLag + 1);
  let strongest = 0;
  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let sum = 0;
    let left = 0;
    let right = 0;
    for (let i = 0; i + lag < length; i += 1) {
      sum += segment[i] * segment[i + lag];
      left += segment[i] * segment[i];
      right += segment[i + lag] * segment[i + lag];
    }
    correlation[lag] = sum / Math.sqrt(left * right || 1);
    strongest = Math.max(strongest, correlation[lag]);
  }
  if (strongest < 0.2) return detectPeakFrequency(samples, sampleRate);

  // The first strong peak is the fundamental period, not a longer subharmonic.
  let bestLag = -1;
  for (let lag = minLag + 1; lag < maxLag; lag += 1) {
    if (correlation[lag] >= correlation[lag - 1] && correlation[lag] >= correlation[lag + 1]
      && correlation[lag] >= 0.9 * strongest) {
      bestLag = lag;
      break;
    }
  }
  if (bestLag < 0) return detectPeakFrequency(samples, sampleRate);
  const left = correlation[bestLag - 1];
  const center = correlation[bestLag];
  const right = correlation[bestLag + 1];
  const curvature = left - 2 * center + right;
  const offset = curvature ? 0.5 * (left - right) / curvature : 0;
  return sampleRate / (bestLag + offset);
}

function fftInPlace(real, imaginary) {
  const size = real.length;
  for (let i = 1, j = 0; i < size; i += 1) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imaginary[i], imaginary[j]] = [imaginary[j], imaginary[i]];
    }
  }

  for (let length = 2; length <= size; length <<= 1) {
    const angle = (-2 * Math.PI) / length;
    const stepReal = Math.cos(angle);
    const stepImaginary = Math.sin(angle);
    for (let start = 0; start < size; start += length) {
      let twiddleReal = 1;
      let twiddleImaginary = 0;
      for (let offset = 0; offset < length / 2; offset += 1) {
        const even = start + offset;
        const odd = even + length / 2;
        const oddReal = real[odd] * twiddleReal - imaginary[odd] * twiddleImaginary;
        const oddImaginary = real[odd] * twiddleImaginary + imaginary[odd] * twiddleReal;
        real[odd] = real[even] - oddReal;
        imaginary[odd] = imaginary[even] - oddImaginary;
        real[even] += oddReal;
        imaginary[even] += oddImaginary;
        const nextReal = twiddleReal * stepReal - twiddleImaginary * stepImaginary;
        twiddleImaginary = twiddleReal * stepImaginary + twiddleImaginary * stepReal;
        twiddleReal = nextReal;
      }
    }
  }
}

function writeAscii(view, offset, text) {
  for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
}

function encodeWav24(samples, sampleRate) {
  const bytesPerSample = 3;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 24, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (const sample of samples) {
    const clamped = Math.max(-1, Math.min(1, sample));
    let value = Math.round(clamped < 0 ? clamped * 8388608 : clamped * 8388607);
    if (value < 0) value += 16777216;
    view.setUint8(offset, value & 255);
    view.setUint8(offset + 1, (value >> 8) & 255);
    view.setUint8(offset + 2, (value >> 16) & 255);
    offset += 3;
  }
  return buffer;
}

function analyzeReferenceSpectrum(referenceData) {
  const fftSize = 4096;
  const hopSize = fftSize / 2;
  const binCount = fftSize / 2;
  const accumulatedPower = new Float64Array(binCount);
  let frameCount = 0;

  for (let start = 0; start < referenceData.samples.length; start += hopSize) {
    const real = new Float64Array(fftSize);
    const imaginary = new Float64Array(fftSize);
    for (let i = 0; i < fftSize; i += 1) {
      const sampleIndex = start + i;
      const sample = sampleIndex < referenceData.samples.length ? referenceData.samples[sampleIndex] : 0;
      const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (fftSize - 1));
      real[i] = sample * window;
    }
    fftInPlace(real, imaginary);
    for (let bin = 0; bin < binCount; bin += 1) {
      accumulatedPower[bin] += real[bin] * real[bin] + imaginary[bin] * imaginary[bin];
    }
    frameCount += 1;
  }

  const minimumFrequency = 20;
  const maximumFrequency = 20000;
  const nyquist = referenceData.sampleRate / 2;
  const levels = new Float64Array(320);
  const points = 320;
  const binWidth = referenceData.sampleRate / fftSize;

  for (let i = 0; i < points; i += 1) {
    const ratio = i / (points - 1);
    const hz = minimumFrequency * Math.pow(maximumFrequency / minimumFrequency, ratio);
    const bin = Math.min(binCount - 1, Math.round(hz / binWidth));
    const averagePower = hz <= nyquist ? accumulatedPower[bin] / Math.max(1, frameCount) : 0;
    const amplitude = (4 * Math.sqrt(averagePower)) / fftSize;
    const decibels = 20 * Math.log10(Math.max(0.00001, amplitude));
    const normalized = Math.max(0, Math.min(1, (decibels + 100) / 90));
    levels[i] = normalized;
  }
  return levels;
}

export class AudioEngine {
  constructor({ createContext = () => new AudioContext() } = {}) {
    this.createContext = createContext;
    this.context = null;
    this.activeSource = null;
    this.referenceSource = null;
    this.analyser = null;
    this.spectrumData = null;
  }

  getContext() {
    return this.context ||= this.createContext();
  }

  async resume() {
    const context = this.getContext();
    if (context.state === 'suspended') await context.resume();
    return context;
  }

  stopKick() {
    if (this.activeSource) {
      try { this.activeSource.stop(); } catch (_) {}
      this.activeSource = null;
    }
  }

  stopReference() {
    if (this.referenceSource) {
      try { this.referenceSource.stop(); } catch (_) {}
      this.referenceSource = null;
    }
  }

  async playKick(parameters) {
    const context = await this.resume();
    if (!this.analyser) {
      this.analyser = context.createAnalyser();
      this.analyser.fftSize = 4096;
      this.analyser.minDecibels = -100;
      this.analyser.maxDecibels = -10;
      this.analyser.smoothingTimeConstant = 0.65;
      this.analyser.connect(context.destination);
      this.spectrumData = new Float32Array(this.analyser.frequencyBinCount);
    }
    this.stopKick();
    const samples = generateSamples(parameters, context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.analyser);
    source.onended = () => { if (this.activeSource === source) this.activeSource = null; };
    this.activeSource = source;
    source.start();
  }

  readSpectrum() {
    if (!this.analyser) return null;
    this.analyser.getFloatFrequencyData(this.spectrumData);
    return {
      data: this.spectrumData,
      sampleRate: this.context.sampleRate,
      fftSize: this.analyser.fftSize,
      minDecibels: this.analyser.minDecibels,
      maxDecibels: this.analyser.maxDecibels
    };
  }

  async loadReference(file) {
    const context = this.getContext();
    const encodedAudio = await file.arrayBuffer();
    const buffer = await context.decodeAudioData(encodedAudio.slice(0));
    const mono = new Float32Array(buffer.length);
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < mono.length; i += 1) mono[i] += channelData[i] / buffer.numberOfChannels;
    }
    let peak = 0;
    for (const sample of mono) peak = Math.max(peak, Math.abs(sample));
    if (peak < 0.000001) throw new Error('The selected reference is silent.');
    let onset = 0;
    while (onset < mono.length && Math.abs(mono[onset]) < peak * 0.01) onset += 1;
    const maximumSamples = Math.round(buffer.sampleRate * 2);
    return {
      samples: mono.slice(onset, Math.min(mono.length, onset + maximumSamples)),
      sampleRate: buffer.sampleRate
    };
  }

  async playReference(reference) {
    if (!reference) return;
    const context = await this.resume();
    this.stopReference();
    const buffer = context.createBuffer(1, reference.samples.length, reference.sampleRate);
    buffer.copyToChannel(reference.samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => { if (this.referenceSource === source) this.referenceSource = null; };
    this.referenceSource = source;
    source.start();
  }
}

// Boost the reference sample so its loudest peak reaches 0 dB.
function normalizeReference(reference) {
  let peak = 0;
  for (const sample of reference.samples) peak = Math.max(peak, Math.abs(sample));
  if (!(peak > 0) || peak >= 1) return reference;
  const gain = 1 / peak;
  const samples = new Float32Array(reference.samples.length);
  for (let i = 0; i < samples.length; i += 1) samples[i] = reference.samples[i] * gain;
  return { samples, sampleRate: reference.sampleRate };
}

export { noteLabel, frequency, curveScale, curveExponent, envelopeFall,
  normalizeReference, generateSamples, detectPeakFrequency, detectFundamentalFrequency, analyzeReferenceSpectrum, encodeWav24 };
