import { mouthOpenness, onSpokenWord, pushPcmFrames, resetLipSync, startTextTimeline } from '../lipSync';

const tone = (amplitude: number, n = 1024) =>
  Array.from({ length: n }, (_, i) => amplitude * Math.sin((i / n) * Math.PI * 40));

describe('lipSync', () => {
  let now = 1_000_000;
  beforeEach(() => {
    now = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    resetLipSync();
  });
  afterEach(() => jest.restoreAllMocks());

  it('opens wide on loud speech and closes on silence', () => {
    pushPcmFrames(tone(0.5));
    expect(mouthOpenness(now)).toBeGreaterThan(0.8);
    pushPcmFrames(tone(0.0005));
    expect(mouthOpenness(now)).toBe(0);
  });

  it('opens partially for quieter syllables relative to the loudest one', () => {
    pushPcmFrames(tone(0.5));
    pushPcmFrames(tone(0.25));
    const open = mouthOpenness(now);
    expect(open).toBeGreaterThan(0.1);
    expect(open).toBeLessThan(0.8);
  });

  it('closes between words when the level dips well below the peak', () => {
    pushPcmFrames(tone(0.5));
    pushPcmFrames(tone(0.05));
    expect(mouthOpenness(now)).toBe(0);
  });

  it('falls back to the text timeline when audio levels go stale', () => {
    startTextTimeline('Hello mama');
    pushPcmFrames(tone(0.0005));
    expect(mouthOpenness(now)).toBe(0);
    expect(mouthOpenness(now + 300)).toBeGreaterThan(0);
  });

  it('re-anchors on spoken word boundaries', () => {
    startTextTimeline('one two three four five six seven');
    now += 5000;
    expect(mouthOpenness(now)).toBe(0);
    onSpokenWord('water');
    expect(mouthOpenness(now)).toBeGreaterThan(0.5);
  });

  it('closes the mouth after the timeline ends and after reset', () => {
    startTextTimeline('Yes.');
    expect(mouthOpenness(now)).toBeGreaterThan(0);
    now += 5000;
    expect(mouthOpenness(now)).toBe(0);
    pushPcmFrames(tone(0.5));
    resetLipSync();
    expect(mouthOpenness(now)).toBe(0);
  });
});
