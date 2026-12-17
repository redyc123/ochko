import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import {
  GlassesConnection,
  scanForGlasses,
  type ConnectionSnapshot,
  type GlassesBleManager,
  type ScannedGlasses,
  type ScanningBleManager,
} from '../ble/connection';
import { EmulatorDevice } from '../emulator/EmulatorDevice';
import { GlassesApi, type GlassesTransport } from '../glasses/api';
import {
  DEFAULT_DISPLAY_LAYOUT,
  normalizeDisplayLayout,
  type DisplayLayout,
} from '../glasses/displayLayout';
import { FrameCompositor } from '../glasses/frameCompositor';

export type DeviceMode = 'emulator' | 'ble';

export interface BatteryState {
  percent: number;
  mv: number;
  charging: boolean;
}

const STORAGE_KEY_MODE = 'ochko/deviceMode';
const STORAGE_KEY_DISPLAY_LAYOUT = 'ochko/displayLayout';
const STORAGE_KEY_AUTO_CONNECT_DISABLED = 'ochko/autoConnectDisabled';
const STORAGE_KEY_LAST_DEVICE = 'ochko/lastDevice';

const INITIAL_BLE_SNAPSHOT: ConnectionSnapshot = {
  state: 'idle',
  deviceId: null,
  deviceName: null,
  info: null,
  errorMessage: null,
};

/**
 * Единая точка входа для GlassesApi: сама решает, писать ли в эмулятор или в
 * реальное BLE-соединение, в зависимости от текущего режима в сторе.
 * События (кнопка, батарея…) фильтруются по тому же режиму, чтобы эмулятор
 * не «подсказывал» события в сессию с реальными очками и наоборот.
 */
export class DelegatingTransport implements GlassesTransport {
  private bleConnection: GlassesConnection | null = null;
  /** Реальные очки (прошивка v2) рисуют только готовые кадры — их собирает компоновщик. */
  readonly compositor = new FrameCompositor((bytes) => {
    if (!this.bleConnection) return Promise.reject(new Error('нет соединения с очками'));
    return this.bleConnection.writeDisplay(bytes);
  });
  private readonly eventListeners = new Set<Parameters<GlassesTransport['onGlassesEvent']>[0]>();

  constructor(
    private readonly emulator: EmulatorDevice,
    private readonly getMode: () => DeviceMode,
  ) {
    emulator.onGlassesEvent((event) => {
      if (this.getMode() === 'emulator') {
        this.eventListeners.forEach((l) => l(event));
      }
    });
  }

  attachBleConnection(connection: GlassesConnection): void {
    this.bleConnection = connection;
    connection.onGlassesEvent((event) => {
      if (this.getMode() === 'ble') {
        this.eventListeners.forEach((l) => l(event));
      }
    });
  }

  private active(): GlassesTransport {
    if (this.getMode() === 'ble' && this.bleConnection) {
      return this.bleConnection;
    }
    return this.emulator;
  }

  writeDisplay(bytes: Uint8Array): Promise<void> {
    const active = this.active();
    if (active !== this.emulator) {
      // Зеркалим те же байты в эмулятор для превью «тот же рендер, что в
      // эмуляторе» (ТЗ §1.6), даже когда реально пишем в настоящие очки.
      void this.emulator.writeDisplay(bytes);
      return this.compositor.handleDisplayPacket(bytes);
    }
    return active.writeDisplay(bytes);
  }

  writeControl(bytes: Uint8Array): Promise<void> {
    const active = this.active();
    if (active !== this.emulator) {
      void this.emulator.writeControl(bytes);
    }
    return active.writeControl(bytes);
  }

  onGlassesEvent(listener: Parameters<GlassesTransport['onGlassesEvent']>[0]): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }
}

export interface DeviceStoreState {
  mode: DeviceMode;
  displayLayout: DisplayLayout;
  bleConnection: ConnectionSnapshot;
  battery: BatteryState | null;
  lastDeviceId: string | null;
  lastDeviceName: string | null;

