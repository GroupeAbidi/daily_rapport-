import { useState } from 'react';
import { ChevronRight, Landmark, Wheat } from 'lucide-react';
import { Brand } from './components.jsx';

export default function Portal({ onSelect }) {
  const [hovered, setHovered] = useState(null);

  const apps = [
    {
      key: 'minoterie',
      icon: Wheat,
      label: 'Minoterie',
      description: 'Rapport journalier · Production · Blé · Ventes · Encaissements',
      tone: 'red',
    },
    {
      key: 'tresorerie',
      icon: Landmark,
      label: 'Trésorerie',
      description: 'Suivi de trésorerie · Banques · Flux financiers',
      tone: 'blue',
    },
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
