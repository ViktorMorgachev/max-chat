import { useState } from 'react';
import type { Credentials } from './api/greenApi';
import { Login } from './components/Login';
import { Messenger } from './components/Messenger';
import { clearSession, loadCredentials, saveCredentials } from './state/storage';

export function App() {
  const [credentials, setCredentials] = useState<Credentials | null>(loadCredentials);

  if (!credentials) {
    return (
      <Login
        onLogin={(next) => {
          saveCredentials(next);
          setCredentials(next);
        }}
      />
    );
  }

  return (
    <Messenger
      key={credentials.idInstance}
      credentials={credentials}
      onLogout={() => {
        setCredentials(null);
        clearSession(credentials.idInstance);
      }}
    />
  );
}
