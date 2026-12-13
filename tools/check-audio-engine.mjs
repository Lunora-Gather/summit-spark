import assert from "node:assert/strict";
import * as cues from "../public/modules/game/audio-cues.mjs";
import { createAudioEngine } from "../public/modules/systems/audio.mjs";

const contexts = [];
const settings = { audioEnabled: false, audioVolume: 0.35 };
const host = { document: { hidden: false }, AudioContext: class {
  state = "running";
  currentTime = 0;
  gains = [];
  notes = [];
  constructor() { contexts.push(this); }
  createGain() {
    const gain = {
      setValueAtTime() {}, exponentialRampToValueAtTime() {},
      setTargetAtTime(value) { this.value = value; },
      cancelAndHoldAtTime() {}, linearRampToValueAtTime(value) { this.value = value; }
    };
    this.gains.push(gain);
    return { gain, connect() {} };
  }
  createOscillator() {
    const note = {
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {}, disconnect() { this.detached = true; },
      addEventListener() {}, start(t) { this.startAt = t; }, stop(t) { this.stopAt = t; }
    };
    this.notes.push(note);
    return note;
  }
  async close() { this.state = "closed"; }
} };
const audio = createAudioEngine(settings, cues, host);
assert.equal(await audio.playAudioTestPattern(), "muted");
assert.equal(settings.audioEnabled, false);
settings.audioEnabled = true;
settings.audioVolume = 0;
assert.equal(await audio.playAudioTestPattern(), "zero");
assert.equal(contexts.length, 0);

settings.audioVolume = 0.35;
audio.playSound("jump");
audio.playSound("jump");
const first = contexts[0];
assert.equal(first.notes.length, 1, "cooldowns must also work at audio time zero");
assert.equal(first.gains[0].value, 0.35);
for (const level of [0.7, 0.8, 0.9, 1]) {
  const previous = first.gains[0].value;
  settings.audioVolume = level;
  audio.syncVolume();
  assert.ok(first.gains[0].value > previous && first.gains[0].value <= 0.7);
}
assert.equal(await audio.playAudioTestPattern(), "playing");
const preview = first.notes.slice(1);
assert.equal(preview.length, 6);
assert.equal(preview[4].startAt, 0.48);
first.currentTime = 0.1;
await audio.playAudioTestPattern();
assert.equal(preview[0].stopAt, 0.11, "ongoing sound gets a short release");
assert.ok(preview.slice(1).every(note => note.detached), "restarting must cancel future notes");
audio.cancelPreview();
assert.ok(first.notes.slice(7).every(note => note.detached));
assert.equal(first.notes[0].detached, undefined, "preview cancellation is scoped");

audio.updateAmbientMusic(true, 1, 0);
const chord = first.notes.slice(-3);
audio.updateAmbientMusic(false, 1, 0);
assert.ok(chord.every(note => note.detached));
audio.playScheduledCue(cues.summitCueData());
audio.silence();
assert.ok(first.notes.slice(-4).every(note => note.detached));
const count = first.notes.length;
host.document.hidden = true;
audio.playSound("jump");
audio.updateAmbientMusic(true, 0, 0);
assert.equal(first.notes.length, count);
host.document.hidden = false;

// Backgrounding or closing settings while resume is pending must invalidate the preview.
const deferred = Promise.withResolvers();
first.state = "interrupted";
first.resume = () => deferred.promise;
const pending = audio.playAudioTestPattern();
audio.playSound("dash");
audio.cancelPreview();
first.state = "running";
deferred.resolve();
assert.equal(await pending, null);
assert.equal(first.notes.length, count);
first.state = "closed";
assert.equal(await audio.playAudioTestPattern(), "playing");
assert.equal(contexts.length, 2);
settings.audioEnabled = false;
audio.syncVolume();
assert.ok(contexts[1].notes.every(note => note.detached));
assert.equal(contexts[1].gains[0].value, 0);
console.log("Audio engine checks passed: mute, volume range, preview cancellation, interruption, context recovery and cooldowns.");
