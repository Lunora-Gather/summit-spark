function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
}

export const CHAPTER_AUDIO_PROFILES = deepFreeze([
  {
    waveform: "sine",
    duration: 4.6,
    cadence: 0.82,
    gain: 0.0048,
    chords: [[146.83, 220, 293.66], [164.81, 246.94, 329.63]],
    arrival: [293.66, 329.63, 440]
  },
  {
    waveform: "triangle",
    duration: 4.42,
    cadence: 0.82,
    gain: 0.0042,
    chords: [[130.81, 196, 261.63], [146.83, 220, 293.66]],
    arrival: [196, 220, 293.66]
  },
  {
    waveform: "sine",
    duration: 4.24,
    cadence: 0.8,
    gain: 0.0052,
    chords: [[123.47, 185, 246.94], [138.59, 207.65, 277.18]],
    arrival: [246.94, 277.18, 369.99]
  },
  {
    waveform: "triangle",
    duration: 4.06,
    cadence: 0.78,
    gain: 0.0045,
    chords: [[146.83, 220, 329.63], [164.81, 246.94, 369.99]],
    arrival: [329.63, 369.99, 493.88]
  }
]);

// Two separate strikes fall a fourth, using the final note and instrument of the act's arrival.
export const LUMEN_PICKUP_SOUNDS = deepFreeze(CHAPTER_AUDIO_PROFILES.map((profile) => {
  const high = profile.arrival.at(-1) * 2;
  const low = high * 0.75;
  return [
    { type: profile.waveform, from: high, to: high, gain: 0.030, time: 0.052, delay: 0 },
    { type: profile.waveform, from: low, to: low, gain: 0.024, time: 0.12, delay: 0.080 }
  ];
}));

export function ambientChapterCueData(chapterIndex, step, flowScore = 0) {
  if (!Number.isInteger(chapterIndex) || chapterIndex < 0 || chapterIndex >= CHAPTER_AUDIO_PROFILES.length) return null;
  const profile = CHAPTER_AUDIO_PROFILES[chapterIndex];
  const safeStep = Number.isFinite(step) ? Math.max(0, Math.floor(step)) : 0;
  const chord = profile.chords[safeStep % profile.chords.length];
  const lift = Number.isFinite(flowScore) && flowScore > 120 ? 1.5 : 1;
  return {
    duration: profile.duration,
    nextAfter: profile.duration * profile.cadence,
    voices: chord.map((frequency, index) => ({
      type: profile.waveform,
      frequency: frequency * lift,
      offset: index * 0.045,
      gain: profile.gain
    }))
  };
}

export function chapterEntryCueData(chapterIndex, fromChapter = -1) {
  if (!Number.isInteger(chapterIndex) || chapterIndex < 0 || chapterIndex >= CHAPTER_AUDIO_PROFILES.length) return null;
  const profile = CHAPTER_AUDIO_PROFILES[chapterIndex];
  const voices = [];
  const hasSource = Number.isInteger(fromChapter)
    && fromChapter >= 0
    && fromChapter < CHAPTER_AUDIO_PROFILES.length
    && fromChapter !== chapterIndex;
  if (hasSource) {
    const source = CHAPTER_AUDIO_PROFILES[fromChapter];
    const sourceRoot = source.chords.at(-1)[0];
    voices.push({
      type: source.waveform,
      from: sourceRoot,
      to: sourceRoot * 0.75,
      offset: 0,
      gain: 0.014,
      time: 0.28
    });
  }
  profile.arrival.forEach((frequency, index) => {
    voices.push({
      type: profile.waveform,
      from: frequency * 0.84,
      to: frequency,
      offset: (hasSource ? 0.24 : 0) + index * 0.11,
      gain: 0.014 + index * 0.002,
      time: 0.3 + index * 0.04
    });
  });
  return { voices };
}

export function summitCueData() {
  return {
    voices: [
      { type: "sine", from: 246.94, to: 329.63, offset: 0, gain: 0.018, time: 0.42 },
      { type: "triangle", from: 329.63, to: 493.88, offset: 0.13, gain: 0.017, time: 0.5 },
      { type: "sine", from: 440, to: 659.25, offset: 0.28, gain: 0.015, time: 0.58 },
      { type: "sine", from: 659.25, to: 987.77, offset: 0.48, gain: 0.011, time: 0.72 }
    ]
  };
}

export const SOUND_PRESETS = deepFreeze({
  ui: [{ type: "sine", from: 520, to: 740, gain: 0.026, time: 0.08 }],
  jump: [{ type: "triangle", from: 320, to: 520, gain: 0.04, time: 0.11 }],
  wall: [{ type: "square", from: 220, to: 360, gain: 0.034, time: 0.1 }],
  dash: [{ type: "sawtooth", from: 660, to: 280, gain: 0.034, time: 0.09 }],
  spark: [{ type: "triangle", from: 520, to: 920, gain: 0.043, time: 0.14 }],
  wallSpark: [{ type: "triangle", from: 420, to: 760, gain: 0.04, time: 0.13 }, { type: "sine", from: 260, to: 360, gain: 0.018, time: 0.12 }],
  prismSpark: [{ type: "sawtooth", from: 720, to: 1180, gain: 0.038, time: 0.16 }, { type: "triangle", from: 360, to: 520, gain: 0.019, time: 0.15 }],
  lightStep: [{ type: "sine", from: 523, to: 523, gain: 0.036, time: 0.14 },
      { type: "sine", from: 784, to: 784, gain: 0.023, time: 0.22, delay: 0.07 }],
  relay: [{ type: "sine", from: 640, to: 980, gain: 0.042, time: 0.13 }],
  chain: [{ type: "triangle", from: 760, to: 1240, gain: 0.052, time: 0.16 }],
  prism: [{ type: "sawtooth", from: 360, to: 860, gain: 0.045, time: 0.18 }],
  refill: [{ type: "sine", from: 480, to: 720, gain: 0.034, time: 0.12 }],
  spring: [{ type: "triangle", from: 260, to: 620, gain: 0.041, time: 0.13 }],
  wind: [{ type: "sine", from: 210, to: 380, gain: 0.024, time: 0.19 }, { type: "triangle", from: 420, to: 560, gain: 0.012, time: 0.16 }],
  checkpoint: [{ type: "sine", from: 460, to: 760, gain: 0.032, time: 0.15 }, { type: "triangle", from: 690, to: 920, gain: 0.014, time: 0.13 }],
  echo: [{ type: "sine", from: 300, to: 420, gain: 0.03, time: 0.16 }],
  recall: [{ type: "triangle", from: 760, to: 320, gain: 0.04, time: 0.18 }],
  crack: [{ type: "square", from: 460, to: 190, gain: 0.021, time: 0.07 }, { type: "triangle", from: 720, to: 310, gain: 0.012, time: 0.09 }],
  crumble: [{ type: "sawtooth", from: 180, to: 90, gain: 0.035, time: 0.16 }],
  land: [{ type: "triangle", from: 120, to: 90, gain: 0.022, time: 0.08 }],
  death: [{ type: "sawtooth", from: 240, to: 80, gain: 0.048, time: 0.18 }],
  clear: [{ type: "sine", from: 520, to: 880, gain: 0.038, time: 0.15 }, { type: "triangle", from: 780, to: 1120, gain: 0.026, time: 0.18 }]
});
