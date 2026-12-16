import { readAgentStream } from '@/server/api';

function bodyOf(text: string) {
  const bytes = new TextEncoder().encode(text);
  let i = 0;
  const reader = {
    read: async () =>
      i === bytes.length ? { done: true } : { done: false, value: bytes.slice(i, ++i) },
    releaseLock: jest.fn(),
  };
  return { getReader: () => reader } as unknown as ReadableStream<Uint8Array>;
}

it('собирает кириллицу через границы HTTP фрагментов и передаёт действия только в конце', async () => {
  const delta = jest.fn();
  const final = {
    session_id: 's',
    reply: { full: 'Привет!', actions: [], candidates: [], display: 'Привет!' },
  };
  const text = [{ delta: 'При' }, { delta: 'вет!' }, final]
    .map((e) => JSON.stringify(e))
    .join('\n');
  expect(await readAgentStream(bodyOf(text), delta)).toEqual(final);
  expect(delta.mock.calls).toEqual([['При'], ['вет!']]);
});

it('не принимает оборванный поток за полный ответ', async () => {
  await expect(readAgentStream(bodyOf('{"delta":"Начало"}\n'), jest.fn())).rejects.toThrow(
    'прерван',
  );
});
