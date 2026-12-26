import { useState } from 'react';
import { ArrowLeft, LogOut, Package, Upload, UserRound } from 'lucide-react';

export default function MagasinApp({ onBack, session, onLogout }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand compact">
            <div className="brand-mark"><img src={`${import.meta.env.BASE_URL}abidi-logo.png`} alt="Groupe ABIDI" /></div>
            <div><span>GROUPE ABIDI</span><strong>Magasin</strong></div>
          </div>
        </div>
        <div className="header-actions">
          <div className="user-chip">
            <div><strong>{session?.full_name || 'Utilisateur'}</strong><small>{session?.role === 'ANALYST' ? 'Analyste' : 'Manager'}</small></div>
            <span>{(session?.full_name || 'U').charAt(0)}</span>
          </div>
          <button className="icon-button" onClick={onLogout} aria-label="Déconnexion"><LogOut size={18} /></button>
          <button className="tres-back-btn" onClick={onBack}><ArrowLeft size={15} /> Portail</button>
        </div>
      </header>

      <main className="app-main" style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center', color: '#8f847c' }}>
          <Package size={56} style={{ marginBottom: 16, color: '#c99715' }} />
          <h2 style={{ color: '#3a3228', marginBottom: 8 }}>Module Magasin</h2>
          <p style={{ fontSize: 14, maxWidth: 400 }}>
            Ce module est en cours de développement.<br />
            Stocks · Entrées · Sorties · Inventaire
          </p>
        </div>
      </main>
    </div>
  );
}
