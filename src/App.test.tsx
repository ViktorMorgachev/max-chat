import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App';

function fakeGreenApi({ state = 'authorized', accountExists = true, timeouts = 0 } = {}) {
  const queue: { receiptId: number; body: unknown }[] = [];
  const calls: { action: string; body: unknown }[] = [];
  const json = (data: unknown) => new Response(JSON.stringify(data));

  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const [, action = '', suffix = ''] = /waInstance1101\/(\w+)\/token(.*)$/.exec(url) ?? [];
    calls.push({ action, body: init.body ? JSON.parse(String(init.body)) : undefined });
    switch (action) {
      case 'getStateInstance':
        return json({ stateInstance: state });
      case 'getSettings':
        return json({ webhookUrl: '', incomingWebhook: 'yes' });
      case 'checkAccount':
        return json({ exist: accountExists, chatId: accountExists ? '555' : '' });
      case 'sendMessage':
        return json({ idMessage: 'out-1' });
      case 'receiveNotification':
        await new Promise((resolve) => setTimeout(resolve, 10));
        if (timeouts-- > 0) return new Response('', { status: 408 });
        return json(queue[0] ?? null);
      case 'deleteNotification':
        queue.splice(queue.findIndex((n) => `/${n.receiptId}` === suffix), 1);
        return json({ result: true });
      default:
        return new Response('', { status: 404 });
    }
  });
  return { queue, calls };
}

async function login() {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText('idInstance'), '1101');
  await user.type(screen.getByLabelText('apiTokenInstance'), 'token');
  await user.click(screen.getByRole('button', { name: 'Войти' }));
  return user;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('вход, новый чат, отправка и ответ собеседника', async () => {
  const api = fakeGreenApi();
  const user = await login();

  await user.type(await screen.findByLabelText('Номер телефона получателя'), '+7 999 123-45-67');
  await user.click(screen.getByRole('button', { name: 'Создать' }));
  await user.type(await screen.findByLabelText('Сообщение'), 'Привет!{Enter}');

  const log = screen.getByRole('log');
  expect(await within(log).findByText('Привет!')).toBeTruthy();
  expect(await within(log).findByLabelText('Отправлено')).toBeTruthy();
  expect(api.calls).toContainEqual({ action: 'sendMessage', body: { chatId: '555', message: 'Привет!' } });

  api.queue.push({
    receiptId: 7,
    body: {
      typeWebhook: 'incomingMessageReceived',
      timestamp: Date.now() / 1000,
      idMessage: 'in-1',
      senderData: { chatId: '555', senderName: 'Анна' },
      messageData: { typeMessage: 'textMessage', textMessageData: { textMessage: 'И тебе привет' } },
    },
  });
  expect(await within(log).findByText('И тебе привет')).toBeTruthy();
  await waitFor(() => expect(api.queue).toHaveLength(0));
});

test('неавторизованный инстанс не пускает в чат', async () => {
  fakeGreenApi({ state: 'notAuthorized' });
  await login();
  expect((await screen.findByRole('alert')).textContent).toContain('не авторизован');
});

test('номер без MAX показывает ошибку', async () => {
  fakeGreenApi({ accountExists: false });
  const user = await login();
  await user.type(await screen.findByLabelText('Номер телефона получателя'), '89991234567');
  await user.click(screen.getByRole('button', { name: 'Создать' }));
  expect((await screen.findByRole('alert')).textContent).toContain('нет аккаунта MAX');
});

test('таймаут 408 не показывается как ошибка, опрос продолжается', async () => {
  const api = fakeGreenApi({ timeouts: 1 });
  await login();
  await waitFor(() => expect(api.calls.filter((c) => c.action === 'receiveNotification').length).toBeGreaterThan(2), {
    timeout: 3000,
  });
  expect(screen.queryByRole('status')).toBeNull();
});
