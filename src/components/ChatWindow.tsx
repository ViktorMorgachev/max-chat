import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { DeliveryStatus } from '../api/notifications';
import { chatTitle, type Chat } from '../state/chats';
import { Avatar } from './Avatar';
import { formatDay, formatTime } from './format';

const MAX_LENGTH = 4000;

const STATUS: Record<DeliveryStatus, { icon: string; label: string }> = {
  pending: { icon: '◷', label: 'Отправляется' },
  sent: { icon: '✓', label: 'Отправлено' },
  delivered: { icon: '✓✓', label: 'Доставлено' },
  read: { icon: '✓✓', label: 'Прочитано' },
  failed: { icon: '!', label: 'Не отправлено' },
};

interface Props {
  chat: Chat;
  onSend: (text: string) => void;
  onBack: () => void;
}

export function ChatWindow({ chat, onSend, onBack }: Props) {
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat.messages.length]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const message = text.trim();
    if (!message) return;
    onSend(message);
    setText('');
  }

  function onKeyDown(event: KeyboardEvent) {
    // isComposing: Enter подтверждает ввод иероглифов, а не отправляет сообщение.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div className="chat-window">
      <header>
        <button className="link back" onClick={onBack} aria-label="Назад к чатам">←</button>
        <Avatar id={chat.id} title={chatTitle(chat)} />
        <div>
          <h2>{chatTitle(chat)}</h2>
          {chat.name && chat.phone && <small>+{chat.phone}</small>}
        </div>
      </header>

      <div className="messages" ref={listRef} role="log" aria-label="Сообщения">
        {chat.messages.map((message, index) => {
          const day = formatDay(message.timestamp);
          const previous = chat.messages[index - 1];
          const status = message.outgoing ? STATUS[message.status ?? 'sent'] : null;
          return (
            <div key={message.id} className="row">
              {(!previous || formatDay(previous.timestamp) !== day) && <span className="day">{day}</span>}
              <div className={message.outgoing ? 'bubble outgoing' : 'bubble'}>
                <span className="text">{message.text}</span>
                <span className="info">
                  <time>{formatTime(message.timestamp)}</time>
                  {status && (
                    <span className={`status ${message.status}`} role="img" aria-label={status.label} title={status.label}>
                      {status.icon}
                    </span>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <form className="composer" onSubmit={submit}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={MAX_LENGTH}
          rows={1}
          placeholder="Сообщение"
          aria-label="Сообщение"
          autoFocus
        />
        <button className="primary" disabled={!text.trim()} aria-label="Отправить">➤</button>
      </form>
    </div>
  );
}
