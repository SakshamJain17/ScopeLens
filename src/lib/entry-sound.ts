/** A short, non-musical shutter sound, unlocked by the entry button gesture. */
let context: AudioContext | null = null;
let armed = false;

export function armEntrySound(enabled: boolean) {
  armed = false;
  if (!enabled || typeof window === "undefined") return;
  try {
    const Constructor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Constructor) return;
    context ??= new Constructor();
    void context.resume().catch(() => {
      armed = false;
    });
    armed = true;
  } catch {
    /* Sound must never prevent entry. */
  }
}

export function playEntrySound() {
  if (!armed || !context) return;
  armed = false;
  const audio = context;
  void audio
    .resume()
    .then(() => {
      const start = audio.currentTime;
      // Two quiet filtered noise pulses imitate a mechanical aperture.
      for (const [delay, duration, volume, frequency] of [
        [0, 0.045, 0.13, 2300],
        [0.075, 0.09, 0.07, 900],
      ]) {
        const buffer = audio.createBuffer(
          1,
          Math.ceil(audio.sampleRate * duration),
          audio.sampleRate,
        );
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const source = audio.createBufferSource();
        source.buffer = buffer;
        const filter = audio.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = frequency;
        const gain = audio.createGain();
        gain.gain.setValueAtTime(volume, start + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, start + delay + duration);
        source.connect(filter).connect(gain).connect(audio.destination);
        source.start(start + delay);
        source.onended = () => {
          source.disconnect();
          filter.disconnect();
          gain.disconnect();
        };
      }
    })
    .catch(() => {
      /* Browsers may block audio; the workspace still opens. */
    });
}
