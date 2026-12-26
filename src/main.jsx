import React, { Component, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import TresorerieApp from './TresorerieApp.jsx';
import MagasinApp from './MagasinApp.jsx';
import Portal from './Portal.jsx';
import { cloudEnabled, cloudSignIn, cloudLoadSession, cloudSignOut } from './lib/supabase.js';
import { loadLocalSession, saveLocalSession } from './lib/localStore.js';
import './styles.css';

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f5f1ea', color: '#7a3024', fontFamily: 'system-ui', textAlign: 'center', padding: 32 }}>
        <div><h2>Erreur de chargement</h2><p>{this.state.error.message}</p><button onClick={() => { this.setState({ error: null }); this.props.onReset?.(); }} style={{ marginTop: 16, padding: '10px 24px', background: '#7a3024', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' }}>Retour au portail</button></div>
      </div>
    );
    return this.props.children;
  }
}

function Root() {
  const [session, setSession] = useState(null);
  const [module, setModule] = useState(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        let saved = null;
        if (cloudEnabled) {
          try { saved = await cloudLoadSession(); } catch { saved = null; }
        } else {
          saved = loadLocalSession();
        }
        setSession(saved);
      } catch {} finally { setBusy(false); }
    })();
  }, []);

  const login = async (email, password) => {
    const next = await cloudSignIn(email, password);
    setSession(next);
    saveLocalSession(next);
  };

  const logout = async () => {
    if (cloudEnabled) try { await cloudSignOut(); } catch {}
    saveLocalSession(null);
    setSession(null);
    setModule(null);
  };

  if (busy) return <div className="loading-screen"><span>Chargement…</span></div>;

  if (!session) return <Portal onSelect={setModule} session={null} onLogin={login} onLogout={logout} />;

  if (!module) return <Portal onSelect={setModule} session={session} onLogin={login} onLogout={logout} />;

  const appSession = session;
  const tresSession = { email: session.profile.email, full_name: session.profile.full_name, role: session.profile.role, userId: session.profile?.id || session.user?.id || null };

  return (
    <ErrorBoundary onReset={() => setModule(null)}>
      {module === 'tresorerie'
        ? <TresorerieApp onBack={() => setModule(null)} session={tresSession} onLogout={logout} />
        : module === 'magasin'
        ? <MagasinApp onBack={() => setModule(null)} session={tresSession} onLogout={logout} />
        : <App onBack={() => setModule(null)} session={appSession} onLogout={logout} />}
    </ErrorBoundary>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
