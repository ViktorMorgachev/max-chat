import type { ChatEvent, DeliveryStatus } from '../api/notifications';

export interface Message {
  id: string;
  text: string;
  outgoing: boolean;
  timestamp: number;
  status?: DeliveryStatus;
}

export interface Chat {
  id: string;
  name?: string;
  phone?: string;
  messages: Message[];
  unread: number;
}

export interface ChatsState {
  chats: Chat[];
  activeId: string | null;
}

export type ChatsAction =
  | { type: 'open'; chatId: string; phone?: string }
  | { type: 'close' }
  | { type: 'event'; event: ChatEvent }
  | { type: 'sending'; chatId: string; message: Message }
  | { type: 'sent'; chatId: string; tempId: string; messageId: string }
  | { type: 'sendFailed'; chatId: string; tempId: string };

export const emptyState: ChatsState = { chats: [], activeId: null };

const RANK: Record<DeliveryStatus, number> = { pending: 0, sent: 1, delivered: 2, read: 3, failed: 4 };

function patchChat(state: ChatsState, chatId: string, patch: (chat: Chat) => Chat): ChatsState {
  return { ...state, chats: state.chats.map((chat) => (chat.id === chatId ? patch(chat) : chat)) };
}

function ensureChat(state: ChatsState, chatId: string): ChatsState {
  if (state.chats.some((chat) => chat.id === chatId)) return state;
  return { ...state, chats: [{ id: chatId, messages: [], unread: 0 }, ...state.chats] };
}

/** Статусы приходят не по порядку, поэтому «прочитано» не откатываем к «доставлено». */
function raiseStatus(message: Message, status: DeliveryStatus): Message {
  return RANK[status] > RANK[message.status ?? 'pending'] ? { ...message, status } : message;
}

function applyEvent(state: ChatsState, event: ChatEvent): ChatsState {
  if (event.type === 'status') {
    return patchChat(state, event.chatId, (chat) => ({
      ...chat,
      messages: chat.messages.map((m) => (m.id === event.messageId ? raiseStatus(m, event.status) : m)),
    }));
  }
  const { chatId, chatName, phone, message } = event;
  return patchChat(ensureChat(state, chatId), chatId, (chat) => {
    const known = chat.messages.some((m) => m.id === message.id);
    const unread = !message.outgoing && !known && state.activeId !== chatId;
    return {
      ...chat,
      name: chatName ?? chat.name,
      phone: chat.phone ?? phone,
      unread: chat.unread + (unread ? 1 : 0),
      // Порядок получения, а не время: очередь GREEN-API — FIFO, а её метки округлены
      // до секунд, и сортировка ставила быстрый ответ выше самого вопроса.
      messages: known
        ? chat.messages
        : [...chat.messages, message.outgoing ? { ...message, status: 'sent' as const } : message],
    };
  });
}

export function chatsReducer(state: ChatsState, action: ChatsAction): ChatsState {
  switch (action.type) {
    case 'open':
      return patchChat({ ...ensureChat(state, action.chatId), activeId: action.chatId }, action.chatId, (chat) => ({
        ...chat,
        phone: action.phone ?? chat.phone,
        unread: 0,
      }));
    case 'close':
      return { ...state, activeId: null };
    case 'event':
      return applyEvent(state, action.event);
    case 'sending':
      return patchChat(state, action.chatId, (chat) => ({ ...chat, messages: [...chat.messages, action.message] }));
    case 'sent':
      return patchChat(state, action.chatId, (chat) => {
        // Уведомление об этом сообщении могло прийти раньше ответа sendMessage.
        const duplicate = chat.messages.some((m) => m.id === action.messageId);
        return {
          ...chat,
          messages: duplicate
            ? chat.messages.filter((m) => m.id !== action.tempId)
            : chat.messages.map((m) =>
                m.id === action.tempId ? { ...raiseStatus(m, 'sent'), id: action.messageId } : m,
              ),
        };
      });
    case 'sendFailed':
      return patchChat(state, action.chatId, (chat) => ({
        ...chat,
        messages: chat.messages.map((m) => (m.id === action.tempId ? { ...m, status: 'failed' } : m)),
      }));
  }
}

export function chatTitle(chat: Chat): string {
  return chat.name ?? (chat.phone ? `+${chat.phone}` : `Чат ${chat.id}`);
}

export function lastActivity(chat: Chat): number {
  return chat.messages.at(-1)?.timestamp ?? 0;
}
