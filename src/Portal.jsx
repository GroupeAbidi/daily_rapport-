import { useState } from 'react';
import { ChevronRight, Factory, Landmark, LogOut, Package, PackageCheck, RefreshCw, Scale, ShieldCheck, TrendingUp, UserRound, Wheat } from 'lucide-react';
import { Brand } from './components.jsx';

export default function Portal({ onSelect, session, onLogin, onLogout }) {
  const [hovered, setHovered] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      setError(err.message || 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  };

  if (!session) {
    return (
      <main className="login-page">
        <div className="lp-orb lp-orb-1" />
        <div className="lp-orb lp-orb-2" />
        <div className="lp-orb lp-orb-3" />

        <div className="lp-brand-panel">
          <div className="lp-brand-inner">
            <div className="lp-logo-wrap">
              <img src={`${import.meta.env.BASE_URL}abidi-logo.png`} alt="Groupe ABIDI" className="lp-logo" onError={e => e.target.style.display='none'} />
            </div>
            <h1 className="lp-brand-name">Groupe ABIDI</h1>
            <p className="lp-brand-tagline">Tableau de bord de gestion</p>
            <div className="lp-brand-divider" />
            <div className="lp-features">
              <div className="lp-feature"><Factory size={14}/><span>Production quotidienne</span></div>
              <div className="lp-feature"><TrendingUp size={14}/><span>Suivi en temps réel</span></div>
              <div className="lp-feature"><Landmark size={14}/><span>Trésorerie</span></div>
              <div className="lp-feature"><ShieldCheck size={14}/><span>Accès sécurisé</span></div>
            </div>
          </div>
        </div>

        <div className="lp-login-panel">
          <section className="lp-card">
            <div className="lp-card-eyebrow"><ShieldCheck size={15}/> Accès sécurisé</div>
            <h2 className="lp-card-title">Connexion</h2>
            <p className="lp-card-sub">Minoterie · Trésorerie · Magasin</p>

            <form onSubmit={submit} className="login-form">
              <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@entreprise.dz" required /></label>
              <label>Mot de passe<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required /></label>
              <button className="primary wide" disabled={busy}>{busy ? <><RefreshCw className="spin" size={17} /> Connexion…</> : 'Se connecter'}</button>
            </form>
            {error && <div className="form-error">{error}</div>}
            <div className="lp-card-footer">Mode Supabase activé</div>
          </section>
        </div>
      </main>
    );
  }

  const apps = [
    { key: 'minoterie', icon: Wheat, label: 'Minoterie', description: 'Rapport journalier · Production · Blé · Ventes · Encaissements', tone: 'red' },
    { key: 'tresorerie', icon: Landmark, label: 'Trésorerie', description: 'Suivi de trésorerie · Banques · Flux financiers', tone: 'blue' },
    { key: 'magasin', icon: Package, label: 'Magasin', description: 'Rapport magasin · Stocks · Entrées · Sorties', tone: 'gold' },
  ];

  return (
    <main className="portal-page">
      <div className="portal-glow one" />
      <div className="portal-glow two" />
      <section className="portal-card">
        <Brand />
        <div className="portal-title">
          <h1>Tableau de bord</h1>
          <p>Choisissez le module que vous souhaitez consulter</p>
        </div>
        <div className="portal-user">
          <div className="portal-user-info">
            <UserRound size={16} />
            <div>
              <strong>{session.profile.full_name}</strong>
              <small>{session.profile.role === 'ANALYST' ? 'Analyste' : 'Manager'}</small>
            </div>
          </div>
          <button className="portal-logout-btn" onClick={onLogout}><LogOut size={14} /> Déconnexion</button>
        </div>
        <div className="portal-apps">
          {apps.map(({ key, icon: Icon, label, description, tone }) => (
            <button
              key={key}
              className={`portal-app-btn tone-${tone}${hovered === key ? ' hovered' : ''}`}
              onMouseEnter={() => setHovered(key)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelect(key)}
            >
              <span className="portal-app-icon"><Icon size={26} /></span>
              <span className="portal-app-copy">
                <strong>{label}</strong>
                <small>{description}</small>
              </span>
              <ChevronRight size={19} className="portal-chevron" />
            </button>
          ))}
        </div>
        <footer className="portal-footer">Groupe ABIDI · Système de gestion interne</footer>
      </section>
    </main>
  );
}
