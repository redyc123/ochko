import { create } from 'zustand';
import { recordGlasses } from '../agent/glassesAudio';
import { beginVoiceBackground } from '../agent/voiceBackground';
import { buildAgentNavStatus } from '../agent/context';
import { listenOnce, SpeechError, type ListenHandle } from '../agent/speech';
import { AgentState, ClearLayer } from '../ble/protocol/display';
import { ButtonKind } from '../ble/protocol/events';
import type { GeocodeResult } from '../nav/geocode';
import {
  agentTurn,
  transcribeGlasses,
  DEFAULT_PROXY_URL,
  ServerError,
  type ServerAgentAction,
  type ServerAgentActionResult,
} from '../server/api';
import { useDeviceStore } from './deviceStore';
import { useNavStore } from './navStore';

/** Сколько секунд ответ висит на очках — оценка, не измерено. */
const ANSWER_TTL_S = 15;

export type AgentStatus = 'idle' | 'listening' | 'thinking' | 'awaiting_choice' | 'error';

export interface ChatEntry {
  id: number;
  role: 'user' | 'assistant';
  text: string;
}

export interface AgentStoreState {
  proxyUrl: string;
  status: AgentStatus;
  messages: ChatEntry[];
  /** Промежуточное распознавание речи или формирующийся ответ. */
  partial: string;
  candidates: GeocodeResult[];
  errorMessage: string | null;

  setProxyUrl: (url: string) => void;
  ask: (text: string, signal?: AbortSignal) => Promise<void>;
  /** Нажал — слушаем; нажал ещё раз во время записи — заканчиваем фразу. */
  toggleListening: () => Promise<void>;
  chooseCandidate: (index: number) => Promise<void>;
  resetDialog: () => void;
}

/** Выполнить структурированные действия сервера через navStore. */
function executeActions(actions: ServerAgentAction[]): ServerAgentActionResult[] {
  const nav = useNavStore.getState();
  const results: ServerAgentActionResult[] = [];
  for (const action of actions) {
    try {
      if (action.type === 'start_route') {
        nav.applyServerRoute(action.destination, action.route);
      } else if (action.type === 'stop_navigation') {
        nav.stopNavigation();
      }
      results.push({ type: action.type, status: 'applied' });
    } catch (err) {
      results.push({
        type: action.type,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Неизвестная ошибка клиента',
      });
    }
  }
  return results;
}

