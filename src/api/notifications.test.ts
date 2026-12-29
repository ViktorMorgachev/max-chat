import { expect, test } from 'vitest';
import { toChatEvent } from './notifications';

const incoming = {
  typeWebhook: 'incomingMessageReceived',
  timestamp: 1588091580,
  idMessage: 'm1',
  senderData: { chatId: '10000000', senderName: 'Анна', senderPhoneNumber: 79991112233 },
  messageData: { typeMessage: 'textMessage', textMessageData: { textMessage: 'Привет' } },
};

test('входящий текст', () => {
  expect(toChatEvent(incoming)).toEqual({
    type: 'message',
    chatId: '10000000',
    chatName: 'Анна',
    phone: '79991112233',
    message: { id: 'm1', text: 'Привет', outgoing: false, timestamp: 1588091580000 },
  });
});

test('текст со ссылкой и цитатой лежит в extendedTextMessageData', () => {
  const messageData = { typeMessage: 'extendedTextMessage', extendedTextMessageData: { text: 'https://a.ru' } };
  expect(toChatEvent({ ...incoming, messageData })).toMatchObject({ message: { text: 'https://a.ru' } });
});

test('сообщение с телефона владельца считается исходящим, его имя не становится именем чата', () => {
  expect(toChatEvent({ ...incoming, typeWebhook: 'outgoingMessageReceived' })).toMatchObject({
    chatName: undefined,
    phone: undefined,
    message: { outgoing: true },
  });
});

test('статус доставки', () => {
  expect(
    toChatEvent({ typeWebhook: 'outgoingMessageStatus', chatId: '1', idMessage: 'm2', status: 'read' }),
  ).toEqual({ type: 'status', chatId: '1', messageId: 'm2', status: 'read' });
});

test('картинки и служебные уведомления пропускаются', () => {
  expect(toChatEvent({ ...incoming, messageData: { typeMessage: 'imageMessage' } })).toBeNull();
  expect(toChatEvent({ typeWebhook: 'stateInstanceChanged' })).toBeNull();
});
