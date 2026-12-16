import { NavState } from '@/ble/protocol/display';
import { ButtonKind } from '@/ble/protocol/events';
import { selectActiveContent } from '@/emulator/screenState';
import { ManeuverIcon } from '@/nav/maneuverMap';
import type { Route } from '@/nav/types';
import { agentTurn, ServerError, type ServerAgentResult } from '@/server/api';
import { useAgentStore } from '@/store/agentStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useNavStore } from '@/store/navStore';

jest.mock('@/server/api', () => ({
  ...jest.requireActual('@/server/api'),
  agentTurn: jest.fn(),
}));

const mockedAgentTurn = agentTurn as jest.MockedFunction<typeof agentTurn>;

const ROUTE: Route = {
  shape: [
    { lat: 0, lon: 0 },
    { lat: 0, lon: 0.002 },
  ],
  maneuvers: [
    {
      type: ManeuverIcon.START,
      streetNames: ['Тверская улица'],
      distanceMeters: 200,
      durationSeconds: 180,
      beginShapeIndex: 0,
      endShapeIndex: 1,
    },
  ],
  distanceMeters: 200,
  durationSeconds: 180,
  profile: 'pedestrian',
};

function reply(actions: ServerAgentResult['reply']['actions'] = []): ServerAgentResult {
  return {
    session_id: 'session-1',
    reply: { display: 'Готово', full: 'Готово', candidates: [], actions },
  };
}

const START_ROUTE: ServerAgentResult['reply']['actions'][number] = {
  type: 'start_route',
  destination: {
    displayName: 'Театр, Москва',
    lat: 0,
    lon: 0.002,
    type: 'theatre',
    importance: 0.8,
  },
  route: ROUTE,
};

beforeEach(() => {
  mockedAgentTurn.mockReset();
  useDeviceStore.setState({ mode: 'emulator' });
  useNavStore.setState({
    status: 'idle',
    query: '',
    candidates: [],
    destination: null,
    destinationName: null,
    route: null,
    errorMessage: null,
    currentPosition: { lat: 0, lon: 0 },
    lastFixAtMs: null,
    gpsOk: true,
    simulationEnabled: false,
    simulator: null,
  });
  useAgentStore.getState().resetDialog();
});

describe('agentStore: контекст и результаты действий', () => {
  it.each([[ButtonKind.SHORT], [ButtonKind.DOUBLE, ButtonKind.SHORT]].map((kinds) => ({ kinds })))(
    'закрывает ошибку по кнопке ($kinds)',
    async ({ kinds }) => {
      const { emulator } = useDeviceStore.getState();
      mockedAgentTurn.mockRejectedValueOnce(new ServerError('Потеряны кадры аудио.', 0));
      await useAgentStore.getState().ask('маршрут');
      expect(selectActiveContent(emulator.getScreenState()).kind).toBe('agent_text');

      for (const kind of kinds) emulator.pressButton(kind);

      expect(useAgentStore.getState()).toMatchObject({ status: 'idle', errorMessage: null });
      expect(selectActiveContent(emulator.getScreenState()).kind).toBe('idle');
      expect(mockedAgentTurn).toHaveBeenCalledTimes(1);
    },
  );

  it('показывает подсказку о старте маршрута вместо последнего ответа', async () => {
    const { emulator } = useDeviceStore.getState();
    const screen = () => selectActiveContent(emulator.getScreenState());
    mockedAgentTurn.mockResolvedValueOnce(reply()).mockResolvedValueOnce(reply([START_ROUTE]));
    await useAgentStore.getState().ask('Привет');
    expect(screen().kind).toBe('agent_text');
    await useAgentStore.getState().ask('Отведи в театр');
    expect(screen()).toEqual({ kind: 'nav_state', state: NavState.READY });
    expect(useAgentStore.getState().messages.at(-1)?.text).toBe('Готово');
    emulator.pressButton(ButtonKind.SHORT);
    expect(screen()).toEqual({ kind: 'nav_state', state: NavState.GUIDING });
    useNavStore.getState().stopNavigation();
    expect(screen().kind).toBe('idle');
  });

  it('передаёт подробный маршрут и результат start_route со следующим запросом', async () => {
    mockedAgentTurn.mockResolvedValueOnce(reply([START_ROUTE])).mockResolvedValueOnce(reply());

    await useAgentStore.getState().ask('отведи в театр');
    await useAgentStore.getState().ask('сколько осталось');

    const secondContext = mockedAgentTurn.mock.calls[1]![1].context;
    expect(secondContext.action_results).toEqual([{ type: 'start_route', status: 'applied' }]);
    expect(secondContext.nav_status).toMatchObject({
      status: 'ready',
      destinationName: 'Театр, Москва',
      remainingDistanceMeters: 200,
      remainingDurationSeconds: 180,
      routeProfile: 'pedestrian',
      gpsOk: true,
    });
    expect(mockedAgentTurn).toHaveBeenCalledTimes(2);
  });

  it('не теряет результат действия после сетевой ошибки', async () => {
    mockedAgentTurn
      .mockResolvedValueOnce(reply([START_ROUTE]))
      .mockRejectedValueOnce(new ServerError('Нет сети', 0))
      .mockResolvedValueOnce(reply());

    await useAgentStore.getState().ask('отведи в театр');
    await useAgentStore.getState().ask('повтори');
    await useAgentStore.getState().ask('ещё раз');

    expect(mockedAgentTurn.mock.calls[2]![1].context.action_results).toEqual([
      { type: 'start_route', status: 'applied' },
    ]);
  });
});

it('показывает поток до завершения запроса, листает полный ответ и возвращает часы', async () => {
  jest.useFakeTimers();
  try {
    const { emulator } = useDeviceStore.getState();
    const screen = () => selectActiveContent(emulator.getScreenState());
    useNavStore.getState().stopNavigation();
    const full = 'Первая строка. ' + 'Длинный ответ. '.repeat(7) + 'Конец.';
    mockedAgentTurn.mockImplementationOnce(async (_url, _params, _signal, delta) => {
      delta?.('Первая');
      expect(useAgentStore.getState().partial).toBe('Первая');
      expect(screen()).toEqual({ kind: 'agent_text', text: 'ПЕРВАЯ' });
      delta?.(full.slice('Первая'.length));
      const data = reply();
      data.reply.display = 'Первая…';
      data.reply.full = full;
      return data;
    });
    await useAgentStore.getState().ask('Расскажи');
    expect(useAgentStore.getState().partial).toBe('');
    expect(useAgentStore.getState().messages.at(-1)?.text).toBe(full);
    const pages = [];
    for (let i = 0; i < 8; i++) {
      const current = screen();
      if (current.kind !== 'agent_text') break;
      pages.push(current.text);
      if (current.text.endsWith('КОНЕЦ.')) break;
      await jest.advanceTimersByTimeAsync(5000);
    }
    expect(pages.join(' ').replace(/\n/g, ' ')).toBe(full.toUpperCase());
    await jest.advanceTimersByTimeAsync(15000);
    expect(screen().kind).toBe('idle');
  } finally {
    jest.useRealTimers();
  }
});
