import { useEffect, useState } from 'react';
import type { GreenApi } from '../api/greenApi';
import { toChatEvent, type ChatEvent } from '../api/notifications';

const MAX_RETRY_DELAY = 30_000;

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
  });

/**
 * Забирает уведомления по одному: receiveNotification → обработка → deleteNotification.
 * Уведомление удаляется только после обработки, поэтому при обрыве связи не теряется.
 * Возвращает текст ошибки, если связь пропала.
 */
export function useNotifications(api: GreenApi, onEvent: (event: ChatEvent) => void): string | null {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function poll() {
      let failures = 0;
      while (!signal.aborted) {
        try {
          const notification = await api.receiveNotification(signal);
          if (signal.aborted) return;
          if (notification) {
            const event = toChatEvent(notification.body);
            if (event) onEvent(event);
            await api.deleteNotification(notification.receiptId, signal);
          }
          failures = 0;
          setError(null);
        } catch (cause) {
          if (signal.aborted) return;
          failures += 1;
          setError(cause instanceof Error ? cause.message : 'Не удалось получить сообщения');
          await wait(Math.min(1000 * 2 ** failures, MAX_RETRY_DELAY), signal);
        }
      }
    }

    void poll();
    return () => controller.abort();
  }, [api, onEvent]);

  return error;
}
