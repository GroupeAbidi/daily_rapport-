import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import TresorerieApp from './TresorerieApp.jsx';
import Portal from './Portal.jsx';
import './styles.css';

function Root() {
  const [module, setModule] = useState(null);

  if (!module) return <Portal onSelect={setModule} />;
  if (module === 'tresorerie') return <TresorerieApp onBack={() => setModule(null)} />;
  return <App onBack={() => setModule(null)} />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
