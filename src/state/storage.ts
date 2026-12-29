import type { Credentials } from '../api/greenApi';
import { emptyState, type ChatsState } from './chats';

// Токен даёт полный доступ к аккаунту, поэтому живёт только в пределах вкладки.
const CREDENTIALS_KEY = 'max-chat:credentials';
const chatsKey = (idInstance: string) => `max-chat:chats:${idInstance}`;

function read<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const loadCredentials = () => read<Credentials>(sessionStorage, CREDENTIALS_KEY);

export const saveCredentials = (credentials: Credentials) =>
  sessionStorage.setItem(CREDENTIALS_KEY, JSON.stringify(credentials));

/** Полученные уведомления удаляются из очереди, поэтому переписку храним в браузере. */
export function loadChats(idInstance: string): ChatsState {
  const saved = read<ChatsState>(localStorage, chatsKey(idInstance));
  if (!saved || !Array.isArray(saved.chats)) return emptyState;
  return {
    activeId: null,
    chats: saved.chats.map((chat) => ({
      ...chat,
      // Отправка, прерванная перезагрузкой, уже не завершится.
      messages: chat.messages.map((m) => (m.status === 'pending' ? { ...m, status: 'failed' as const } : m)),
    })),
  };
}

export function saveChats(idInstance: string, state: ChatsState) {
  try {
    localStorage.setItem(chatsKey(idInstance), JSON.stringify(state));
  } catch {
    // Хранилище заполнено или запрещено: чат продолжит работать без истории.
  }
}

export function clearSession(idInstance: string) {
  sessionStorage.removeItem(CREDENTIALS_KEY);
  localStorage.removeItem(chatsKey(idInstance));
}
