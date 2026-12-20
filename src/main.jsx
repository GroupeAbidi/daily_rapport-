import React, { Component, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import TresorerieApp from './TresorerieApp.jsx';
import Portal from './Portal.jsx';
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
  const [module, setModule] = useState(null);

  if (!module) return <Portal onSelect={setModule} />;
  return (
    <ErrorBoundary onReset={() => setModule(null)}>
      {module === 'tresorerie' ? <TresorerieApp onBack={() => setModule(null)} /> : <App onBack={() => setModule(null)} />}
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
