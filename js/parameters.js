// Application parameter contract shared by the UI and preset validation.
export const parameterDefinitions = {
  "end": {
    "min": 24,
    "max": 35,
    "step": 1,
    "default": 28
  },
  "start": {
    "min": 30,
    "max": 500,
    "step": 0.1,
    "default": 175.4
  },
  "pitchTime": {
    "min": 1,
    "max": 250,
    "step": 0.1,
    "default": 45
  },
  "pitchCurve": {
    "min": -100,
    "max": 100,
    "step": 1,
    "default": 0
  },
  "pitchCurveVertical": {
    "min": -100,
    "max": 100,
    "step": 1,
    "default": 0
  },
  "bodyAttack": {
    "min": 0,
    "max": 50,
    "step": 0.1,
    "default": 1.5
  },
  "bodyHold": {
    "min": 0,
    "max": 1000,
    "step": 0.1,
    "default": 59.9
  },
  "bodyDecay": {
    "min": 20,
    "max": 2000,
    "step": 0.1,
    "default": 115
  },
  "bodyCurve": {
    "min": -100,
    "max": 100,
    "step": 1,
    "default": 0
  },
  "bodyCurveVertical": {
    "min": -100,
    "max": 100,
    "step": 1,
    "default": 0
  },
  "clickFrequency": {
    "min": 300,
    "max": 10000,
    "step": 100,
    "default": 3500
  },
  "clickWidth": {
    "min": 0.25,
    "max": 4,
    "step": 0.25,
    "default": 0.75
  },
  "clickLevel": {
    "min": -60,
    "max": 0,
    "step": 0.1,
    "default": -27
  },
  "clickAttack": {
    "min": 0,
    "max": 50,
    "step": 0.1,
    "default": 1.5
  },
  "clickDecay": {
    "min": 1,
    "max": 250,
    "step": 0.1,
    "default": 28
  },
  "drive": {
    "min": 0,
    "max": 100,
    "step": 1,
    "default": 10
  },
  "phase": {
    "min": -180,
    "max": 180,
    "step": 1,
    "default": 0
  },
  "midFrequency": {
    "min": 100,
    "max": 1500,
    "step": 1,
    "default": 250
  },
  "midGain": {
    "min": -12,
    "max": 0,
    "step": 0.1,
    "default": -10
  },
  "midQ": {
    "min": 0.1,
    "max": 10,
    "step": 0.1,
    "default": 2
  },
  "output": {
    "min": -36,
    "max": 6,
    "step": 0.1,
    "default": 0
  },
  "length": {
    "min": 100,
    "max": 1000,
    "step": 1,
    "default": 222
  },
  "fadeOut": {
    "min": 0,
    "max": 200,
    "step": 1,
    "default": 10
  }
};
export const defaults = Object.freeze({ bpm: 135, ...Object.fromEntries(Object.entries(parameterDefinitions).map(([name, rule]) => [name, rule.default])) });
export const presetStorageKey = 'freekicktool-preset-bank-v1';

export function normalizeParameter(name, value) {
  const rule = parameterDefinitions[name];
  const numeric = Number(value);
  if (!rule || !Number.isFinite(numeric)) throw new Error(`Invalid value for ${name}.`);
  const clamped = Math.max(rule.min, Math.min(rule.max, numeric));
  const rounded = rule.min + Math.round((clamped - rule.min) / rule.step) * rule.step;
  const precision = (String(rule.step).split('.')[1] || '').length;
  return Number(Math.max(rule.min, Math.min(rule.max, rounded)).toFixed(precision));
}

export function normalizePreset(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid preset data.');
  return Object.fromEntries(Object.keys(parameterDefinitions).map((name) => {
    let value = raw[name];
    if (name.includes('Curve')) {
      value ??= 0;
      if (!Number.isFinite(value)) throw new Error(`Invalid value for ${name}.`);
    }
    return [name, normalizeParameter(name, value)];
  }));
}

export function normalizePresetBank(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.slots) || raw.slots.length !== 4) {
    throw new Error('Preset file must contain four FreeKickTool slots.');
  }
  return { version: 1, slots: raw.slots.map((preset) => preset === null ? null : normalizePreset(preset)) };
}
