import { expect, test } from 'vitest';
import type { ChatEvent } from '../api/notifications';
import { chatsReducer, emptyState, type ChatsAction, type ChatsState } from './chats';

const run = (...actions: ChatsAction[]) => actions.reduce<ChatsState>(chatsReducer, emptyState);
const event = (id: string, outgoing = false, timestamp = 1): ChatsAction => ({
  type: 'event',
  event: { type: 'message', chatId: 'a', message: { id, text: id, outgoing, timestamp } } satisfies ChatEvent,
});
const sending = {
  type: 'sending',
  chatId: 'a',
  message: { id: 'temp', text: 'x', outgoing: true, timestamp: 1, status: 'pending' },
} satisfies ChatsAction;

test('входящее создаёт чат и увеличивает счётчик непрочитанных', () => {
  expect(run(event('1'), event('2')).chats).toMatchObject([{ id: 'a', unread: 2 }]);
});

test('повторное уведомление не дублирует сообщение', () => {
  const [chat] = run(event('1'), event('1')).chats;
  expect(chat).toMatchObject({ unread: 1 });
  expect(chat?.messages).toHaveLength(1);
});

test('открытие чата сбрасывает счётчик, новые сообщения в нём считаются прочитанными', () => {
  expect(run(event('1'), { type: 'open', chatId: 'a' }, event('2')).chats[0]?.unread).toBe(0);
});

test('ответ с меткой той же секунды остаётся ниже отправленного сообщения', () => {
  const sent = { ...sending, message: { ...sending.message, timestamp: 1500 } };
  const state = run({ type: 'open', chatId: 'a' }, sent, event('reply', false, 1000));
  expect(state.chats[0]?.messages.map((m) => m.id)).toEqual(['temp', 'reply']);
});

test('ответ sendMessage подставляет настоящий id', () => {
  const state = run({ type: 'open', chatId: 'a' }, sending, { type: 'sent', chatId: 'a', tempId: 'temp', messageId: 'real' });
  expect(state.chats[0]?.messages).toMatchObject([{ id: 'real', status: 'sent' }]);
});

test('уведомление об отправке раньше ответа sendMessage не создаёт дубль', () => {
  const state = run({ type: 'open', chatId: 'a' }, sending, event('real', true), {
    type: 'sent',
    chatId: 'a',
    tempId: 'temp',
    messageId: 'real',
  });
  expect(state.chats[0]?.messages).toHaveLength(1);
});

test('статус не откатывается назад', () => {
  const status = (value: 'read' | 'delivered'): ChatsAction => ({
    type: 'event',
    event: { type: 'status', chatId: 'a', messageId: '1', status: value },
  });
  expect(run(event('1', true), status('read'), status('delivered')).chats[0]?.messages[0]?.status).toBe('read');
});
