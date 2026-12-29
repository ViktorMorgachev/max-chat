import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { createGreenApi, type Credentials } from '../api/greenApi';
import type { ChatEvent } from '../api/notifications';
import { useNotifications } from '../hooks/useNotifications';
import { chatsReducer } from '../state/chats';
import { loadChats, saveChats } from '../state/storage';
import { ChatWindow } from './ChatWindow';
import { Sidebar } from './Sidebar';

interface Props {
  credentials: Credentials;
  onLogout: () => void;
}

export function Messenger({ credentials, onLogout }: Props) {
  const api = useMemo(() => createGreenApi(credentials), [credentials]);
  const [state, dispatch] = useReducer(chatsReducer, credentials.idInstance, loadChats);
  const [settingsWarning, setSettingsWarning] = useState<string | null>(null);

  const onEvent = useCallback((event: ChatEvent) => dispatch({ type: 'event', event }), []);
  const connectionError = useNotifications(api, onEvent);

  useEffect(() => saveChats(credentials.idInstance, state), [credentials.idInstance, state]);

  useEffect(() => {
    let ignore = false;
    api
      .getSettings()
      .then((settings) => {
        if (ignore) return;
        if (settings.webhookUrl) {
          setSettingsWarning('В настройках инстанса задан webhookUrl. Очистите его, иначе ответы не придут.');
        } else if (settings.incomingWebhook === 'no') {
          setSettingsWarning('В настройках инстанса выключены уведомления о входящих сообщениях. Включите их, чтобы видеть ответы.');
        }
      })
      .catch(() => {
        // Проверка вспомогательная: о проблемах со связью сообщит опрос уведомлений.
      });
    return () => {
      ignore = true;
    };
  }, [api]);

  async function createChat(phone: string) {
    // Ответы приходят с внутренним chatId MAX, поэтому сразу узнаём его по номеру.
    const { exist, chatId } = await api.checkAccount(phone);
    if (!exist || !chatId) throw new Error('У этого номера нет аккаунта MAX');
    dispatch({ type: 'open', chatId: String(chatId), phone });
  }

  async function send(chatId: string, text: string) {
    const tempId = crypto.randomUUID();
    dispatch({
      type: 'sending',
      chatId,
      message: { id: tempId, text, outgoing: true, timestamp: Date.now(), status: 'pending' },
    });
    try {
      const { idMessage } = await api.sendMessage(chatId, text);
      dispatch({ type: 'sent', chatId, tempId, messageId: idMessage });
    } catch {
      dispatch({ type: 'sendFailed', chatId, tempId });
    }
  }

  const active = state.chats.find((chat) => chat.id === state.activeId);
  const warning = connectionError ?? settingsWarning;

  return (
    <div className={active ? 'messenger has-active' : 'messenger'}>
      <Sidebar
        chats={state.chats}
        activeId={state.activeId}
        onOpen={(chatId) => dispatch({ type: 'open', chatId })}
        onCreate={createChat}
        onLogout={onLogout}
      />
      <section className="content">
        {warning && <p className="banner" role="status">{warning}</p>}
        {active ? (
          <ChatWindow
            key={active.id}
            chat={active}
            onSend={(text) => void send(active.id, text)}
            onBack={() => dispatch({ type: 'close' })}
          />
        ) : (
          <p className="placeholder">Выберите чат или создайте новый</p>
        )}
      </section>
    </div>
  );
}