  readonly emulator: EmulatorDevice;
  readonly glassesApi: GlassesApi;

  onAudio: (listener: (frame: Uint8Array) => void) => () => void;
  hydrate: () => Promise<void>;
  setBluetoothReady: (ready: boolean) => void;
  restoreConnection: () => Promise<void>;
  setDisplayLayout: (layout: DisplayLayout) => void;
  setMode: (mode: DeviceMode) => void;
  registerBleManager: (manager: GlassesBleManager & ScanningBleManager) => void;
  scan: (onFound: (d: ScannedGlasses) => void, onError?: (message: string) => void) => () => void;
  connect: (deviceId: string, name: string | null) => Promise<void>;
  disconnect: () => Promise<void>;
  forget: () => Promise<void>;
}

export const useDeviceStore = create<DeviceStoreState>((set, get) => {
  const emulator = new EmulatorDevice();
  let scanningManager: ScanningBleManager | null = null;
  let connection: GlassesConnection | null = null;
  let autoConnectDisabled = false;
  let restoring: Promise<void> | null = null;

  let bluetoothReady = true;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retryDelay = 2_000;

  function canRestore() {
    return bluetoothReady && !autoConnectDisabled && get().mode === 'ble' && !!get().lastDeviceId;
  }

  function cancelRetry() {
    clearTimeout(retryTimer);
    retryTimer = undefined;
    retryDelay = 2_000;
  }

  function scheduleRetry() {
    if (!canRestore() || retryTimer !== undefined) return;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      void get().restoreConnection();
    }, retryDelay);
    retryDelay = Math.min(30_000, retryDelay * 2);
  }

  const transport = new DelegatingTransport(emulator, () => get().mode);
  const glassesApi = new GlassesApi(transport);
  glassesApi.onBattery((percent, mv, charging) => set({ battery: { percent, mv, charging } }));

  return {
    mode: 'emulator',
    displayLayout: DEFAULT_DISPLAY_LAYOUT,
    bleConnection: INITIAL_BLE_SNAPSHOT,
    battery: null,
    lastDeviceId: null,
    lastDeviceName: null,
    onAudio: (listener) => connection?.onAudio(listener) ?? (() => {}),
    emulator,
    glassesApi,

    hydrate: async () => {
      const layoutAtStart = get().displayLayout;
      const [mode, lastDeviceJson, displayLayoutJson, disabled] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY_MODE),
        AsyncStorage.getItem(STORAGE_KEY_LAST_DEVICE),
        AsyncStorage.getItem(STORAGE_KEY_DISPLAY_LAYOUT),
        AsyncStorage.getItem(STORAGE_KEY_AUTO_CONNECT_DISABLED),
      ]);
      autoConnectDisabled = disabled === 'true';
      const patch: Partial<DeviceStoreState> = {};
      if (mode === 'ble' || mode === 'emulator') {
        patch.mode = mode;
      }
      if (lastDeviceJson) {
        try {
          const parsed = JSON.parse(lastDeviceJson) as { id: string; name: string | null };
          patch.lastDeviceId = parsed.id;
          patch.lastDeviceName = parsed.name;
        } catch {
          // повреждённая запись — игнорируем, не ломаем запуск приложения
        }
      }
      if (displayLayoutJson && get().displayLayout === layoutAtStart) {
        try {
          patch.displayLayout = normalizeDisplayLayout(JSON.parse(displayLayoutJson));
          void transport.compositor.setDisplayLayout(patch.displayLayout).catch(() => undefined);
        } catch {
          // Повреждённая настройка не блокирует подключение.
        }
      }
      set(patch);
    },

    setBluetoothReady: (ready) => {
      bluetoothReady = ready;
      if (!ready) cancelRetry();
    },

    restoreConnection: () => {
      if (restoring) return restoring;
      const active = connection;
      const { lastDeviceId, lastDeviceName } = get();
      if (!active || !canRestore() || !lastDeviceId) return Promise.resolve();

      restoring = (async () => {
        if (active.getSnapshot().state === 'connecting' || (await active.isConnected())) return;
        if (
          active !== connection ||
          !canRestore() ||
          get().lastDeviceId !== lastDeviceId ||
          active.getSnapshot().state === 'connecting'
        )
          return;
        await active.connect(lastDeviceId, lastDeviceName, 10_000);
      })()
        .catch(() => undefined)
        .finally(() => {
          restoring = null;
        });
      return restoring;
    },

    setDisplayLayout: (value) => {
      const layout = normalizeDisplayLayout(value);
      set({ displayLayout: layout });
      void AsyncStorage.setItem(STORAGE_KEY_DISPLAY_LAYOUT, JSON.stringify(layout)).catch(
        () => undefined,
      );
      void transport.compositor
        .setDisplayLayout(layout)
        .then(() => {
          if (
            get().displayLayout === layout &&
            get().mode === 'ble' &&
            get().bleConnection.state === 'connected'
          ) {
            return glassesApi.wakeDisplay();
          }
        })
        .catch(() => undefined);
    },

    setMode: (mode) => {
      set({ mode });
      if (mode === 'ble') void get().restoreConnection();
      else {
        cancelRetry();
        if (connection?.getSnapshot().state === 'connecting') void connection.disconnect();
      }
      void AsyncStorage.setItem(STORAGE_KEY_MODE, mode);
    },

    registerBleManager: (manager) => {
      cancelRetry();
      scanningManager = manager;
      connection = new GlassesConnection(manager);
      const active = connection;
      connection.onStateChange((snapshot) => {
        if (active !== connection) return;
        if (snapshot.state === 'connecting') {
          clearTimeout(retryTimer);
          retryTimer = undefined;
        }
        if (
          snapshot.state === 'disconnected' ||
          (snapshot.state === 'error' && snapshot.deviceId === get().lastDeviceId)
        ) {
          scheduleRetry();
        }
        if (snapshot.state === 'connected') cancelRetry();
        set({ bleConnection: snapshot });
        if (snapshot.state === 'connected') {
          transport.compositor.start(
            snapshot.info?.caps.localClock
              ? (now, layout) => glassesApi.showLocalClock(now, layout)
              : undefined,
            () => glassesApi.wakeDisplay(),
          );
        } else transport.compositor.stop();
      });
      transport.attachBleConnection(connection);
    },

    scan: (onFound, onError) => {
      if (!scanningManager) {
        onError?.('BLE-менеджер не зарегистрирован — нечем сканировать.');
        return () => {};
      }
      return scanForGlasses(scanningManager, onFound, onError);
    },

    connect: async (deviceId, name) => {
      if (!connection) {
        throw new Error('BLE-менеджер не зарегистрирован — невозможно подключиться.');
      }
      const current = connection.getSnapshot();
      if (current.state === 'connecting') {
        if (current.deviceId === deviceId) return;
        await connection.disconnect();
      }
      cancelRetry();
      await connection.connect(deviceId, name, 30_000);
      autoConnectDisabled = false;
      set({ lastDeviceId: deviceId, lastDeviceName: name });
      await AsyncStorage.removeItem(STORAGE_KEY_AUTO_CONNECT_DISABLED);
      await AsyncStorage.setItem(STORAGE_KEY_LAST_DEVICE, JSON.stringify({ id: deviceId, name }));
    },

    disconnect: async () => {
      autoConnectDisabled = true;
      cancelRetry();
      await Promise.all([
        connection?.disconnect(),
        AsyncStorage.setItem(STORAGE_KEY_AUTO_CONNECT_DISABLED, 'true'),
      ]);
    },

    forget: async () => {
      await get().disconnect();
      set({ lastDeviceId: null, lastDeviceName: null });
      await AsyncStorage.removeItem(STORAGE_KEY_LAST_DEVICE);
    },
  };
});
