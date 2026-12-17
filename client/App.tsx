import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import type { BleManager as NativeBleManager } from 'react-native-ble-plx';
import { startPhoneNotifications } from './src/notifications/phoneNotifications';
import { RootNavigator } from './src/screens/RootNavigator';
import { useDeviceStore } from './src/store/deviceStore';

/**
 * BleManager — нативный модуль, которого нет в Expo Go и в web-сборке.
 * Создаём его лениво и без шума: если модуль не слинкован (запуск без
 * dev client/prebuild), приложение остаётся на эмуляторе очков, что и
 * задумано для разработки без прошивки под рукой.
 */
function tryRegisterBleManager(): NativeBleManager | undefined {
  if (Platform.OS === 'web') return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { BleManager } = require('react-native-ble-plx') as typeof import('react-native-ble-plx');
    const manager = new BleManager();
    useDeviceStore.getState().registerBleManager(manager);
    return manager;
  } catch (err) {
    console.warn(
      'BLE недоступен (нужен dev client/prebuild) — работаем через эмулятор очков.',
      err,
    );
  }
}

export default function App(): React.JSX.Element {
  useEffect(() => {
    const manager = tryRegisterBleManager();
    const store = useDeviceStore.getState();
    const hydrated = store.hydrate();
    let disposed = false;
    const restore = async () => {
      await hydrated;
      const ready = (await manager?.state()) === 'PoweredOn';
      if (disposed) return;
      store.setBluetoothReady(ready);
      if (ready) await store.restoreConnection();
    };
    const tryRestore = () => void restore().catch(() => undefined);
    const bluetooth = manager?.onStateChange((state) => {
      if (state === 'PoweredOn') tryRestore();
      else store.setBluetoothReady(false);
    }, true);
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') tryRestore();
    });
    tryRestore();
    const stopNotifications = startPhoneNotifications(store.glassesApi);
    return () => {
      disposed = true;
      store.setBluetoothReady(false);
      bluetooth?.remove();
      foreground.remove();
      stopNotifications();
    };
  }, []);

  return (
    <>
      <RootNavigator />
      <StatusBar style="dark" />
    </>
  );
}
