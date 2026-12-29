import type { Notification } from './notifications';

export interface Credentials {
  idInstance: string;
  apiTokenInstance: string;
  apiUrl: string;
}

export const DEFAULT_API_URL = 'https://api.green-api.com';

export class GreenApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'GreenApiError';
  }
}

const STATUS_MESSAGES: Record<number, string> = {
  401: 'Неверный idInstance или apiTokenInstance',
  403: 'Доступ запрещён: проверьте данные и статус инстанса',
  404: 'Инстанс не найден: проверьте idInstance и apiUrl',
  429: 'Слишком много запросов, попробуйте чуть позже',
  466: 'Исчерпан лимит тарифа GREEN-API',
};

type HttpMethod = 'GET' | 'POST' | 'DELETE';

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Часть пути после токена, например `/123` или `?receiveTimeout=5`. */
  suffix?: string;
  signal?: AbortSignal;
}

async function readErrorMessage(response: Response): Promise<string> {
  const known = STATUS_MESSAGES[response.status];
  if (known) return known;
  try {
    const data = (await response.json()) as { message?: unknown };
    if (typeof data.message === 'string') return data.message;
  } catch {
    // Тело ошибки не всегда приходит в JSON.
  }
  return `Ошибка GREEN-API (HTTP ${response.status})`;
}

export function createGreenApi({ idInstance, apiTokenInstance, apiUrl }: Credentials) {
  const base = `${apiUrl.replace(/\/+$/, '')}/waInstance${encodeURIComponent(idInstance)}`;

  async function request<T>(action: string, options: RequestOptions = {}): Promise<T> {
    const { method = 'GET', body, suffix = '', signal } = options;
    let response: Response;
    try {
      response = await fetch(`${base}/${action}/${encodeURIComponent(apiTokenInstance)}${suffix}`, {
        method,
        signal,
        ...(body === undefined
          ? {}
          : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new GreenApiError('Нет связи с GREEN-API: проверьте интернет и apiUrl');
    }
    if (!response.ok) throw new GreenApiError(await readErrorMessage(response), response.status);
    // Когда очередь пуста, receiveNotification отвечает null или пустым телом.
    const text = await response.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  return {
    getState: () => request<{ stateInstance: string }>('getStateInstance'),

    getSettings: () =>
      request<{ webhookUrl?: string; incomingWebhook?: string }>('getSettings'),

    checkAccount: (phoneNumber: string) =>
      request<{ exist: boolean; chatId: string }>('checkAccount', {
        method: 'POST',
        body: { phoneNumber: Number(phoneNumber) },
      }),

    sendMessage: (chatId: string, message: string) =>
      request<{ idMessage: string }>('sendMessage', { method: 'POST', body: { chatId, message } }),

    receiveNotification: (signal: AbortSignal, timeoutSeconds = 20) =>
      request<Notification | null>('receiveNotification', {
        suffix: `?receiveTimeout=${timeoutSeconds}`,
        signal,
      }),

    deleteNotification: (receiptId: number, signal: AbortSignal) =>
      request<{ result: boolean }>('deleteNotification', {
        method: 'DELETE',
        suffix: `/${receiptId}`,
        signal,
      }),
  };
}

export type GreenApi = ReturnType<typeof createGreenApi>;
