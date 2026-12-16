import { createInitialScreenState } from '../../src/emulator/screenState';
import { renderScreen } from '../../src/glasses/screenRender';

function notification(title: string, zoom: number) {
  const notify = { app: 3, prio: 0, ttlS: 5, title, body: 'Привет?' };
  return renderScreen({ kind: 'notify', notify }, createInitialScreenState().nav, new Date(), {
    zoom,
    x: 0,
    y: 0,
  }).data;
}

describe.each([60, 80, 100])('заголовок уведомления при %i%%', (zoom) => {
  it.each([
    ['🌟 Александра Иванова', 'Александра'],
    ['\u2068Маша\u2069 ❤️', 'Маша'],
    ['👩‍💻 Анна', 'Анна'],
    ['𝓐𝓵𝓮𝔁', 'Alex'],
    ['?', 'Сообщение'],
    ['? Александра Иванова', 'Александра'],
    ['🔥', 'Сообщение'],
  ])('отображает %s без подстановочных знаков', (title, expected) => {
    expect(notification(title, zoom)).toEqual(notification(expected, zoom));
  });
});
