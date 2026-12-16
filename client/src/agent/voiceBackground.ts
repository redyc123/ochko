import { requireOptionalNativeModule } from 'expo-modules-core';

interface VoiceBackground {
  begin(): Promise<boolean>;
  end(): Promise<void>;
  addListener(event: 'expired', listener: () => void): { remove(): void };
}

// Нативный модуль держит одну задачу. Позднее окончание показа старого
// ответа не должно завершить уже начавшуюся новую запись.
let activeController: AbortController | undefined;

export async function beginVoiceBackground(
  controller: AbortController,
): Promise<() => Promise<void>> {
  const native = requireOptionalNativeModule<VoiceBackground>('VoiceBackground');
  if (!native) return async () => {};
  activeController = controller;
  const subscription = native.addListener('expired', () => {
    if (activeController === controller) controller.abort('background-expired');
  });
  try {
    if (!(await native.begin())) throw new Error('iPhone не выделил время на голосовой запрос.');
  } catch (error) {
    subscription.remove();
    throw error;
  }
  return async () => {
    subscription.remove();
    if (activeController !== controller) return;
    activeController = undefined;
    await native.end();
  };
}
