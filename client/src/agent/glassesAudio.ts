import { AudioCtrlCmd } from '../ble/protocol/control';
import { useDeviceStore } from '../store/deviceStore';

const steps = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73,
  80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494,
  544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499,
  2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487,
  12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
];
const indexDelta = [-1, -1, -1, -1, 2, 4, 6, 8];

export function decodeAudioFrame(frame: Uint8Array, pcm: DataView, offset: number): void {
  let index = frame[5] ?? 89;
  if (frame.length !== 166 || index > 88) throw new Error('Повреждённый кадр аудио.');
  let predictor = new DataView(frame.buffer, frame.byteOffset).getInt16(3, true);
  for (let sample = 0; sample < 320; sample++) {
    const code = (frame[6 + (sample >> 1)]! >> ((sample & 1) * 4)) & 15;
    const step = steps[index]!;
    let delta = step >> 3;
    if (code & 1) delta += step >> 2;
    if (code & 2) delta += step >> 1;
    if (code & 4) delta += step;
    predictor = Math.max(-32768, Math.min(32767, predictor + (code & 8 ? -delta : delta)));
    index = Math.max(0, Math.min(88, index + indexDelta[code & 7]!));
    pcm.setInt16(offset + sample * 2, predictor, true);
  }
}

export function recordGlasses(signal: AbortSignal) {
  const device = useDeviceStore.getState();
  const api = device.glassesApi;
  const pcm = new ArrayBuffer(420 * 640);
  const view = new DataView(pcm);
  let length = 0;
  let expected: number | undefined;
  let stopping = false;
  let settled = false;
  let resolve!: (value: ArrayBuffer) => void;
  let reject!: (reason: Error) => void;
  const result = new Promise<ArrayBuffer>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });

  function finish(error?: Error) {
    if (settled) return;
    settled = true;
    clearTimeout(deadline);
    signal.removeEventListener('abort', abort);
    removeAudio();
    removeError();
    removeState();
    if (error) {
      if (!stopping) void api.setAudioCtrl(AudioCtrlCmd.STOP).catch(() => undefined);
      reject(error);
    } else {
      resolve(pcm.slice(0, length));
    }
  }

  function abort() {
    finish(new Error('Запись прервана.'));
  }

  function stop() {
    if (stopping || settled) return;
    stopping = true;
    void api
      .setAudioCtrl(AudioCtrlCmd.STOP)
      .catch(() => finish(new Error('Не удалось остановить запись.')));
  }

  const removeAudio = device.onAudio((frame) => {
    if (frame.length !== 166) {
      finish(new Error('Повреждённый кадр аудио.'));
      return;
    }
    const flags = frame[2]!;
    if (expected === undefined && !(flags & 1)) return;
    const seq = frame[0]! | (frame[1]! << 8);
    if (expected !== undefined && (seq !== expected || flags & 1)) {
      finish(new Error('Потеряны кадры аудио.'));
      return;
    }
    try {
      decodeAudioFrame(frame, view, length);
      length += 640;
      expected = (seq + 1) & 0xffff;
      if (flags & 2) finish();
    } catch {
      finish(new Error('Повреждённый кадр аудио.'));
    }
  });
  const removeError = api.onGlassesError((code, detail) => {
    if (code === 1) {
      finish(
        new Error(detail ? `Очки потеряли кадры аудио: ${detail}.` : 'Очки потеряли кадры аудио.'),
      );
    } else if (code === 2) {
      finish(new Error('Для звука нужен Bluetooth MTU ≥ 169. Переподключите очки.'));
    } else if (code === 3) {
      finish(new Error(detail ? `Ошибка микрофона очков (${detail}).` : 'Ошибка микрофона очков.'));
    }
  });
  const removeState = useDeviceStore.subscribe((state) => {
    if (state.mode !== 'ble' || state.bleConnection.state !== 'connected') {
      finish(new Error('Соединение с очками прервано.'));
    }
  });
  const deadline = setTimeout(() => finish(new Error('Очки не завершили запись.')), 9500);
  signal.addEventListener('abort', abort);
  if (signal.aborted) abort();
  else
    void api
      .setAudioCtrl(AudioCtrlCmd.START)
      .catch(() => finish(new Error('Не удалось начать запись.')));
  return { result, stop };
}
