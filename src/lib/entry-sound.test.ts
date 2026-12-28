import { afterEach, describe, expect, it, vi } from "vitest";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});
function fakeAudio() {
  const source = {
    connect: vi.fn(),
    start: vi.fn(),
    disconnect: vi.fn(),
    buffer: null,
    onended: null,
  };
  const gain = {
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  const filter = {
    type: "",
    frequency: { value: 0 },
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  source.connect.mockReturnValue(filter);
  filter.connect.mockReturnValue(gain);
  const audio = {
    resume: vi.fn().mockResolvedValue(undefined),
    currentTime: 0,
    sampleRate: 48000,
    destination: {},
    createBuffer: vi
      .fn()
      .mockReturnValue({ getChannelData: () => new Float32Array(4320) }),
    createBufferSource: vi.fn().mockReturnValue(source),
    createBiquadFilter: vi.fn().mockReturnValue(filter),
    createGain: vi.fn().mockReturnValue(gain),
  };
  const Constructor = vi.fn(function () {
    return audio;
  });
  vi.stubGlobal("window", { AudioContext: Constructor });
  return { audio, Constructor };
}
describe("dashboard entry sound", () => {
  it("plays only once after a user has armed the entry", async () => {
    const { audio } = fakeAudio();
    const { armEntrySound, playEntrySound } = await import("./entry-sound");
    playEntrySound();
    expect(audio.createBufferSource).not.toHaveBeenCalled();
    armEntrySound(true);
    playEntrySound();
    await Promise.resolve();
    expect(audio.createBufferSource).toHaveBeenCalledTimes(2);
    playEntrySound();
    await Promise.resolve();
    expect(audio.createBufferSource).toHaveBeenCalledTimes(2);
  });
  it("does not initialize or play audio when muted", async () => {
    const { Constructor, audio } = fakeAudio();
    const { armEntrySound, playEntrySound } = await import("./entry-sound");
    armEntrySound(false);
    playEntrySound();
    await Promise.resolve();
    expect(Constructor).not.toHaveBeenCalled();
    expect(audio.createBufferSource).not.toHaveBeenCalled();
  });
  it("tolerates missing browser audio support", async () => {
    vi.stubGlobal("window", {});
    const { armEntrySound, playEntrySound } = await import("./entry-sound");
    expect(() => {
      armEntrySound(true);
      playEntrySound();
    }).not.toThrow();
  });
});
