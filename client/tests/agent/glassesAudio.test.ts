import { decodeAudioFrame } from '../../src/agent/glassesAudio';

test('decodes the firmware predictor and low nibble first into PCM16 LE', () => {
  const frame = new Uint8Array(166);
  frame.set([0x18, 0xfc, 0, 0x97], 3);
  const bytes = new ArrayBuffer(640);
  const pcm = new DataView(bytes);
  decodeAudioFrame(frame, pcm, 0);
  expect(pcm.getInt16(0, true)).toBe(-989);
  expect(pcm.getInt16(2, true)).toBe(-995);
  expect([...new Uint8Array(bytes).slice(0, 2)]).toEqual([0x23, 0xfc]);
});

test('rejects invalid frame sizes and ADPCM step indices', () => {
  const pcm = new DataView(new ArrayBuffer(640));
  expect(() => decodeAudioFrame(new Uint8Array(165), pcm, 0)).toThrow();
  const frame = new Uint8Array(166);
  frame[5] = 89;
  expect(() => decodeAudioFrame(frame, pcm, 0)).toThrow();
});
