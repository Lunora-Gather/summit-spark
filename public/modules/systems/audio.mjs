// Audio time owns all note scheduling, including the cancellable settings preview.
export function createAudioEngine(settings, cues, host) {
  let context = null;
  let resuming = null;
  let master = null;
  let ambientBus = null;
  let ambientAudible = false;
  let ambientNextTime = 0;
  let ambientStep = 0;
  let previewId = 0;
  const voices = new Map();
  const soundCooldowns = new Map();
  const local = ["127.0.0.1", "localhost"].includes(host.location?.hostname);

  function volume() {
    // Preserve the existing default and peak while keeping the full slider responsive.
    const level = Math.max(0, Math.min(1, settings.audioVolume));
    return level <= 0.35 ? level : 0.35 + (level - 0.35) * 0.35 / 0.65;
  }

  function stopVoices(group) {
    for (const [osc, voice] of voices) {
      if (group && voice.group !== group) continue;
      voices.delete(osc);
      try {
        const now = context.currentTime;
        if (voice.start < now && context.state === "running" && voice.gain.cancelAndHoldAtTime) {
          // Release an audible waveform over 10 ms to avoid a click.
          voice.gain.cancelAndHoldAtTime(now);
          voice.gain.linearRampToValueAtTime(0, now + 0.01);
          osc.stop(now + 0.01);
        } else {
          osc.stop();
          osc.disconnect();
        }
      } catch {
        try { osc.disconnect(); } catch { /* The context was already detached. */ }
      }
    }
  }

  function cancelPreview() {
    previewId++;
    stopVoices("preview");
  }

  function silence() {
    previewId++;
    stopVoices();
    ambientAudible = false;
    ambientNextTime = 0;
    soundCooldowns.clear();
  }

  function discard() {
    silence();
    try {
      if (context && context.state !== "closed") context.close().catch(() => {});
    } catch { /* Context teardown is best effort. */ }
    context = master = ambientBus = resuming = null;
    ambientStep = 0;
  }

  function ensureContext() {
    if (!settings.audioEnabled || settings.audioVolume <= 0 || host.document?.hidden) return false;
    if (local && host.__summitSmokeAudioUnavailable) return false;
    if (local && host.__summitSmokeAudioContextClosed) {
      host.__summitSmokeAudioContextClosed = false;
      discard();
    }
    if (context?.state === "closed") discard();
    if (context) return true;
    const AudioCtor = host.AudioContext || host.webkitAudioContext;
    if (!AudioCtor) return false;
    try {
      context = new AudioCtor();
      master = context.createGain();
      master.gain.value = volume();
      master.connect(context.destination);
      ambientBus = context.createGain();
      ambientBus.gain.value = 0.0001;
      ambientBus.connect(master);
      return true;
    } catch {
      discard();
      return false;
    }
  }

  function resume() {
    const active = context;
    if (!resuming) {
      resuming = active.resume().catch(() => {}).finally(() => {
        if (active === context) resuming = null;
      });
    }
    return resuming;
  }

  function unlockAudio() {
    if (!ensureContext()) return false;
    if (context.state === "running") return true;
    // Do not queue missed action sounds against a frozen audio clock.
    try { resume(); } catch { discard(); }
    return false;
  }

  function syncVolume() {
    if (!settings.audioEnabled || settings.audioVolume <= 0) silence();
    if (!context || context.state === "closed") return;
    try {
      master.gain.setTargetAtTime(settings.audioEnabled ? volume() : 0, context.currentTime, 0.01);
    } catch {
      discard();
    }
  }

  function schedule(osc, gain, group, start, end) {
    osc.connect(gain);
    gain.connect(group === "ambient" ? ambientBus : master);
    voices.set(osc, { group, start, gain: gain.gain });
    osc.addEventListener("ended", () => voices.delete(osc), { once: true });
    osc.start(start);
    osc.stop(end);
  }

  function resetAmbient(delay = 0) {
    stopVoices("ambient");
    ambientStep = 0;
    ambientNextTime = (context?.currentTime || 0) + delay;
  }

  function updateAmbientMusic(playing, chapter, flowScore) {
    if (!context) return;
    try {
      if (context.state === "closed") return discard();
      const now = context.currentTime;
      const audible = playing && settings.audioEnabled && settings.audioVolume > 0
        && !host.document?.hidden && context.state === "running";
      if (audible !== ambientAudible) {
        ambientBus.gain.setTargetAtTime(audible ? 1 : 0.0001, now, 0.35);
        ambientAudible = audible;
        if (!audible) {
          stopVoices("ambient");
          ambientNextTime = now;
        }
      }
      if (!audible || ambientNextTime > now + 0.6) return;
      const cue = cues.ambientChapterCueData(chapter, ambientStep, flowScore);
      if (!cue) return;
      const start = Math.max(now + 0.05, ambientNextTime);
      for (const voice of cue.voices) playAmbientTone(voice, start + voice.offset, cue.duration);
      ambientStep++;
      ambientNextTime = start + cue.nextAfter;
    } catch {
      discard();
    }
  }

  function playAmbientTone(voice, start, duration) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = voice.type || "sine";
    osc.frequency.setValueAtTime(voice.frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(voice.gain, start + 0.55);
    gain.gain.setValueAtTime(voice.gain, start + duration * 0.68);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    schedule(osc, gain, "ambient", start, start + duration + 0.05);
  }

  function playTone(voice, start, intensity, group) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const duration = voice.time || 0.12;
    const amplitude = Math.max(0, Math.min(1, intensity)) * (voice.gain || 0.04);
    osc.type = voice.type || "sine";
    osc.frequency.setValueAtTime(voice.from || 440, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, voice.to || voice.from || 440), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, amplitude), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    schedule(osc, gain, group, start, start + duration + 0.025);
  }

  function playPreset(notes, start, intensity, group) {
    notes.forEach((voice, index) => {
      playTone(voice, start + (voice.offset ?? voice.delay ?? index * 0.012), intensity, group);
    });
  }

  function playSound(name, intensity = 1, chapter = 0) {
    if (!unlockAudio()) return;
    try {
      const now = context.currentTime;
      const cooldown = name === "wind" ? 0.28
        : name === "land" || name === "crumble" ? 0.08
        : name === "crack" ? 0.06 : name === "ui" ? 0.04 : 0.035;
      const previous = soundCooldowns.get(name);
      if (previous !== undefined && now - previous < cooldown) return;
      soundCooldowns.set(name, now);
      const preset = name === "lumen" ? cues.LUMEN_PICKUP_SOUNDS[chapter] : cues.SOUND_PRESETS[name];
      playPreset(preset || cues.SOUND_PRESETS.ui, now, intensity, "effect");
    } catch {
      discard();
    }
  }

  function playScheduledCue(cue, intensity = 1) {
    if (!cue?.voices || !unlockAudio()) return;
    try {
      playPreset(cue.voices, context.currentTime, intensity, "effect");
    } catch {
      discard();
    }
  }

  async function playAudioTestPattern() {
    cancelPreview();
    if (!settings.audioEnabled) return "muted";
    if (settings.audioVolume <= 0) return "zero";
    if (!ensureContext()) return "unavailable";
    const id = previewId;
    const active = context;
    try {
      if (active.state !== "running") await resume();
    } catch {
      return id === previewId ? "unavailable" : null;
    }
    if (id !== previewId || active !== context || host.document?.hidden) return null;
    if (active.state !== "running") return "unavailable";
    try {
      const start = active.currentTime;
      ["ui", "jump", "dash", "spark", "clear"].forEach((name, index) => {
        playPreset(cues.SOUND_PRESETS[name], start + index * 0.12, index === 4 ? 0.82 : 0.72, "preview");
      });
      return "playing";
    } catch {
      discard();
      return "unavailable";
    }
  }

  return { unlockAudio, playSound, playScheduledCue, updateAmbientMusic, resetAmbient,
    playAudioTestPattern, cancelPreview, syncVolume, silence };
}
