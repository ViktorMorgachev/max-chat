import { useState, type FormEvent } from 'react';
import { createGreenApi, DEFAULT_API_URL, type Credentials } from '../api/greenApi';

const STATE_MESSAGES: Record<string, string> = {
  notAuthorized: 'Инстанс не авторизован: привяжите к нему MAX в личном кабинете GREEN-API',
  blocked: 'Аккаунт MAX заблокирован',
  starting: 'Инстанс запускается, попробуйте через пару минут',
  suspended: 'Аккаунт MAX временно ограничен',
};

export function Login({ onLogin }: { onLogin: (credentials: Credentials) => void }) {
  const [idInstance, setIdInstance] = useState('');
  const [apiTokenInstance, setToken] = useState('');
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const credentials = {
      idInstance: idInstance.trim(),
      apiTokenInstance: apiTokenInstance.trim(),
      apiUrl: apiUrl.trim() || DEFAULT_API_URL,
    };
    setError(null);
    if (!/^\d+$/.test(credentials.idInstance)) return setError('idInstance состоит только из цифр');
    if (!credentials.apiUrl.startsWith('https://')) return setError('apiUrl должен начинаться с https://');

    setLoading(true);
    try {
      const { stateInstance } = await createGreenApi(credentials).getState();
      if (stateInstance === 'authorized') return onLogin(credentials);
      setError(STATE_MESSAGES[stateInstance] ?? `Инстанс не готов: ${stateInstance}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось войти');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <div className="logo" aria-hidden="true" />
        <h1>Чат для MAX</h1>
        <p>Введите данные инстанса из личного кабинета GREEN-API</p>
        <label>
          idInstance
          <input value={idInstance} onChange={(e) => setIdInstance(e.target.value)} inputMode="numeric" autoComplete="off" required autoFocus />
        </label>
        <label>
          apiTokenInstance
          <input value={apiTokenInstance} onChange={(e) => setToken(e.target.value)} type="password" autoComplete="off" required />
        </label>
        <label>
          apiUrl
          <input value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} type="url" autoComplete="off" />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={loading}>{loading ? 'Проверяем…' : 'Войти'}</button>
      </form>
    </main>
  );
}
