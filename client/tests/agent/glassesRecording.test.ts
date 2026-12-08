import { recordGlasses } from '../../src/agent/glassesAudio';
import { useDeviceStore } from '../../src/store/deviceStore';

jest.mock('../../src/store/deviceStore', () => ({
  useDeviceStore: { getState: jest.fn(), subscribe: jest.fn() },
}));

const deviceStore = jest.mocked(useDeviceStore);
const setAudioCtrl = jest.fn(async (_command: number) => {});
let emitFrame: (frame: Uint8Array) => void;

function frame(seq: number, flags: number) {
  const bytes = new Uint8Array(166);
  bytes.set([seq & 255, seq >> 8, flags]);
  emitFrame(bytes);
}

beforeEach(() => {
  jest.useFakeTimers();
  setAudioCtrl.mockClear();
  deviceStore.getState.mockReturnValue({
    glassesApi: { setAudioCtrl, onGlassesError: () => jest.fn() },
    onAudio: (listener: typeof emitFrame) => {
      emitFrame = listener;
      return jest.fn();
    },
  } as unknown as ReturnType<typeof useDeviceStore.getState>);
  deviceStore.subscribe.mockReturnValue(jest.fn());
});
afterEach(() => jest.useRealTimers());

test('stops once and collects the final frame across sequence rollover', async () => {
  const recording = recordGlasses(new AbortController().signal);
  frame(65535, 1);
  recording.stop();
  recording.stop();
  frame(0, 2);
  expect((await recording.result).byteLength).toBe(1280);
  expect(setAudioCtrl.mock.calls).toEqual([[1], [0]]);
});

test('rejects a gap and stops the microphone', async () => {
  const recording = recordGlasses(new AbortController().signal);
  frame(1, 1);
  frame(3, 2);
  await expect(recording.result).rejects.toThrow('Потеряны кадры');
  expect(setAudioCtrl.mock.calls).toEqual([[1], [0]]);
});

test('times out when the firmware never finishes', async () => {
  const recording = recordGlasses(new AbortController().signal);
  jest.advanceTimersByTime(9500);
  await expect(recording.result).rejects.toThrow('Очки не завершили запись');
  expect(setAudioCtrl.mock.calls).toEqual([[1], [0]]);
});

test('cancels recording when iOS background time expires', async () => {
  const controller = new AbortController();
  const recording = recordGlasses(controller.signal);
  frame(1, 1);
  controller.abort();
  await expect(recording.result).rejects.toThrow('Запись прервана');
  expect(setAudioCtrl.mock.calls).toEqual([[1], [0]]);
});
