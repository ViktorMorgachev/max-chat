import { useState, type FormEvent } from 'react';
import { chatTitle, lastActivity, type Chat } from '../state/chats';
import { normalizePhone } from '../state/phone';
import { Avatar } from './Avatar';
import { formatTime } from './format';

interface Props {
  chats: Chat[];
  activeId: string | null;
  onOpen: (chatId: string) => void;
  onCreate: (phone: string) => Promise<void>;
  onLogout: () => void;
}

export function Sidebar({ chats, activeId, onOpen, onCreate, onLogout }: Props) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizePhone(phone);
    if (!normalized) return setError('Введите номер с кодом страны, например +7 999 123-45-67');
    setError(null);
    setLoading(true);
    try {
      await onCreate(normalized);
      setPhone('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось создать чат');
    } finally {
      setLoading(false);
    }
  }

  const sorted = [...chats].sort((a, b) => lastActivity(b) - lastActivity(a));

  return (
    <aside className="sidebar">
      <header>
        <h1>Чаты</h1>
        <button className="link" onClick={onLogout} title="Удаляет переписку из этого браузера">Выйти</button>
      </header>
      <form className="new-chat" onSubmit={submit}>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          placeholder="Номер телефона"
          aria-label="Номер телефона получателя"
        />
        <button className="primary" disabled={loading || !phone.trim()}>{loading ? '…' : 'Создать'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <ul>
        {sorted.map((chat) => {
          const last = chat.messages.at(-1);
          return (
            <li key={chat.id}>
              <button
                className={chat.id === activeId ? 'chat active' : 'chat'}
                aria-current={chat.id === activeId}
                onClick={() => onOpen(chat.id)}
              >
                <Avatar id={chat.id} title={chatTitle(chat)} />
                <span className="chat-main">
                  <span className="chat-title">{chatTitle(chat)}</span>
                  <span className="chat-last">
                    {last ? `${last.outgoing ? 'Вы: ' : ''}${last.text}` : 'Нет сообщений'}
                  </span>
                </span>
                <span className="chat-meta">
                  {last && <time>{formatTime(last.timestamp)}</time>}
                  {chat.unread > 0 && <b aria-label={`Непрочитанных: ${chat.unread}`}>{chat.unread}</b>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