export const useAgentStore = create<AgentStoreState>((set, get) => {
  let nextId = 1;
  let listenHandle: ListenHandle | null = null;
  let currentTurn: AbortController | null = null;
  let refreshDeadline: (() => void) | undefined;
  let glassesRequest: AbortController | null = null;
  let stopGlasses: (() => void) | null = null;
  let sessionId: string | null = null;
  let actionResults: ServerAgentActionResult[] = [];

  function glassesApi() {
    return useDeviceStore.getState().glassesApi;
  }

  function finishAfterPages(end?: () => Promise<void>) {
    if (!end) return;
    const pending = glassesApi().pendingAnswer();
    void (pending ? pending.then(end) : end()).catch(() => undefined);
  }

  function push(role: ChatEntry['role'], text: string) {
    set({ messages: [...get().messages, { id: nextId++, role, text }] });
  }

  function fail(message: string) {
    set({ status: 'error', errorMessage: message, partial: '' });
    void Promise.allSettled([
      glassesApi().showAgentState(AgentState.ERROR),
      glassesApi().showText(ANSWER_TTL_S, message),
    ]);
  }

  // Двойное нажатие на очках — спросить голосом; wake word — тоже.
  glassesApi().onButton((kind) => {
    if ((kind === ButtonKind.SHORT || kind === ButtonKind.DOUBLE) && get().status === 'error') {
      set({
        status: get().candidates.length ? 'awaiting_choice' : 'idle',
        errorMessage: null,
      });
      void glassesApi()
        .clear(ClearLayer.AGENT)
        .catch(() => undefined);
      return;
    }
    if (kind !== ButtonKind.DOUBLE) return;
    if (useDeviceStore.getState().mode === 'ble') void askFromGlasses();
    else void get().toggleListening();
  });
  glassesApi().onWakeword(() => {
    if (!listenHandle) void get().toggleListening();
  });

  async function askFromGlasses() {
    if (glassesRequest) {
      stopGlasses?.();
      return;
    }
    if (get().status === 'thinking' || get().status === 'listening') return;
    const connection = useDeviceStore.getState().bleConnection;
    if (connection.state !== 'connected' || !connection.info?.caps.audio) {
      fail('Микрофон очков недоступен.');
      return;
    }
    const controller = new AbortController();
    glassesRequest = controller;
    let endBackground: (() => Promise<void>) | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    set({ status: 'listening', partial: '', errorMessage: null });
    void glassesApi().showAgentState(AgentState.LISTENING);
    try {
      endBackground = await beginVoiceBackground(controller);
      const recording = recordGlasses(controller.signal);
      stopGlasses = recording.stop;
      const pcm = await recording.result;
      stopGlasses = null;
      void glassesApi()
        .showText(0, 'Распознаю…')
        .catch(() => undefined);
      refreshDeadline = () => {
        clearTimeout(deadline);
        deadline = setTimeout(() => controller.abort('server-timeout'), 30000);
      };
      refreshDeadline();
      const text = await transcribeGlasses(get().proxyUrl, pcm, controller.signal);
      if (controller.signal.aborted) throw new Error('Голосовой запрос прерван.');
      refreshDeadline();
      if (text) await get().ask(text, controller.signal);
      else {
        set({ status: get().candidates.length ? 'awaiting_choice' : 'idle' });
        void glassesApi().clear(ClearLayer.AGENT);
      }
    } catch (error) {
      if (glassesRequest === controller && controller.signal.reason !== 'reset') {
        if (controller.signal.reason === 'background-expired') {
          fail('iPhone остановил запрос в фоне. Повторите с открытым приложением.');
        } else if (controller.signal.reason === 'server-timeout') {
          fail('Сервер не ответил за 30 секунд. Повторите запрос.');
        } else if (error instanceof TypeError) {
          fail('Нет связи с сервером голосовых запросов.');
        } else {
          fail(error instanceof Error ? error.message : 'Не удалось обработать звук с очков.');
        }
      }
    } finally {
      clearTimeout(deadline);
      refreshDeadline = undefined;
      finishAfterPages(endBackground);
      if (glassesRequest === controller) glassesRequest = null;
      stopGlasses = null;
    }
  }

  // Вариант выбрали на экране навигации — агенту больше не нужно переспрашивать.
  useNavStore.subscribe((state, prev) => {
    if (prev.status === 'choosing' && state.status !== 'choosing' && get().candidates.length) {
      set({ candidates: [], status: get().status === 'awaiting_choice' ? 'idle' : get().status });
    }
  });

  return {
    proxyUrl: DEFAULT_PROXY_URL,
    status: 'idle',
    messages: [],
    partial: '',
    candidates: [],
    errorMessage: null,

    setProxyUrl: (url) => {
      // Смена сервера — новый диалог (новая сессия на новом адресе).
      sessionId = null;
      actionResults = [];
      set({ proxyUrl: url });
    },

    ask: async (text, signal) => {
      const question = text.trim();
      if (!question || get().status === 'thinking') return;
      push('user', question);
      set({ status: 'thinking', errorMessage: null, partial: '' });
      void glassesApi()
        .showAgentState(AgentState.THINKING)
        .catch(() => undefined);
      const controller = signal ? undefined : new AbortController();
      currentTurn = controller ?? null;
      let endBackground: (() => Promise<void>) | undefined;
      try {
        const device = useDeviceStore.getState();
        if (controller && device.mode === 'ble' && device.bleConnection.state === 'connected') {
          endBackground = await beginVoiceBackground(controller).catch(() => undefined);
        }
        const requestSignal = signal ?? controller?.signal;
        if (requestSignal?.aborted) return;
        const connected = device.mode === 'ble' && device.bleConnection.state === 'connected';
        const playback = glassesApi().beginAnswer(device.displayLayout, ANSWER_TTL_S, connected);
        let streamed = '';
        const nav = useNavStore.getState();
        const sentActionResults = actionResults;
        const result = await agentTurn(
          get().proxyUrl,
          {
            session_id: sessionId,
            user_text: question,
            context: {
              position: nav.currentPosition,
              nav_status: buildAgentNavStatus(nav),
              action_results: sentActionResults,
            },
          },
          requestSignal,
          (delta) => {
            if (requestSignal?.aborted) return;
            if (signal && signal === glassesRequest?.signal) refreshDeadline?.();
            streamed += delta;
            set({ partial: streamed });
            void playback.update(streamed);
          },
        );
        if (requestSignal?.aborted) throw new Error('Голосовой запрос прерван.');
        actionResults = actionResults.slice(sentActionResults.length);
        sessionId = result.session_id;
        const reply = result.reply;
        set({ partial: '' });
        push('assistant', reply.full);
        const awaiting = reply.candidates.length > 0;
        // Клиент исполняет маршрут/остановку, которые решил сервер-агент.
        const applied = executeActions(reply.actions);
        actionResults.push(...applied);
        const routeReady = applied.some(
          (action) => action.type === 'start_route' && action.status === 'applied',
        );
        // READY отменяет показ текста, чтобы не перекрывать подсказку запуска маршрута.
        if (routeReady) {
          if (connected)
            await glassesApi()
              .wakeDisplay()
              .catch(() => undefined);
        } else {
          await playback.update(reply.full || reply.display, true);
        }
        finishAfterPages(endBackground);
        endBackground = undefined;
        if (requestSignal?.aborted) return;
        set({
          status: awaiting ? 'awaiting_choice' : 'idle',
          candidates: reply.candidates,
        });
      } catch (err) {
        if (controller?.signal.reason === 'reset') return;
        if (signal?.aborted) throw err;
        if (controller?.signal.aborted) {
          fail('iPhone остановил запрос в фоне. Повторите с открытым приложением.');
        } else {
          fail(err instanceof ServerError ? err.message : 'Ошибка агента.');
        }
      } finally {
        if (currentTurn === controller) currentTurn = null;
        await endBackground?.().catch(() => undefined);
      }
    },

    toggleListening: async () => {
      if (glassesRequest) return;
      if (listenHandle) {
        listenHandle.stop();
        return;
      }
      if (get().status === 'thinking' || get().status === 'listening') return;
      set({ status: 'listening', partial: '', errorMessage: null });
      void glassesApi().showAgentState(AgentState.LISTENING);
      try {
        listenHandle = await listenOnce((partial) => set({ partial }));
        const text = await listenHandle.result;
        listenHandle = null;
        if (!text) {
          set({ status: get().candidates.length ? 'awaiting_choice' : 'idle', partial: '' });
          void glassesApi().showAgentState(AgentState.NONE);
          void glassesApi().clear(ClearLayer.AGENT);
          return;
        }
        await get().ask(text);
      } catch (err) {
        listenHandle = null;
        fail(err instanceof SpeechError ? err.message : 'Микрофон недоступен.');
      }
    },

    chooseCandidate: async (index) => {
      // Сервер сам трактует «2» как выбор кандидата (несёт свой pending).
      await get().ask(String(index + 1));
    },

    resetDialog: () => {
      currentTurn?.abort('reset');
      glassesRequest?.abort('reset');
      listenHandle?.abort();
      listenHandle = null;
      sessionId = null;
      actionResults = [];
      set({ messages: [], status: 'idle', candidates: [], partial: '', errorMessage: null });
      void glassesApi().clear(ClearLayer.AGENT);
    },
  };
});
