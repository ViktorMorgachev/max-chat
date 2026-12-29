export interface Notification {
  receiptId: number;
  body: NotificationBody;
}

export interface NotificationBody {
  typeWebhook: string;
  timestamp?: number;
  idMessage?: string;
  /** Есть только у outgoingMessageStatus. */
  chatId?: string;
  status?: string;
  senderData?: {
    chatId: string;
    chatName?: string;
    senderName?: string;
    senderContactName?: string;
    senderPhoneNumber?: number;
  };
  messageData?: {
    typeMessage: string;
    textMessageData?: { textMessage?: string };
    extendedTextMessageData?: { text?: string };
  };
}

export type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';

export type ChatEvent =
  | {
      type: 'message';
      chatId: string;
      chatName?: string;
      phone?: string;
      message: { id: string; text: string; outgoing: boolean; timestamp: number };
    }
  | { type: 'status'; chatId: string; messageId: string; status: DeliveryStatus };

const STATUSES: Record<string, DeliveryStatus> = {
  sent: 'sent',
  delivered: 'delivered',
  read: 'read',
  failed: 'failed',
  noAccount: 'failed',
};

const OUTGOING = new Set(['outgoingMessageReceived', 'outgoingAPIMessageReceived']);

/** Переводит уведомление GREEN-API в событие чата. Всё, кроме текста и статусов, даёт null. */
export function toChatEvent(body: NotificationBody): ChatEvent | null {
  if (body.typeWebhook === 'outgoingMessageStatus') {
    const status = STATUSES[body.status ?? ''];
    if (!status || !body.chatId || !body.idMessage) return null;
    return { type: 'status', chatId: String(body.chatId), messageId: body.idMessage, status };
  }

  const outgoing = OUTGOING.has(body.typeWebhook);
  if (!outgoing && body.typeWebhook !== 'incomingMessageReceived') return null;

  const { senderData, messageData, idMessage } = body;
  const text = messageData?.textMessageData?.textMessage ?? messageData?.extendedTextMessageData?.text;
  if (!senderData?.chatId || !idMessage || !text) return null;

  return {
    type: 'message',
    chatId: String(senderData.chatId),
    chatName: senderData.chatName || (outgoing ? undefined : senderData.senderContactName || senderData.senderName) || undefined,
    // В исходящих уведомлениях номер принадлежит владельцу инстанса.
    phone: !outgoing && senderData.senderPhoneNumber ? String(senderData.senderPhoneNumber) : undefined,
    message: { id: idMessage, text, outgoing, timestamp: (body.timestamp ?? Date.now() / 1000) * 1000 },
  };
}
