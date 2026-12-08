import { requireOptionalNativeModule } from 'expo-modules-core';

interface VoiceBackground {
  begin(): Promise<boolean>;
  end(): Promise<void>;
  addListener(event: 'expired', listener: () => void): { remove(): void };
}

export async function beginVoiceBackground(
  controller: AbortController,
): Promise<() => Promise<void>> {
  const native = requireOptionalNativeModule<VoiceBackground>('VoiceBackground');
  if (!native) return async () => {};
  const subscription = native.addListener('expired', () => controller.abort('background-expired'));
  try {
    if (!(await native.begin())) throw new Error('iPhone не выделил время на голосовой запрос.');
  } catch (error) {
    subscription.remove();
    throw error;
  }
  return async () => {
    subscription.remove();
    await native.end();
  };
}
