import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowUpRight, ArrowDownRight,
  Banknote, Building2, CalendarDays, CheckCircle2,
  ChevronRight, Clock, Eye, EyeOff, Factory, Info, Landmark,
  LayoutDashboard, LogOut, RefreshCw, Scale, ShieldCheck,
  Database, FileText, Trash2, TrendingUp, TrendingDown, Upload, UserRound, Wallet, X, Zap, ZoomIn, ZoomOut,
} from 'lucide-react';
import { cloudEnabled, loadTreasuryReports, upsertTreasuryReport, deleteTreasuryReports } from './lib/supabaseTreasury.js';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer,
  Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from 'recharts';

const DEMO_ACCOUNTS = {
  analyst: { email: 'analyste@abidi.demo', password: 'demo1234', full_name: 'Analyste ABIDI', role: 'ANALYST' },
  manager: { email: 'manager@abidi.demo', password: 'demo1234', full_name: 'Manager ABIDI', role: 'MANAGER' },
};

// ── Formatters ──────────────────────────────────────────────────────────────

const fmoney = (n) => {
  if (n == null || isNaN(n)) return '—';
  return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n)) + ' DA';
};
const fnum = (n) => {
  if (n == null || isNaN(n)) return '—';
  return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n));
};
const fshort = (n) => {
  if (!n) return '0';
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + ' Mrd';
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + ' M';
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(0) + ' k';
  return String(n);
};

// ── Colors ──────────────────────────────────────────────────────────────────

const C = { red: '#7a3024', gold: '#c99715', green: '#3f6f68', blue: '#2d5f8a', ink: '#272321', muted: '#8f847c' };


// ── Sub-components ──────────────────────────────────────────────────────────

function TresBrand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'compact' : ''}`}>
      <div className="brand-mark" style={{ background: 'rgba(255,255,255,.96)' }}>
        <img src={`${import.meta.env.BASE_URL}abidi-logo.png`} alt="Groupe ABIDI" />
      </div>
      <div>
        <span>GROUPE ABIDI</span>
        <strong>Trésorerie · Suivi Financier</strong>
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, money = false }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((item) => (
        <span key={item.dataKey} style={{ color: item.color }}>
          {item.name}: {money ? fmoney(item.value) : fshort(item.value)}
        </span>
      ))}
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, sub, tone = '', up }) {
  return (
    <article className={`tres-kpi tone-${tone}`}>
      <span className="tres-kpi-icon"><Icon size={20} /></span>
      <div className="tres-kpi-body">
        <small>{label}</small>
        <strong>{value}</strong>
        {sub != null && (
          <em className={up === true ? 'up' : up === false ? 'down' : ''}>
            {up === true && <ArrowUpRight size={11} />}
            {up === false && <ArrowDownRight size={11} />}
            {sub}
          </em>
        )}
      </div>
    </article>
  );
}

// Compact clickable card shown on the main entity grid
function EntitySummaryCard({ entity, color, onClick }) {
  const hasActivity = entity.total_recette > 0 || entity.total_depense > 0;
  const txCount = entity.comptes.reduce((s, c) => s + c.transactions.length, 0);
  return (
    <button className="ent-sum-card" style={{ '--ec': color }} onClick={onClick}>
      <div className="ent-sum-left">
        <span className="ent-sum-icon"><Building2 size={18} /></span>
        <div className="ent-sum-info">
          <strong>{entity.name}</strong>
          <small>{entity.comptes.length} compte{entity.comptes.length > 1 ? 's' : ''} · {txCount} op.</small>
        </div>
      </div>
      <div className="ent-sum-right">
        <span className="ent-sum-sf">{fshort(entity.solde_final)} DA</span>
        {hasActivity && (
          <div className="ent-sum-flows">
            {entity.total_recette > 0 && <span className="pos">+{fshort(entity.total_recette)}</span>}
            {entity.total_depense > 0 && <span className="neg">−{fshort(entity.total_depense)}</span>}
          </div>
        )}
        <ChevronRight size={15} className="ent-sum-arrow" />
      </div>
    </button>
  );
}

function BrouillardTable({ entity }) {
  const [activeCompte, setActiveCompte] = useState(0);
  const [hidden, setHidden] = useState(false);
  const compte = entity.comptes[activeCompte];

  if (!compte) {
    return (
      <article className="panel table-panel tres-table-panel">
        <header className="panel-header table-panel-header">
          <div><span>Brouillard</span><h2>{entity.name}</h2></div>
        </header>
        <div style={{ padding: '32px', textAlign: 'center', color: '#999', fontSize: 14 }}>
          Aucun compte disponible — le PDF n'a pas pu être lu correctement.
        </div>
      </article>
    );
  }

  return (
    <article className="panel table-panel tres-table-panel">
      <header className="panel-header table-panel-header">
        <div>
          <span>Brouillard</span>
          <h2>{entity.name}</h2>
        </div>
        <div className="table-header-actions">
          <div className="tres-compte-tabs">
            {entity.comptes.map((c, i) => (
              <button key={c.code} className={i === activeCompte ? 'active' : ''} onClick={() => setActiveCompte(i)}>
                {c.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setHidden((v) => !v)} aria-expanded={!hidden}>
            {hidden ? <Eye size={15} /> : <EyeOff size={15} />}
            <span>{hidden ? 'Afficher' : 'Masquer'}</span>
          </button>
        </div>
      </header>
      {!hidden && (
        <>
          <div className="tres-compte-summary">
            <span>Solde initial : <strong>{fmoney(compte.solde_initial)}</strong></span>
            <span className="pos">Recettes : <strong>+{fmoney(compte.total_recette)}</strong></span>
            <span className="neg">Dépenses : <strong>-{fmoney(compte.total_depense)}</strong></span>
            <span>Solde final : <strong>{fmoney(compte.solde_final)}</strong></span>
          </div>
          <div className="table-scroll">
            {compte.transactions.length ? (
              <table>
                <thead>
                  <tr>
                    <th>N° RECU</th><th>Date</th><th>Tiers</th><th>Motif</th><th>Information</th>
                    <th className="num">Débit</th><th className="num">Crédit</th><th className="num">Solde</th>
                  </tr>
                </thead>
                <tbody>
                  {compte.transactions.map((t, i) => (
                    <tr key={i}>
                      <td><code>{t.ref}</code></td>
                      <td>{t.date}</td>
                      <td>{t.tiers}</td>
                      <td><span className={`motif-pill ${t.motif === 'ENC CLIENT' ? 'enc' : 'dep'}`}>{t.motif}</span></td>
                      <td>{t.info}</td>
                      <td className="num pos">{t.debit ? fmoney(t.debit) : '—'}</td>
                      <td className="num neg">{t.credit ? fmoney(t.credit) : '—'}</td>
                      <td className="num">{fmoney(t.solde)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="tres-no-tx">Aucune transaction ce jour sur ce compte.</div>
            )}
          </div>
        </>
      )}
    </article>
  );
}

// Full detail view for one selected entity
function EntityDetailView({ entity, color, trendData = [], onBack }) {
  const net = entity.total_recette - entity.total_depense;

  const motifData = useMemo(() => {
    const map = new Map();
    entity.comptes.forEach((c) => c.transactions.forEach((t) => {
      const key = t.motif || 'AUTRE';
      map.set(key, (map.get(key) || 0) + (t.debit || t.credit || 0));
    }));
    return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [entity]);

  const compteBarData = entity.comptes.map((c) => ({
    name: c.label,
    Recettes: c.total_recette,
    Dépenses: c.total_depense,
    Solde: c.solde_final,
  }));

  const PIE_COLORS = [color, C.gold, C.blue, '#8f766c', '#6a3a7a', C.green];

  return (
    <div className="tres-detail-view">
      {/* Back + title */}
      <div className="tres-detail-top">
        <button className="tres-back-btn" onClick={onBack}>
          <ArrowLeft size={15} /> Toutes les sociétés
        </button>
        <div className="tres-detail-title">
          <span className="tres-detail-dot" style={{ background: color }} />
          <h1>{entity.name}</h1>
          {entity.balance != null && entity.balance > 0.1 && (
            <span className="tres-balance-pill warn">Écart {fnum(entity.balance)} DA</span>
          )}
        </div>
      </div>

      {/* KPI tiles */}
      <div className="tres-kpi-row tres-detail-kpis">
        <KpiCard icon={Landmark} label="Solde initial" value={fshort(entity.solde_initial) + ' DA'} tone="ink" />
        <KpiCard icon={TrendingUp} label="Recettes du jour" value={'+' + fshort(entity.total_recette) + ' DA'} tone="green" up={true} />
        <KpiCard icon={TrendingDown} label="Dépenses du jour" value={'-' + fshort(entity.total_depense) + ' DA'} tone="red" up={false} />
        <KpiCard icon={Wallet} label="Solde final" value={fshort(entity.solde_final) + ' DA'} tone="ink" />
        <KpiCard icon={Scale} label="Flux net" value={(net >= 0 ? '+' : '') + fshort(net) + ' DA'} tone={net >= 0 ? 'green' : 'red'} />
      </div>

      {/* Trend charts — this entity only */}
      {trendData.length > 0 && (
        <div className="analysis-grid" style={{ marginBottom: 16 }}>
          <article className="panel chart-panel">
            <header className="panel-header">
              <div><span>Évolution</span><h2>Solde — 7 jours</h2></div>
              <small>{entity.name}</small>
            </header>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`fill-${entity.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={color} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                  <YAxis axisLine={false} tickLine={false} tickFormatter={fshort} tick={{ fontSize: 9 }} />
                  <Tooltip content={<ChartTooltip money />} />
                  <Area type="monotone" dataKey="total" name="Solde final"
                    stroke={color} strokeWidth={2.5} fill={`url(#fill-${entity.key})`} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="panel chart-panel">
            <header className="panel-header">
              <div><span>Flux</span><h2>Recettes vs Dépenses (7j)</h2></div>
              <small>{entity.name}</small>
            </header>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={trendData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                  <YAxis axisLine={false} tickLine={false} tickFormatter={fshort} tick={{ fontSize: 9 }} />
                  <Tooltip content={<ChartTooltip money />} />
                  <Legend />
                  <Bar dataKey="recettes" name="Recettes" fill={C.green} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="depenses" name="Dépenses" fill={C.red} radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>
        </div>
      )}

      {/* Charts row — motif + compte breakdown */}
      {(motifData.length > 0 || entity.comptes.length > 1) && (
        <div className="analysis-grid" style={{ marginBottom: 16 }}>
          {/* Motif pie */}
          {motifData.length > 0 && (
            <article className="panel chart-panel">
              <header className="panel-header">
                <div><span>Répartition</span><h2>Montants par motif</h2></div>
                <small>DA</small>
              </header>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie data={motifData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                      {motifData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip money />} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </article>
          )}

          {/* Per-compte bar */}
          {entity.comptes.length > 1 && (
            <article className="panel chart-panel">
              <header className="panel-header">
                <div><span>Par compte</span><h2>Recettes · Dépenses · Solde</h2></div>
                <small>DA</small>
              </header>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={compteBarData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={fshort} tick={{ fontSize: 9 }} />
                    <Tooltip content={<ChartTooltip money />} />
                    <Legend />
                    <Bar dataKey="Recettes" fill={C.green} radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="Dépenses" fill={C.red} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          )}
        </div>
      )}

      {/* Brouillard */}
      <div className="tres-brouillards">
        <BrouillardTable entity={entity} />
      </div>
    </div>
  );
}

// ── Login ───────────────────────────────────────────────────────────────────

function TresLogin({ busy, onLogin, onBack }) {
  const [error, setError] = useState('');
  const demoLogin = async (kind) => {
    setError('');
    try { await onLogin(DEMO_ACCOUNTS[kind]); }
    catch (err) { setError(err.message || 'Connexion impossible.'); }
  };
  return (
    <main className="login-page">
      {/* Background orbs */}
      <div className="lp-orb lp-orb-1" />
      <div className="lp-orb lp-orb-2" />
      <div className="lp-orb lp-orb-3" />

      {/* Left — branding panel */}
      <div className="lp-brand-panel">
        <div className="lp-brand-inner">
          <div className="lp-logo-wrap">
            <img src="/abidi-logo.png" alt="Groupe ABIDI" className="lp-logo" onError={e => e.target.style.display='none'} />
          </div>
          <h1 className="lp-brand-name">Groupe ABIDI</h1>
          <p className="lp-brand-tagline">Tableau de bord trésorerie</p>
          <div className="lp-brand-divider" />
          <div className="lp-features">
            <div className="lp-feature"><TrendingUp size={14}/><span>Suivi en temps réel</span></div>
            <div className="lp-feature"><Landmark size={14}/><span>Brouillard de caisse</span></div>
            <div className="lp-feature"><Scale size={14}/><span>Rapport caisses physiques</span></div>
            <div className="lp-feature"><ShieldCheck size={14}/><span>Accès sécurisé par rôle</span></div>
          </div>
        </div>
      </div>

      {/* Right — login panel */}
      <div className="lp-login-panel">
        <section className="lp-card">
          <button className="tres-back-btn lp-back" onClick={onBack}>
            <ArrowLeft size={14}/> Portail
          </button>

          <div className="lp-card-eyebrow">
            <ShieldCheck size={15}/> Accès sécurisé
          </div>
          <h2 className="lp-card-title">Connexion</h2>
          <p className="lp-card-sub">Choisissez votre profil d'accès</p>

          <div className="lp-role-list">
            <button className="lp-role-btn" onClick={() => demoLogin('analyst')} disabled={busy}>
              <div className="lp-role-icon lp-role-icon-analyst">
                <UserRound size={22}/>
              </div>
              <div className="lp-role-text">
                <strong>Mon compte</strong>
                <span>Import · Analyse · Saisie</span>
              </div>
              <ChevronRight size={16} className="lp-role-arrow"/>
            </button>

            <button className="lp-role-btn lp-role-btn-manager" onClick={() => demoLogin('manager')} disabled={busy}>
              <div className="lp-role-icon lp-role-icon-manager">
                <LayoutDashboard size={22}/>
              </div>
              <div className="lp-role-text">
                <strong>Manager</strong>
                <span>Consultation · Validation · Export</span>
              </div>
              <ChevronRight size={16} className="lp-role-arrow"/>
            </button>
          </div>

          {busy && (
            <div className="lp-loading">
              <div className="lp-spinner"/> Connexion en cours…
            </div>
          )}

          {error && <div className="form-error">{error}</div>}

          <div className="lp-card-footer">
            <span>Trésorerie ABIDI · Données locales</span>
          </div>
        </section>
      </div>
    </main>
  );
}

// ── Local storage helpers ────────────────────────────────────────────────────

const LS_ENTITIES   = 'tres_entities';    // { [key]: entityData }
const LS_TRENDS     = 'tres_trends';      // { [key]: TrendPoint[] }
const LS_COLORS     = 'tres_colors';      // { [key]: colorHex }
const LS_LAST_DATE  = 'tres_last_date';
const LS_CAISSES    = 'tres_caisses_manager'; // CaisseManagerReport[]

const COLOR_POOL = [
  '#7a3024','#3f6f68','#8a4a2a','#5a7a3a','#2d4a7a',
  '#4a5a6a','#6a3a7a','#3a6080','#2a7a6a','#7a5a2a',
  '#5a2a7a','#2a7a4a','#7a2a5a','#4a7a2a','#2a4a7a',
];

const CANONICAL_ENTITIES = [
  { key: 'sarl_groupe_abidi_minoterie', name: 'SARL GROUPE ABIDI MINOTERIE', aliases: ['groupe abidi', 'groupe minoterie'] },
  { key: 'sarl_abidi_conserverie_alimentaire', name: 'SARL ABIDI - CONSERVERIE ALIMENTAIRE -', aliases: ['conserverie', 'consrverie'] },
  { key: 'agrosati', name: 'AGROSATI', aliases: [] },
  { key: 'minoterie_abid', name: 'MINOTERIE ABID', aliases: ['minoterie'] },
  { key: 'transport', name: 'TRANSPORT', aliases: [] },
  { key: 'm_g_k', name: 'M G K', aliases: ['mgk'] },
  { key: 'bascule', name: 'BASCULE', aliases: ['bascul'] },
  { key: 'bbh_metal', name: 'BBH METAL', aliases: [] },
  { key: 'bbh_plast', name: 'BBH PLAST', aliases: [] },
  { key: 'location', name: 'LOCATION', aliases: [] },
  { key: 'grue', name: 'GRUE', aliases: [] },
];
const JUNK_KEYS = new Set(['1221', 'rapport_caisses_manager']);

function matchCanonical(rawKey, rawName) {
  const k = (rawKey || '').replace(/_?\d{2}_\d{2}_\d{4}$/, '').replace(/_+$/, '').toLowerCase();
  const n = (rawName || '').replace(/\s*\d{2}\.\d{2}\.\d{4}\s*$/, '').trim().toLowerCase();
  if (JUNK_KEYS.has(k)) return null;
  for (const c of CANONICAL_ENTITIES) {
    if (k === c.key) return c;
    if (c.aliases.some(a => k === a || n === a)) return c;
    if (n && c.name.toLowerCase() === n) return c;
    if (n && n.length >= 4 && c.name.toLowerCase().startsWith(n)) return c;
  }
  return { key: k, name: rawName?.replace(/\s*\d{2}\.\d{2}\.\d{4}\s*$/, '').trim() || k };
}

function normalizeKey(k, name) {
  const m = matchCanonical(k, name);
  return m ? m.key : null;
}
function normalizeName(n, key) {
  const m = matchCanonical(key, n);
  return m ? m.name : (n || '').replace(/\s*\d{2}\.\d{2}\.\d{4}\s*$/, '').trim();
}
function normalizeEntityMap(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return map;
  const out = {};
  for (const [k, v] of Object.entries(map)) {
    const nk = normalizeKey(k, v.name);
    if (!nk) continue;
    if (!out[nk] || (v._iso || v.report_date || '') > (out[nk]._iso || out[nk].report_date || '')) {
      out[nk] = { ...v, key: nk, name: normalizeName(v.name, k) };
    }
  }
  return out;
}
function normalizeTrendsMap(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return map;
  const out = {};
  for (const [k, arr] of Object.entries(map)) {
    const nk = normalizeKey(k, '');
    if (!nk) continue;
    if (!out[nk]) out[nk] = [];
    for (const pt of (arr || [])) {
      const existing = out[nk].find(p => p.date === pt.date);
      if (existing) { existing.total += pt.total; existing.recettes += pt.recettes; existing.depenses += pt.depenses; }
      else out[nk].push({ ...pt });
    }
  }
  return out;
}
function normalizeColorsMap(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return map;
  const out = {};
  for (const [k, v] of Object.entries(map)) { const nk = normalizeKey(k, ''); if (!nk || out[nk]) continue; out[nk] = v; }
  return out;
}

function loadStore(key) {
  try {
    const v = localStorage.getItem(key);
    if (!v) return null;
    const parsed = JSON.parse(v);
    if (!parsed || typeof parsed !== 'object') return null;
    if (Array.isArray(parsed) ? parsed.length === 0 : Object.keys(parsed).length === 0) return null;
    return parsed;
  } catch { return null; }
}
function saveStore(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function assignColor(key, colorMap) {
  if (colorMap[key]) return colorMap[key];
  const usedCount = Object.keys(colorMap).length;
  return COLOR_POOL[usedCount % COLOR_POOL.length];
}

function parseDateLabel(reportDate) {
  if (!reportDate) return '??/??';
  if (/^\d{4}-\d{2}-\d{2}/.test(reportDate)) {
    const [, m, d] = reportDate.slice(0, 10).split('-');
    return `${d}/${m}`;
  }
  return reportDate.slice(0, 5);
}

function toIsoDate(reportDate) {
  if (!reportDate) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(reportDate)) return reportDate.slice(0, 10);
  const parts = reportDate.split('/');
  if (parts.length >= 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
  if (parts.length === 2) {
    const y = new Date().getFullYear();
    return `${y}-${parts[1]}-${parts[0]}`;
  }
  return null;
}

function mergeImportedJson(json, entitiesMap, trendsMap, colorsMap) {
  if (json.schema !== 'treasury-v1') return { error: 'Format JSON invalide (schema manquant).' };
  const rawKey = json.key;
  if (!rawKey) return { error: 'Clé société manquante.' };
  const key = normalizeKey(rawKey, json.name);
  if (!key) return { error: null, skipped: true, isNew: false };
  const name = normalizeName(json.name, rawKey);

  const dateLabel = parseDateLabel(json.report_date);

  const newEntities = { ...entitiesMap, [key]: {
    key,
    name,
    solde_initial: json.solde_initial ?? 0,
    total_recette: json.total_recette ?? 0,
    total_depense: json.total_depense ?? 0,
    solde_final: json.solde_final ?? 0,
    balance: json.balance ?? 0,
    periode_du: json.periode_du || null,
    periode_au: json.periode_au || null,
    nombre_comptes: json.nombre_comptes ?? (json.comptes || []).length,
    nombre_transactions: json.nombre_transactions ?? 0,
    comptes: json.comptes || [],
    report_date: dateLabel,
  }};

  // Append trend point (avoid duplicate for same date)
  const prevTrend = (trendsMap[key] || []).filter(p => p.date !== dateLabel);
  const newTrends = {
    ...trendsMap,
    [key]: [...prevTrend, {
      date: dateLabel,
      total:    json.solde_final    ?? 0,
      recettes: json.total_recette  ?? 0,
      depenses: json.total_depense  ?? 0,
    }].sort((a, b) => a.date.localeCompare(b.date)).slice(-30),
  };

  // Assign color if new
  const color = assignColor(key, colorsMap);
  const newColors = { ...colorsMap, [key]: color };

  return { newEntities, newTrends, newColors, isNew: !entitiesMap[key] };
}

// ── Caisse Manager Section ───────────────────────────────────────────────────

const CM_COLORS = ['#7a3024','#3f6f68','#2d5f8a','#8a4a2a','#5a7a3a','#4a3a7a','#3a6080','#6a7a2a','#7a4a60','#2a6a5a'];

function EcartBadge({ ecart }) {
  const abs = Math.abs(ecart);
  if (ecart === 0) return <span className="cm-badge ok">✓ Équilibré</span>;
  if (abs <= 100) return <span className="cm-badge warn">≈ {fnum(ecart)}</span>;
  return <span className="cm-badge err">⚠ {fnum(ecart)}</span>;
}

function CaisseManagerSection({ reports }) {
  const [selectedDate, setSelectedDate] = useState(() => reports[reports.length - 1]?.report_date || null);
  const [expanded, setExpanded] = useState(false);
  const report = reports.find(r => r.report_date === selectedDate) || reports[reports.length - 1];
  if (!report) return null;

  const lignes = report.lignes || [];
  const anomalies = lignes.filter(l => Math.abs(l.ecart) > 100);
  const balanced  = lignes.filter(l => l.ecart === 0);
  const ecartOk   = Math.abs(report.total_ecart) <= 100;

  // Chart 1 — solde physique breakdown by société (horizontal bar)
  const breakdownData = [...lignes]
    .sort((a, b) => b.solde_caisses - a.solde_caisses)
    .map((l, i) => ({
      name: l.societe.length > 18 ? l.societe.slice(0, 17) + '…' : l.societe,
      fullName: l.societe,
      physique: l.solde_caisses,
      logiciel: l.logiciel,
      fill: CM_COLORS[i % CM_COLORS.length],
    }));

  // Chart 2 — % deviation: (physique - logiciel) / logiciel * 100
  const deviationData = [...lignes]
    .map((l, i) => {
      const pct = l.logiciel !== 0 ? ((l.solde_caisses - l.logiciel) / l.logiciel) * 100 : 0;
      return {
        name: l.societe.length > 16 ? l.societe.slice(0, 15) + '…' : l.societe,
        fullName: l.societe,
        pct: parseFloat(pct.toFixed(3)),
        ecart: l.ecart,
        fill: Math.abs(l.ecart) <= 100 ? '#3f6f68' : '#7a3024',
      };
    })
    .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));

  // Chart 3 — écart per société (all, 0 shown as green dot)
  const ecartData = [...lignes].map((l, i) => ({
    name: l.societe.length > 14 ? l.societe.slice(0, 13) + '…' : l.societe,
    fullName: l.societe,
    ecart: l.ecart,
    absEcart: Math.abs(l.ecart),
    fill: Math.abs(l.ecart) <= 100 ? '#3f6f68' : '#7a3024',
  })).filter(d => d.ecart !== 0);

  // Pie — coffre vs fonds roulement split
  const pieData = [
    { name: 'Coffre', value: report.total_coffre, fill: '#7a3024' },
    { name: 'F. Roulement', value: report.total_fonds_roulement, fill: '#c99715' },
  ].filter(d => d.value > 0);

  const CustomTooltipMoney = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="cm-tooltip">
        <div className="cm-tooltip-title">{payload[0]?.payload?.fullName || label}</div>
        {payload.map((p, i) => (
          <div key={i} className="cm-tooltip-row">
            <span style={{ color: p.fill || p.color }}>{p.name}</span>
            <span>{fmoney(p.value)}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <section className="caisse-mgr-section">

      {/* ── Header ── */}
      <div className="caisse-mgr-header" style={{ cursor: 'pointer' }} onClick={() => setExpanded(v => !v)}>
        <div className="caisse-mgr-header-left">
          <span className="caisse-mgr-eyebrow"><Landmark size={13} /> Rapport Caisses Manager</span>
          <h2 className="caisse-mgr-title">Contrôle des caisses physiques</h2>
          <p className="caisse-mgr-subtitle">{lignes.length} sociétés · {report.report_date}</p>
        </div>
        <div className="caisse-mgr-header-right" onClick={e => e.stopPropagation()}>
          {reports.length > 1 && expanded && (
            <div className="tres-date-select-wrap">
              <select className="tres-date-select" value={selectedDate || ''} onChange={e => setSelectedDate(e.target.value)}>
                {[...reports].reverse().map(r => (
                  <option key={r.report_date} value={r.report_date}>
                    {r.report_date}{r === reports[reports.length - 1] ? '  ✓ Dernier' : ''}
                  </option>
                ))}
              </select>
              <CalendarDays size={14} className="tres-date-select-icon" />
            </div>
          )}
          <div className={`cm-health-badge ${ecartOk ? 'ok' : 'err'}`}>
            {ecartOk ? '✓ Équilibrées' : `⚠ ${anomalies.length} anomalie${anomalies.length > 1 ? 's' : ''}`}
          </div>
          <button className="cm-toggle-btn" onClick={e => { e.stopPropagation(); setExpanded(v => !v); }}
            title={expanded ? 'Masquer' : 'Afficher'}>
            {expanded ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{expanded ? 'Masquer' : 'Afficher'}</span>
          </button>
        </div>
      </div>

      {/* ── Collapsible body ── */}
      {expanded && <div className="cm-body">

      {/* ── KPI Row ── */}
      <div className="cm-kpi-row">
        <div className="cm-kpi cm-kpi-main">
          <div className="cm-kpi-icon" style={{ background: 'linear-gradient(135deg,#7a3024,#b04030)' }}>
            <Landmark size={18} />
          </div>
          <div>
            <span>Coffre total</span>
            <strong>{fshort(report.total_coffre)}</strong>
            <small>DA</small>
          </div>
        </div>
        <div className="cm-kpi cm-kpi-main">
          <div className="cm-kpi-icon" style={{ background: 'linear-gradient(135deg,#c99715,#a07808)' }}>
            <Wallet size={18} />
          </div>
          <div>
            <span>F. de Roulement</span>
            <strong>{fshort(report.total_fonds_roulement)}</strong>
            <small>DA</small>
          </div>
        </div>
        <div className="cm-kpi cm-kpi-accent">
          <div className="cm-kpi-icon" style={{ background: 'linear-gradient(135deg,#3f6f68,#2a5048)' }}>
            <Scale size={18} />
          </div>
          <div>
            <span>Solde physique</span>
            <strong>{fshort(report.total_solde_caisses)}</strong>
            <small>DA</small>
          </div>
        </div>
        <div className="cm-kpi cm-kpi-main">
          <div className="cm-kpi-icon" style={{ background: 'linear-gradient(135deg,#2d5f8a,#1d4060)' }}>
            <LayoutDashboard size={18} />
          </div>
          <div>
            <span>Solde Logiciel</span>
            <strong>{fshort(report.total_logiciel)}</strong>
            <small>DA</small>
          </div>
        </div>
        <div className={`cm-kpi ${ecartOk ? 'cm-kpi-ok' : 'cm-kpi-err'}`}>
          <div className="cm-kpi-icon" style={{ background: ecartOk ? 'linear-gradient(135deg,#3f6f68,#2a5048)' : 'linear-gradient(135deg,#7a3024,#b04030)' }}>
            {ecartOk ? <CheckCircle2 size={18} /> : <Info size={18} />}
          </div>
          <div>
            <span>Écart global</span>
            <strong>{fshort(Math.abs(report.total_ecart))}</strong>
            <small>{report.total_ecart >= 0 ? '▲ excédent' : '▼ déficit'}</small>
          </div>
        </div>
        <div className="cm-kpi cm-kpi-stat">
          <div className="cm-stat-row"><span>{balanced.length}</span><small>équilibrées</small></div>
          <div className="cm-stat-divider" />
          <div className="cm-stat-row err"><span>{anomalies.length}</span><small>anomalies</small></div>
        </div>
      </div>

      {/* ── Charts Grid ── */}
      <div className="cm-charts-grid">

        {/* Chart 1 — Solde physique par société (horizontal + value labels) */}
        <div className="cm-chart-card cm-chart-wide">
          <div className="cm-chart-title"><span>Solde physique par société</span><small>DA</small></div>
          <ResponsiveContainer width="100%" height={Math.max(160, lignes.length * 38)}>
            <BarChart data={breakdownData} layout="vertical" margin={{ left: 8, right: 90, top: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5ddd4" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#8f847c' }} tickFormatter={v => fshort(v)} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#272321', fontWeight: 600 }} width={140} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltipMoney />} />
              <Bar dataKey="physique" name="Solde physique" radius={[0, 5, 5, 0]} barSize={20}
                label={{ position: 'right', formatter: v => fshort(v), fontSize: 10, fill: '#5a4f47', fontWeight: 700 }}>
                {breakdownData.map((e, i) => <Cell key={i} fill={e.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Chart 2 — Écart % vs logiciel (shows who is off-balance) */}
        <div className="cm-chart-card">
          <div className="cm-chart-title">
            <span>Écart physique / logiciel</span>
            <small>% déviation</small>
          </div>
          {deviationData.every(d => d.pct === 0) ? (
            <div className="cm-chart-allok">
              <CheckCircle2 size={28} color="#3f6f68" />
              <span>Toutes les caisses sont équilibrées</span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={deviationData} layout="vertical" margin={{ left: 8, right: 60, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5ddd4" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 9, fill: '#8f847c' }}
                  tickFormatter={v => v.toFixed(2) + '%'} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#272321' }} width={120} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v, name, props) => [
                  `${v > 0 ? '+' : ''}${v.toFixed(3)}% · ${fnum(props.payload.ecart)} DA`,
                  'Écart'
                ]} labelFormatter={(_,p) => p[0]?.payload?.fullName || ''} />
                <ReferenceLine x={0} stroke="#aaa" strokeWidth={1.5} />
                <Bar dataKey="pct" name="% Écart" radius={[0, 4, 4, 0]} barSize={18}
                  label={{ position: 'right', formatter: v => (v > 0 ? '+' : '') + v.toFixed(2) + '%', fontSize: 9, fill: '#5a4f47', fontWeight: 700 }}>
                  {deviationData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Chart 3 — Écarts absolus par société, or coffre/roulement pie */}
        {ecartData.length > 0 ? (
          <div className="cm-chart-card">
            <div className="cm-chart-title"><span>Écarts absolus</span><small>DA</small></div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={ecartData} layout="vertical" margin={{ left: 8, right: 70, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5ddd4" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 9, fill: '#8f847c' }} tickFormatter={v => fshort(Math.abs(v))} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#272321' }} width={110} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v, name, p) => [fnum(v) + ' DA', 'Écart']} labelFormatter={(_,p) => p[0]?.payload?.fullName || ''} />
                <ReferenceLine x={0} stroke="#aaa" strokeWidth={1.5} />
                <Bar dataKey="ecart" name="Écart" radius={[0, 4, 4, 0]} barSize={18}
                  label={{ position: 'right', formatter: v => (v > 0 ? '+' : '') + fnum(v), fontSize: 9, fill: '#5a4f47', fontWeight: 700 }}>
                  {ecartData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : pieData.length > 1 ? (
          <div className="cm-chart-card">
            <div className="cm-chart-title"><span>Répartition coffre / roulement</span></div>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                  dataKey="value" nameKey="name" paddingAngle={3}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}>
                  {pieData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                </Pie>
                <Tooltip formatter={v => [fmoney(v)]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : null}
      </div>

      {/* ── Detail Table ── */}
      <div className="cm-table-wrap">
        <div className="cm-table-header">
          <span>Détail par société</span>
          {anomalies.length > 0 && (
            <span className="cm-table-alert">
              <Info size={12} /> {anomalies.length} ligne{anomalies.length > 1 ? 's' : ''} avec écart significatif
            </span>
          )}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="caisse-mgr-table">
            <thead>
              <tr>
                <th>SOCIÉTÉ</th>
                <th className="num">COFFRE</th>
                <th className="num">F. ROULEMENT</th>
                <th className="num">SOLDE PHYSIQUE</th>
                <th className="num">LOGICIEL</th>
                <th className="num">ÉCART</th>
                <th>STATUT</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, i) => {
                const hasAnomaly = Math.abs(l.ecart) > 100;
                return (
                  <tr key={i} className={hasAnomaly ? 'cm-row-alert' : ''}>
                    <td>
                      <div className="cm-societe-cell">
                        <span className="cm-dot" style={{ background: CM_COLORS[i % CM_COLORS.length] }} />
                        <strong>{l.societe}</strong>
                      </div>
                    </td>
                    <td className="num">{fmoney(l.coffre)}</td>
                    <td className="num">{l.fonds_roulement ? fmoney(l.fonds_roulement) : <span style={{color:'#ccc'}}>—</span>}</td>
                    <td className="num">{fmoney(l.solde_caisses)}</td>
                    <td className="num">{fmoney(l.logiciel)}</td>
                    <td className={`num ${hasAnomaly ? 'neg' : 'pos'}`}>
                      {l.ecart !== 0 ? fnum(l.ecart) : <span style={{color:'#ccc'}}>—</span>}
                    </td>
                    <td><EcartBadge ecart={l.ecart} /></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td><strong>TOTAL GÉNÉRAL</strong></td>
                <td className="num"><strong>{fmoney(report.total_coffre)}</strong></td>
                <td className="num"><strong>{fmoney(report.total_fonds_roulement)}</strong></td>
                <td className="num"><strong>{fmoney(report.total_solde_caisses)}</strong></td>
                <td className="num"><strong>{fmoney(report.total_logiciel)}</strong></td>
                <td className={`num ${ecartOk ? 'pos' : 'neg'}`}><strong>{fnum(report.total_ecart)}</strong></td>
                <td><EcartBadge ecart={report.total_ecart} /></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      </div>}
    </section>
  );
}

// ── Dashboard ────────────────────────────────────────────────────────────────

function TresDashboard({ session, onLogout, onBack }) {
  const [entitiesMap, setEntitiesMap] = useState(() => normalizeEntityMap(loadStore(LS_ENTITIES, null)) || {});
  const [trendsMap, setTrendsMap] = useState(() => normalizeTrendsMap(loadStore(LS_TRENDS, null)) || {});
  const [colorsMap, setColorsMap] = useState(() => normalizeColorsMap(loadStore(LS_COLORS, null)) || {});
  const [caissesReports, setCaissesReports] = useState(() => loadStore(LS_CAISSES) || []);
  const [selectedEntityKey, setSelectedEntityKey] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null); // null = latest
  const [importToast, setImportToast] = useState(null);
  const importRef = useRef();

  const [cloudLoading, setCloudLoading] = useState(false);
  const [scatterZoom, setScatterZoom] = useState(1);
  const isAnalyst = session.role === 'ANALYST';

  // Load from Supabase on mount
  useEffect(() => {
    if (!cloudEnabled) return;
    setCloudLoading(true);
    loadTreasuryReports().then(rows => {
      if (!rows.length) { setCloudLoading(false); return; }
      const newEnt = {};
      const newTrn = {};
      const newCol = {};
      for (const r of rows) {
        const dateLabel = r.report_date;
        if (!newEnt[r.key] || r.report_date_iso > (newEnt[r.key]._iso || '')) {
          newEnt[r.key] = { ...r, _iso: r.report_date_iso };
        }
        if (!newTrn[r.key]) newTrn[r.key] = [];
        const existing = newTrn[r.key].find(p => p.date === dateLabel);
        if (existing) {
          existing.total += r.solde_final;
          existing.recettes += r.total_recette;
          existing.depenses += r.total_depense;
        } else {
          newTrn[r.key].push({ date: dateLabel, total: r.solde_final, recettes: r.total_recette, depenses: r.total_depense });
        }
        if (!newCol[r.key]) newCol[r.key] = assignColor(r.key, newCol);
      }
      Object.values(newTrn).forEach(arr => arr.sort((a, b) => a.date.localeCompare(b.date)));
      Object.values(newEnt).forEach(e => delete e._iso);
      setEntitiesMap(newEnt);
      setTrendsMap(newTrn);
      setColorsMap(newCol);
      setCloudLoading(false);
    }).catch(() => setCloudLoading(false));
  }, []);

  const handleResetAll = () => {
    if (!window.confirm('Supprimer toutes les données ? Cette action est irréversible.')) return;
    [LS_ENTITIES, LS_TRENDS, LS_COLORS, LS_LAST_DATE, LS_CAISSES].forEach(k => localStorage.removeItem(k));
    setEntitiesMap({});
    setTrendsMap({});
    setColorsMap({});
    setCaissesReports([]);
    setSelectedEntityKey(null);
    setSelectedDate(null);
    if (cloudEnabled) deleteTreasuryReports().catch(() => {});
  };

  // Persist on change
  useEffect(() => { saveStore(LS_ENTITIES, entitiesMap); }, [entitiesMap]);
  useEffect(() => { saveStore(LS_TRENDS, trendsMap); }, [trendsMap]);
  useEffect(() => { saveStore(LS_COLORS, colorsMap); }, [colorsMap]);
  useEffect(() => { saveStore(LS_CAISSES, caissesReports); }, [caissesReports]);

  // All available dates from trend data (sorted)
  const allDates = useMemo(() => {
    const set = new Set();
    Object.values(trendsMap).forEach(arr => arr.forEach(pt => set.add(pt.date)));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [trendsMap]);

  const latestDate = allDates[allDates.length - 1] || null;
  const activeDate = selectedDate || latestDate;

  // Entities for the selected date: use real entity data for latest, reconstruct from trend for historical
  const entities = useMemo(() => {
    if (!activeDate || activeDate === latestDate) {
      return Object.values(entitiesMap).sort((a, b) => b.solde_final - a.solde_final);
    }
    // Historical: reconstruct from trend snapshots
    return Object.entries(trendsMap)
      .map(([key, arr]) => {
        const pt = arr.find(p => p.date === activeDate);
        if (!pt) return null;
        const base = entitiesMap[key] || {};
        return {
          key,
          name: base.name || key,
          solde_initial: 0,
          total_recette: pt.recettes,
          total_depense: pt.depenses,
          solde_final: pt.total,
          balance: 0,
          comptes: [],
          report_date: activeDate,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.solde_final - a.solde_final);
  }, [entitiesMap, trendsMap, activeDate, latestDate]);

  const trendData = useMemo(() => {
    const byDate = {};
    Object.values(trendsMap).forEach(arr => {
      arr.forEach(pt => {
        if (!byDate[pt.date]) byDate[pt.date] = { date: pt.date, total: 0, recettes: 0, depenses: 0 };
        byDate[pt.date].total    += pt.total;
        byDate[pt.date].recettes += pt.recettes;
        byDate[pt.date].depenses += pt.depenses;
      });
    });
    return Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
  }, [trendsMap]);

  const totalSolde    = entities.reduce((s, e) => s + e.solde_final, 0);
  const totalRecettes = entities.reduce((s, e) => s + e.total_recette, 0);
  const totalDepenses = entities.reduce((s, e) => s + e.total_depense, 0);
  const netFlux = totalRecettes - totalDepenses;

  const lastDate = entities.reduce((d, e) => (!d || e.report_date > d ? e.report_date : d), null) || activeDate || '—';

  const selectedEntity = selectedEntityKey
    ? entities.find(e => e.key === selectedEntityKey) || entitiesMap[selectedEntityKey] || null
    : null;

  const handleImportFiles = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;

    let newEnt = { ...entitiesMap };
    let newTrn = { ...trendsMap };
    let newCol = { ...colorsMap };
    let newCaisses = [...caissesReports];
    let added = 0, updated = 0, caisseAdded = 0, errors = 0;

    for (const file of files) {
      try {
        const text = await file.text();
        const json = JSON.parse(text);

        // Caisse Manager report
        if (json.schema === 'caisse-manager-v1') {
          const dateLabel = parseDateLabel(json.report_date);
          const EXCLUDED_CAISSES = ['AUTOMOBILE 01', 'AUTOMOBILE 02'];
          const filteredLignes = (json.lignes || []).filter(l =>
            (l.solde_caisses !== 0 || l.logiciel !== 0 || l.coffre !== 0 || l.fonds_roulement !== 0) &&
            !EXCLUDED_CAISSES.includes((l.societe || '').trim().toUpperCase())
          );
          const filtered = { ...json, lignes: filteredLignes, report_date: dateLabel };
          const without = newCaisses.filter(r => r.report_date !== dateLabel);
          newCaisses = [...without, filtered]
            .sort((a, b) => a.report_date.localeCompare(b.report_date));
          caisseAdded++;
          continue;
        }

        // Multi-entity report: has entities array — split into individual imports
        if (json.entities && Array.isArray(json.entities)) {
          const reportDate = json.report_date || json.periode_au || '';
          for (const entity of json.entities) {
            const single = {
              schema: 'treasury-v1',
              report_date: reportDate,
              periode_du: json.periode_du || null,
              periode_au: json.periode_au || null,
              key: entity.key,
              name: entity.name,
              solde_initial: entity.solde_initial ?? 0,
              total_recette: entity.total_recette ?? 0,
              total_depense: entity.total_depense ?? 0,
              solde_final: entity.solde_final ?? 0,
              balance: entity.balance ?? 0,
              nombre_comptes: entity.nombre_comptes ?? 0,
              nombre_transactions: entity.nombre_transactions ?? 0,
              comptes: entity.comptes || [],
            };
            const result = mergeImportedJson(single, newEnt, newTrn, newCol);
            if (result.skipped) continue;
            if (result.error) { errors++; continue; }
            newEnt = result.newEntities;
            newTrn = result.newTrends;
            newCol = result.newColors;
            result.isNew ? added++ : updated++;
          }
          continue;
        }

        // Single entity with schema treasury-v1 (or legacy format)
        const singleJson = json.schema === 'treasury-v1' ? json : { ...json, schema: 'treasury-v1' };
        const result = mergeImportedJson(singleJson, newEnt, newTrn, newCol);
        if (result.skipped) continue;
        if (result.error) { errors++; continue; }
        newEnt = result.newEntities;
        newTrn = result.newTrends;
        newCol = result.newColors;
        result.isNew ? added++ : updated++;
      } catch { errors++; }
    }

    setEntitiesMap(newEnt);
    setTrendsMap(newTrn);
    setColorsMap(newCol);
    setCaissesReports(newCaisses);

    // Sync imported entities to Supabase
    if (cloudEnabled) {
      for (const file of files) {
        try {
          const text = await file.text();
          const json = JSON.parse(text);
          if (json.entities && Array.isArray(json.entities)) {
            const reportDate = json.report_date || json.periode_au || '';
            const iso = toIsoDate(reportDate);
            if (iso) {
              for (const entity of json.entities) {
                const single = { schema: 'treasury-v1', report_date: reportDate, key: entity.key, name: entity.name, solde_initial: entity.solde_initial ?? 0, total_recette: entity.total_recette ?? 0, total_depense: entity.total_depense ?? 0, solde_final: entity.solde_final ?? 0, comptes: entity.comptes || [] };
                const normalized = { ...single, key: normalizeKey(single.key, single.name), name: normalizeName(single.name, single.key) };
                upsertTreasuryReport(normalized, iso).catch(() => {});
              }
            }
          } else if (json.schema === 'treasury-v1' && json.key) {
            const iso = toIsoDate(json.report_date);
            const normalized = { ...json, key: normalizeKey(json.key, json.name), name: normalizeName(json.name, json.key) };
            if (iso) upsertTreasuryReport(normalized, iso).catch(() => {});
          }
        } catch {}
      }
    }

    const parts = [];
    if (added)       parts.push(`${added} nouvelle${added > 1 ? 's' : ''} société${added > 1 ? 's' : ''}`);
    if (updated)     parts.push(`${updated} mise${updated > 1 ? 's' : ''} à jour`);
    if (caisseAdded) parts.push(`${caisseAdded} rapport caisses`);
    if (errors)      parts.push(`${errors} erreur${errors > 1 ? 's' : ''}`);
    setImportToast({ msg: parts.join(' · '), type: errors && !added && !updated && !caisseAdded ? 'error' : 'success' });
    setTimeout(() => setImportToast(null), 4000);
  };

  return (
    <div className="app-shell">
      {/* Hidden file input for JSON import */}
      <input
        ref={importRef}
        type="file"
        accept=".json"
        multiple
        hidden
        onChange={handleImportFiles}
      />

      {/* Header */}
      <header className="app-header tres-app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand compact">
            <div className="brand-mark"><img src={`${import.meta.env.BASE_URL}abidi-logo.png`} alt="Groupe ABIDI" /></div>
            <div><span>GROUPE ABIDI</span><strong>Trésorerie</strong></div>
          </div>
        </div>
        <div className="header-actions">
          {isAnalyst && (
            <button className="header-import tres-import-btn" onClick={() => importRef.current?.click()}>
              <Upload size={17} /><span>Importer JSON</span>
            </button>
          )}
          {isAnalyst && (
            <button className="header-import tres-reset-btn" onClick={handleResetAll} title="Supprimer toutes les données">
              <Trash2 size={16} /><span>Réinitialiser</span>
            </button>
          )}
          <div className="user-chip">
            <div><strong>{session.full_name}</strong><small>{isAnalyst ? 'Analyste' : 'Manager'}</small></div>
            <span>{session.full_name?.charAt(0) || 'A'}</span>
          </div>
          <button className="icon-button" onClick={onLogout} aria-label="Déconnexion"><LogOut size={18} /></button>
          <button className="tres-back-btn" onClick={onBack}><ArrowLeft size={15} /> Portail</button>
        </div>
      </header>

      {/* Import toast */}
      {importToast && (
        <div className={`toast ${importToast.type}`} style={{ zIndex: 200 }}>
          <span>{importToast.msg}</span>
          <button onClick={() => setImportToast(null)}><X size={14} /></button>
        </div>
      )}

      <main className="app-main tres-main">
        {selectedEntity ? (
          /* ── Detail view ── */
          <EntityDetailView
            entity={selectedEntity}
            color={colorsMap[selectedEntity.key] || C.blue}
            trendData={trendsMap[selectedEntity.key] || []}
            onBack={() => setSelectedEntityKey(null)}
          />
        ) : (
          /* ── Main list view ── */
          <>
            {/* Hero — compact bar */}
            <section className="tres-hero">
              <div className="tres-hero-copy">
                <span className="eyebrow"><CalendarDays size={13} /> Rapport du {lastDate}</span>
                <h1>Trésorerie — synthèse journalière</h1>
                <p>Brouillard de caisse · {entities.length} société{entities.length > 1 ? 's' : ''} · Groupe ABIDI</p>
              </div>
              <div className="tres-hero-right">
                <div className="tres-hero-score">
                  <small>Solde total caisses</small>
                  <strong>{fshort(totalSolde)}</strong>
                  <span>DA — {entities.length} entité{entities.length > 1 ? 's' : ''}</span>
                </div>
                {allDates.length > 0 && (
                  <div className="tres-hero-date">
                    <label htmlFor="tres-date-select"><CalendarDays size={12} /> Date :</label>
                    <div className="tres-date-select-wrap">
                      <select
                        id="tres-date-select"
                        className="tres-date-select"
                        value={activeDate || ''}
                        onChange={e => setSelectedDate(e.target.value === latestDate ? null : e.target.value || null)}
                      >
                        {[...allDates].reverse().map(d => (
                          <option key={d} value={d}>
                            {d}{d === latestDate ? '  ✓ Dernier rapport' : ''}
                          </option>
                        ))}
                      </select>
                      <CalendarDays size={12} className="tres-date-select-icon" />
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Global KPIs */}
            <div className="tres-kpi-row">
              <KpiCard icon={Wallet} label="Solde total caisses" value={fshort(totalSolde) + ' DA'} sub={entities.length + ' sociétés'} tone="ink" />
              <KpiCard icon={TrendingUp} label="Total recettes du jour" value={fshort(totalRecettes) + ' DA'} tone="green" up={true} />
              <KpiCard icon={TrendingDown} label="Total dépenses du jour" value={fshort(totalDepenses) + ' DA'} tone="red" up={false} />
              <KpiCard icon={Scale} label="Flux net du jour" value={(netFlux >= 0 ? '+' : '') + fshort(netFlux) + ' DA'} tone={netFlux >= 0 ? 'green' : 'red'} />
            </div>
            {/* Extended KPIs */}
            {(() => {
              const tData = Object.values(trendsMap).flat();
              const days = [...new Set(tData.map(d => d.date))];
              if (days.length < 1) return null;
              const totalRec = tData.reduce((s, d) => s + d.recettes, 0);
              const totalDep = tData.reduce((s, d) => s + d.depenses, 0);
              const avgRec = totalRec / days.length;
              const avgDep = totalDep / days.length;
              const ratio = totalDep > 0 ? totalRec / totalDep : 0;
              const dayNets = days.map(date => {
                const pts = tData.filter(d => d.date === date);
                return pts.reduce((s, d) => s + d.recettes - d.depenses, 0);
              });
              const positiveDays = dayNets.filter(n => n >= 0).length;
              const negativeDays = days.length - positiveDays;
              return (
                <div className="tres-kpi-row">
                  <KpiCard icon={TrendingUp} label="Moy. recettes / jour" value={fshort(avgRec) + ' DA'} sub={days.length + ' jours'} tone="green" />
                  <KpiCard icon={TrendingDown} label="Moy. dépenses / jour" value={fshort(avgDep) + ' DA'} sub={days.length + ' jours'} tone="red" />
                  <KpiCard icon={Scale} label="Ratio Rec / Dép" value={ratio.toFixed(2) + 'x'} sub={ratio >= 1 ? 'Excédentaire' : 'Déficitaire'} tone={ratio >= 1 ? 'green' : 'red'} />
                  <KpiCard icon={CalendarDays} label="Jours + / −" value={positiveDays + ' / ' + negativeDays} sub={'sur ' + days.length + ' jours'} tone={positiveDays >= negativeDays ? 'green' : 'red'} />
                </div>
              );
            })()}

            {/* Caisse Manager section — masked by default */}
            {caissesReports.length > 0 && (
              <CaisseManagerSection reports={caissesReports} />
            )}

            {/* Section — Sociétés */}
            <div className="tres-section-label">
              <Building2 size={13} />
              <span>Sociétés — Brouillard de caisse</span>
              <span className="tres-section-count">{entities.length}</span>
            </div>

            {/* Entity grid — dynamic */}
            <div className="ent-sum-grid">
              {entities.map((e) => (
                <EntitySummaryCard
                  key={e.key}
                  entity={e}
                  color={colorsMap[e.key] || C.blue}
                  onClick={() => setSelectedEntityKey(e.key)}
                />
              ))}
            </div>

            {/* Section — Analyse */}
            <div className="tres-section-label" style={{ marginTop: 28 }}>
              <TrendingUp size={13} />
              <span>Analyse décisionnelle — Trésorerie groupe</span>
              <span className="tres-section-count">{trendData.length}j</span>
            </div>

            {/* ── Analysis block ── */}
            {(() => {
              if (trendData.length === 0) return null;
              const first = trendData[0], last = trendData[trendData.length - 1];
              const variation7j = last.total - first.total;
              const netFluxData = trendData.map(d => ({ date: d.date, net: d.recettes - d.depenses, recettes: d.recettes, depenses: d.depenses }));
              const avgNet = netFluxData.reduce((s, d) => s + d.net, 0) / netFluxData.length;
              const peakDay = trendData.reduce((best, d) => d.total > best.total ? d : best, trendData[0]);
              const lowDay  = trendData.reduce((low,  d) => d.total < low.total  ? d : low,  trendData[0]);
              const bestFlux = netFluxData.reduce((b, d) => d.net > b.net ? d : b, netFluxData[0]);
              const worstFlux = netFluxData.reduce((w, d) => d.net < w.net ? d : w, netFluxData[0]);

              // Concentration: entity share of latest total
              const concentrationData = [...entities]
                .sort((a, b) => b.solde_final - a.solde_final)
                .map((e, i) => ({
                  name: e.name.length > 20 ? e.name.slice(0, 19) + '…' : e.name,
                  value: e.solde_final,
                  pct: totalSolde > 0 ? (e.solde_final / totalSolde) * 100 : 0,
                  fill: (colorsMap[e.key] || COLOR_POOL[i % COLOR_POOL.length]),
                }));

              // Entity performance: variation first→last day in trend
              const entityPerf = Object.entries(trendsMap)
                .map(([key, arr]) => {
                  if (arr.length < 2) return null;
                  const f = arr[0], l = arr[arr.length - 1];
                  const delta = l.total - f.total;
                  const name = (entitiesMap[key]?.name || key);
                  return { key, name: name.length > 18 ? name.slice(0, 17) + '…' : name, delta, pct: f.total > 0 ? (delta / f.total) * 100 : 0, fill: delta >= 0 ? C.green : C.red };
                })
                .filter(Boolean)
                .sort((a, b) => b.delta - a.delta);

              // ── Alertes automatiques ──────────────────────────────────
              const alertes = [];

              // Concentration risk
              const topEntity = concentrationData[0];
              if (topEntity && topEntity.pct > 60)
                alertes.push({ sev: 'warn', icon: 'conc', title: 'Risque de concentration', msg: `${topEntity.name} détient ${topEntity.pct.toFixed(0)}% du solde groupe. Une défaillance unique impacte toute la trésorerie.` });

              // Declining entities (3 consecutive days down)
              Object.entries(trendsMap).forEach(([key, arr]) => {
                if (arr.length < 3) return;
                const last3 = arr.slice(-3);
                if (last3[0].total > last3[1].total && last3[1].total > last3[2].total) {
                  const name = entitiesMap[key]?.name || key;
                  const delta = last3[2].total - last3[0].total;
                  alertes.push({ sev: 'warn', icon: 'trend', title: `${name}`, msg: `Solde en baisse 3 jours consécutifs : ${fshort(Math.abs(delta))} DA de perte sur ${last3.length} jours.` });
                }
              });

              // Cash burn — days remaining per entity
              const joursData = Object.entries(trendsMap).map(([key, arr]) => {
                const totalDep = arr.reduce((s, d) => s + d.depenses, 0);
                const avgDailyDep = arr.length > 0 ? totalDep / arr.length : 0;
                const entity = entitiesMap[key];
                const solde = entity?.solde_final ?? 0;
                const jours = avgDailyDep > 1000 ? Math.round(solde / avgDailyDep) : null;
                const name = (entity?.name || key);
                if (jours !== null && jours < 30)
                  alertes.push({ sev: jours < 7 ? 'crit' : 'warn', icon: 'clock', title: `${name}`, msg: `Seulement ${jours} jour${jours > 1 ? 's' : ''} de trésorerie au rythme actuel (${fshort(avgDailyDep)} DA/j de dépenses).` });
                return {
                  name: name.length > 20 ? name.slice(0, 19) + '…' : name,
                  fullName: name, jours, avgDailyDep, solde,
                  fill: jours === null ? '#b0a89e' : jours < 30 ? C.red : jours < 90 ? C.gold : C.green,
                  inactive: avgDailyDep < 1000,
                };
              }).sort((a, b) => {
                if (a.inactive && !b.inactive) return 1;
                if (!a.inactive && b.inactive) return -1;
                return (a.jours ?? 999) - (b.jours ?? 999);
              });

              // Dormant entities
              Object.entries(trendsMap).forEach(([key, arr]) => {
                const totalRec = arr.reduce((s, d) => s + d.recettes, 0);
                const totalDep = arr.reduce((s, d) => s + d.depenses, 0);
                if (totalRec === 0 && totalDep === 0 && arr.length >= 3) {
                  const name = entitiesMap[key]?.name || key;
                  alertes.push({ sev: 'info', icon: 'dormant', title: `${name}`, msg: `Aucune transaction sur ${arr.length} jours. Vérifier l'activité de cette entité.` });
                }
              });

              // Negative flux trend (last 3 days all negative net)
              if (trendData.length >= 3) {
                const last3 = trendData.slice(-3);
                const allNeg = last3.every(d => d.recettes - d.depenses < 0);
                if (allNeg) alertes.push({ sev: 'warn', icon: 'trend', title: 'Flux groupe négatif', msg: `Le groupe a des sorties nettes supérieures aux entrées sur les 3 derniers jours.` });
              }

              // ── Flux net cumulé ───────────────────────────────────────
              let cum = 0;
              const cumFlux = trendData.map(d => {
                cum += d.recettes - d.depenses;
                return { date: d.date, cumul: cum, net: d.recettes - d.depenses };
              });
              const cumFinal = cumFlux[cumFlux.length - 1]?.cumul ?? 0;

              // ── Activité scatter (recettes vs dépenses sur la période) ─
              const activityData = Object.entries(trendsMap).map(([key, arr]) => {
                const totalRec = arr.reduce((s, d) => s + d.recettes, 0);
                const totalDep = arr.reduce((s, d) => s + d.depenses, 0);
                const name = entitiesMap[key]?.name || key;
                return { name: name.length > 18 ? name.slice(0, 17) + '…' : name, fullName: name, recettes: totalRec, depenses: totalDep, fill: colorsMap[key] || '#888', net: totalRec - totalDep };
              });
              const maxActivity = Math.max(...activityData.map(d => Math.max(d.recettes, d.depenses)), 1);

              return (
                <>
                  {/* ── 1. ROW: Solde + Flux net cumulé ── */}
                  <div className="an-charts-row">
                    {/* Solde groupe — évolution */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div><span>Évolution</span><h2>Solde total groupe</h2></div>
                        <small>{entities.length} entités · {trendData.length}j</small>
                      </header>
                      <div className="chart-wrap">
                        <ResponsiveContainer width="100%" height={230}>
                          <AreaChart data={trendData} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                            <defs>
                              <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={C.red} stopOpacity={0.18}/>
                                <stop offset="95%" stopColor={C.red} stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4"/>
                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10 }}/>
                            <YAxis axisLine={false} tickLine={false} tickFormatter={fshort} tick={{ fontSize: 9 }}/>
                            <Tooltip content={<ChartTooltip money />}/>
                            <ReferenceLine y={first.total} stroke="#c8bfb5" strokeDasharray="5 3" strokeWidth={1}
                              label={{ value: 'Début', position: 'insideTopLeft', fontSize: 8, fill: '#b0a090' }}/>
                            {activeDate && <ReferenceLine x={activeDate} stroke={C.gold} strokeWidth={2} strokeDasharray="4 3"/>}
                            <Area type="monotone" dataKey="total" name="Solde total" stroke={C.red} strokeWidth={2.5}
                              fill="url(#gTotal)" dot={{ r: 3, fill: C.red, strokeWidth: 0 }} activeDot={{ r: 5 }}/>
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </article>

                    {/* Flux net cumulé — the most decisive cash flow signal */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div>
                          <span>Flux cumulé</span>
                          <h2>Accumulation nette sur la période</h2>
                        </div>
                        <span className={`an-cum-badge ${cumFinal >= 0 ? 'pos' : 'neg'}`}>
                          {cumFinal >= 0 ? '+' : ''}{fshort(cumFinal)} DA
                        </span>
                      </header>
                      <div className="chart-wrap">
                        <ResponsiveContainer width="100%" height={230}>
                          <AreaChart data={cumFlux} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                            <defs>
                              <linearGradient id="gCum" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={cumFinal >= 0 ? C.green : C.red} stopOpacity={0.2}/>
                                <stop offset="95%" stopColor={cumFinal >= 0 ? C.green : C.red} stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4"/>
                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10 }}/>
                            <YAxis axisLine={false} tickLine={false} tickFormatter={v => (v >= 0 ? '+' : '') + fshort(v)} tick={{ fontSize: 9 }}/>
                            <Tooltip formatter={(v) => [(v >= 0 ? '+' : '') + fmoney(v) + ' DA', 'Flux cumulé']} labelFormatter={l => `Au ${l}`}/>
                            <ReferenceLine y={0} stroke="#c8bfb5" strokeWidth={1.5} label={{ value: 'Équilibre', position: 'insideTopLeft', fontSize: 8, fill: '#b0a090' }}/>
                            <Area type="monotone" dataKey="cumul" name="Flux cumulé"
                              stroke={cumFinal >= 0 ? C.green : C.red} strokeWidth={2.5}
                              fill="url(#gCum)" dot={{ r: 3, fill: cumFinal >= 0 ? C.green : C.red, strokeWidth: 0 }} activeDot={{ r: 5 }}/>
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="an-cum-note">
                        {cumFinal >= 0
                          ? `✓ Le groupe a généré un excédent net de ${fshort(cumFinal)} DA sur la période.`
                          : `⚠ Le groupe a consommé ${fshort(Math.abs(cumFinal))} DA de trésorerie nette sur la période.`}
                      </div>
                    </article>
                  </div>

                  {/* ── 2. ROW: Jours de trésorerie + Matrice d'activité ── */}
                  <div className="an-charts-row">
                    {/* Répartition des soldes par entité — Donut */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div>
                          <span>Répartition</span>
                          <h2>Soldes par entité</h2>
                        </div>
                        <small>% du solde total groupe</small>
                      </header>
                      <div className="chart-wrap">
                        {(() => {
                          const DONUT_COLORS = ['#2d5f4a','#3a8a5c','#c99715','#c4653a','#2d5f8a','#7a3024','#5a7a3a','#4a3a7a','#8a4a2a','#3f6f68','#6a7a2a'];
                          const pieData = entities
                            .filter(e => (e.solde_final || 0) > 0)
                            .map(e => ({ name: e.name || e.key, value: e.solde_final || 0 }))
                            .sort((a, b) => b.value - a.value);
                          const totalSoldeAll = pieData.reduce((s, d) => s + d.value, 0);
                          return pieData.length > 0 ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <ResponsiveContainer width="55%" height={260}>
                                <PieChart>
                                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                                    innerRadius={55} outerRadius={100} paddingAngle={2} strokeWidth={0}
                                    style={{ cursor: 'pointer' }}
                                    onClick={(_, idx) => { const e = entities.find(ent => ent.name === pieData[idx]?.name); if (e) setSelectedEntityKey(e.key); }}>
                                    {pieData.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]}/>)}
                                  </Pie>
                                  <Tooltip formatter={(v) => fnum(v) + ' DA'}/>
                                </PieChart>
                              </ResponsiveContainer>
                              <div style={{ flex: 1, fontSize: 11, lineHeight: '20px' }}>
                                {pieData.map((d, i) => {
                                  const pct = totalSoldeAll > 0 ? ((d.value / totalSoldeAll) * 100).toFixed(1) : '0';
                                  return (
                                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, cursor: 'pointer', borderRadius: 4, padding: '2px 4px' }}
                                      onClick={() => { const e = entities.find(ent => ent.name === d.name); if (e) setSelectedEntityKey(e.key); }}
                                      onMouseEnter={ev => ev.currentTarget.style.background = '#f5f0eb'}
                                      onMouseLeave={ev => ev.currentTarget.style.background = 'transparent'}>
                                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: DONUT_COLORS[i % DONUT_COLORS.length], flexShrink: 0 }}/>
                                      <span style={{ color: '#5a524a', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
                                      <span style={{ fontWeight: 600, color: '#3a3228', whiteSpace: 'nowrap' }}>{pct}%</span>
                                    </div>
                                  );
                                })}
                                <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid #e0dbd4', fontWeight: 600, color: '#2d5f4a', fontSize: 12 }}>
                                  Total: {fnum(totalSoldeAll)} DA
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div style={{ padding: 40, textAlign: 'center', color: '#8f847c', fontSize: 13 }}>Aucune donnée disponible</div>
                          );
                        })()}
                      </div>
                    </article>

                    {/* Matrice d'activité — scatter recettes vs dépenses */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div>
                          <span>Matrice d'activité</span>
                          <h2>Recettes vs Dépenses — {trendData.length} jours</h2>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button className="icon-button" onClick={() => setScatterZoom(z => Math.min(z * 1.5, 10))} title="Zoom in"><ZoomIn size={16}/></button>
                          <button className="icon-button" onClick={() => setScatterZoom(z => Math.max(z / 1.5, 0.5))} title="Zoom out"><ZoomOut size={16}/></button>
                          {scatterZoom !== 1 && <button className="icon-button" onClick={() => setScatterZoom(1)} title="Reset" style={{ fontSize: 9 }}>1:1</button>}
                          <small style={{ marginLeft: 4 }}>par entité · DA cumulé</small>
                        </div>
                      </header>
                      <div className="chart-wrap" style={{ position: 'relative' }}>
                        <div className="an-scatter-labels">
                          <span className="an-quad-tl">Encaissement élevé / Dépenses faibles<br/><small>→ Excédentaire</small></span>
                          <span className="an-quad-tr">Forte activité bilatérale<br/><small>→ À surveiller</small></span>
                          <span className="an-quad-bl">Peu actif<br/><small>→ Dormant</small></span>
                          <span className="an-quad-br">Dépenses élevées / Peu de recettes<br/><small>→ Déficitaire</small></span>
                        </div>
                        <ResponsiveContainer width="100%" height={260}>
                          <ScatterChart margin={{ top: 20, right: 20, left: -10, bottom: 10 }}>
                            <CartesianGrid stroke="#eee7df" strokeDasharray="4 4"/>
                            <XAxis type="number" dataKey="recettes" name="Recettes" axisLine={false} tickLine={false}
                              domain={[0, maxActivity / scatterZoom]}
                              tickFormatter={fshort} tick={{ fontSize: 9, fill: '#8f847c' }} label={{ value: 'Recettes →', position: 'insideBottomRight', fontSize: 9, fill: '#8f847c', offset: -4 }}/>
                            <YAxis type="number" dataKey="depenses" name="Dépenses" axisLine={false} tickLine={false}
                              domain={[0, maxActivity / scatterZoom]}
                              tickFormatter={fshort} tick={{ fontSize: 9, fill: '#8f847c' }} label={{ value: '↑ Dépenses', angle: -90, position: 'insideTopLeft', fontSize: 9, fill: '#8f847c', offset: 10 }}/>
                            <ZAxis range={[80, 80]}/>
                            <Tooltip cursor={{ strokeDasharray: '3 3' }}
                              content={({ active, payload }) => {
                                if (!active || !payload?.length) return null;
                                const d = payload[0].payload;
                                return (
                                  <div className="cm-tooltip">
                                    <div className="cm-tooltip-title">{d.fullName}</div>
                                    <div className="cm-tooltip-row"><span style={{color: C.green}}>Recettes</span><span>{fmoney(d.recettes)} DA</span></div>
                                    <div className="cm-tooltip-row"><span style={{color: C.red}}>Dépenses</span><span>{fmoney(d.depenses)} DA</span></div>
                                    <div className="cm-tooltip-row"><span>Net</span><span style={{color: d.net >= 0 ? C.green : C.red}}>{d.net >= 0 ? '+' : ''}{fmoney(d.net)} DA</span></div>
                                  </div>
                                );
                              }}/>
                            <ReferenceLine x={maxActivity / scatterZoom / 2} stroke="#ddd" strokeDasharray="6 3" strokeWidth={1}/>
                            <ReferenceLine y={maxActivity / scatterZoom / 2} stroke="#ddd" strokeDasharray="6 3" strokeWidth={1}/>
                            <Scatter data={activityData} shape={(props) => {
                              const { cx, cy, payload } = props;
                              return (
                                <g>
                                  <circle cx={cx} cy={cy} r={10} fill={payload.fill} fillOpacity={0.8} stroke={payload.fill} strokeWidth={1.5}/>
                                  <text x={cx} y={cy - 15} textAnchor="middle" fontSize={8} fill="#5a4f47" fontWeight={700}>{payload.name.split(' ')[0]}</text>
                                </g>
                              );
                            }}/>
                          </ScatterChart>
                        </ResponsiveContainer>
                      </div>
                    </article>
                  </div>

                  {/* ── 3. ROW: Comparaison J vs J-1 + Top mouvements ── */}
                  <div className="an-charts-row">
                    {/* Comparaison J vs J-1 */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div>
                          <span>Comparaison</span>
                          <h2>Variation J vs J-1</h2>
                        </div>
                        <small>par entité</small>
                      </header>
                      <div className="chart-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
                        {(() => {
                          const compData = Object.entries(trendsMap).map(([key, arr]) => {
                            if (arr.length < 2) return null;
                            const today = arr[arr.length - 1];
                            const yesterday = arr[arr.length - 2];
                            const name = entitiesMap[key]?.name || key;
                            return {
                              name: name.length > 18 ? name.slice(0, 17) + '…' : name,
                              fullName: name,
                              key,
                              soldeDelta: today.total - yesterday.total,
                              recDelta: today.recettes - yesterday.recettes,
                              depDelta: today.depenses - yesterday.depenses,
                              soldeToday: today.total,
                            };
                          }).filter(Boolean).sort((a, b) => b.soldeDelta - a.soldeDelta);

                          if (!compData.length) return <div style={{ padding: 30, textAlign: 'center', color: '#8f847c', fontSize: 12 }}>Pas assez de données (min 2 jours)</div>;

                          return (
                            <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                              <thead>
                                <tr style={{ borderBottom: '2px solid #e8e2da', color: '#8f847c', fontSize: 10 }}>
                                  <th style={{ textAlign: 'left', padding: '6px 8px' }}>Entité</th>
                                  <th style={{ textAlign: 'right', padding: '6px 8px' }}>Δ Solde</th>
                                  <th style={{ textAlign: 'right', padding: '6px 8px' }}>Δ Recettes</th>
                                  <th style={{ textAlign: 'right', padding: '6px 8px' }}>Δ Dépenses</th>
                                </tr>
                              </thead>
                              <tbody>
                                {compData.map((d, i) => (
                                  <tr key={i} style={{ borderBottom: '1px solid #f0ebe4', cursor: 'pointer' }}
                                    onClick={() => setSelectedEntityKey(d.key)}
                                    onMouseEnter={ev => ev.currentTarget.style.background = '#f9f6f2'}
                                    onMouseLeave={ev => ev.currentTarget.style.background = 'transparent'}>
                                    <td style={{ padding: '6px 8px', fontWeight: 500, color: '#3a3228' }}>{d.name}</td>
                                    <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 600, color: d.soldeDelta >= 0 ? C.green : C.red }}>
                                      {d.soldeDelta >= 0 ? '▲' : '▼'} {fshort(Math.abs(d.soldeDelta))}
                                    </td>
                                    <td style={{ padding: '6px 8px', textAlign: 'right', color: d.recDelta >= 0 ? C.green : C.red }}>
                                      {d.recDelta >= 0 ? '+' : ''}{fshort(d.recDelta)}
                                    </td>
                                    <td style={{ padding: '6px 8px', textAlign: 'right', color: d.depDelta <= 0 ? C.green : C.red }}>
                                      {d.depDelta >= 0 ? '+' : ''}{fshort(d.depDelta)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          );
                        })()}
                      </div>
                    </article>

                    {/* Top mouvements du jour */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div>
                          <span>Détail</span>
                          <h2>Top mouvements du jour</h2>
                        </div>
                        <small>{activeDate || lastDate}</small>
                      </header>
                      <div className="chart-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
                        {(() => {
                          const allTx = [];
                          entities.forEach(e => {
                            (e.comptes || []).forEach(c => {
                              (c.transactions || []).forEach(t => {
                                const amount = Math.max(t.debit || 0, t.credit || 0);
                                if (amount > 0) {
                                  allTx.push({
                                    entity: (e.name || '').length > 14 ? (e.name || '').slice(0, 13) + '…' : (e.name || ''),
                                    tiers: t.tiers || '—',
                                    motif: t.motif || '',
                                    amount,
                                    type: (t.debit || 0) > (t.credit || 0) ? 'recette' : 'depense',
                                    ref: t.ref || '',
                                  });
                                }
                              });
                            });
                          });
                          allTx.sort((a, b) => b.amount - a.amount);
                          const top = allTx.slice(0, 8);

                          if (!top.length) return <div style={{ padding: 30, textAlign: 'center', color: '#8f847c', fontSize: 12 }}>Aucune transaction disponible</div>;

                          return (
                            <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                              <thead>
                                <tr style={{ borderBottom: '2px solid #e8e2da', color: '#8f847c', fontSize: 10 }}>
                                  <th style={{ textAlign: 'left', padding: '6px 6px' }}>Entité</th>
                                  <th style={{ textAlign: 'left', padding: '6px 6px' }}>Tiers</th>
                                  <th style={{ textAlign: 'left', padding: '6px 6px' }}>Motif</th>
                                  <th style={{ textAlign: 'right', padding: '6px 6px' }}>Montant</th>
                                </tr>
                              </thead>
                              <tbody>
                                {top.map((t, i) => (
                                  <tr key={i} style={{ borderBottom: '1px solid #f0ebe4' }}>
                                    <td style={{ padding: '5px 6px', color: '#5a524a', fontSize: 10 }}>{t.entity}</td>
                                    <td style={{ padding: '5px 6px', fontWeight: 500, color: '#3a3228', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.tiers}</td>
                                    <td style={{ padding: '5px 6px', color: '#8f847c', fontSize: 10 }}>{t.motif}</td>
                                    <td style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 600, color: t.type === 'recette' ? C.green : C.red }}>
                                      {t.type === 'recette' ? '+' : '-'}{fnum(t.amount)} DA
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          );
                        })()}
                      </div>
                    </article>
                  </div>

                  {/* ── 5. ROW: Heatmap entités × jours ── */}
                  <div className="an-charts-row">
                    <article className="panel chart-panel" style={{ flex: '1 1 100%' }}>
                      <header className="panel-header">
                        <div>
                          <span>Vue temporelle</span>
                          <h2>Heatmap — Flux net par entité × jour</h2>
                        </div>
                        <div style={{ display: 'flex', gap: 10, fontSize: 10, alignItems: 'center' }}>
                          <span style={{ color: C.red }}>■ Déficit</span>
                          <span style={{ color: '#e8e2da' }}>■ Neutre</span>
                          <span style={{ color: C.green }}>■ Excédent</span>
                        </div>
                      </header>
                      <div className="chart-wrap" style={{ overflowX: 'auto' }}>
                        {(() => {
                          const entityKeys = Object.keys(trendsMap).filter(k => entitiesMap[k]);
                          const dates = [...new Set(entityKeys.flatMap(k => trendsMap[k].map(d => d.date)))].sort();
                          if (!dates.length || !entityKeys.length) return <div style={{ padding: 30, textAlign: 'center', color: '#8f847c', fontSize: 12 }}>Pas assez de données</div>;

                          const maxNet = Math.max(...entityKeys.flatMap(k => trendsMap[k].map(d => Math.abs(d.recettes - d.depenses))), 1);

                          const heatColor = (net) => {
                            if (net === 0) return '#f0ebe4';
                            const intensity = Math.min(Math.abs(net) / maxNet, 1);
                            if (net > 0) {
                              const r = Math.round(240 - intensity * 195);
                              const g = Math.round(235 - intensity * 97);
                              const b = Math.round(228 - intensity * 154);
                              return `rgb(${r},${g},${b})`;
                            } else {
                              const r = Math.round(240 - intensity * 44);
                              const g = Math.round(235 - intensity * 134);
                              const b = Math.round(228 - intensity * 170);
                              return `rgb(${r},${g},${b})`;
                            }
                          };

                          return (
                            <table style={{ width: '100%', fontSize: 9, borderCollapse: 'collapse', minWidth: dates.length * 44 + 120 }}>
                              <thead>
                                <tr>
                                  <th style={{ textAlign: 'left', padding: '4px 6px', color: '#8f847c', position: 'sticky', left: 0, background: '#fff', zIndex: 1 }}>Entité</th>
                                  {dates.map(d => <th key={d} style={{ padding: '4px 3px', color: '#8f847c', fontWeight: 400, minWidth: 38 }}>{d.slice(5)}</th>)}
                                </tr>
                              </thead>
                              <tbody>
                                {entityKeys.map(key => {
                                  const name = entitiesMap[key]?.name || key;
                                  const shortName = name.length > 14 ? name.slice(0, 13) + '…' : name;
                                  const trendMap = {};
                                  trendsMap[key].forEach(d => { trendMap[d.date] = d; });
                                  return (
                                    <tr key={key} style={{ cursor: 'pointer' }} onClick={() => setSelectedEntityKey(key)}>
                                      <td style={{ padding: '4px 6px', fontWeight: 500, color: '#3a3228', whiteSpace: 'nowrap', position: 'sticky', left: 0, background: '#fff', zIndex: 1 }}>{shortName}</td>
                                      {dates.map(d => {
                                        const point = trendMap[d];
                                        const net = point ? point.recettes - point.depenses : 0;
                                        return (
                                          <td key={d} style={{ padding: 2, textAlign: 'center' }} title={`${name} · ${d}\nNet: ${net >= 0 ? '+' : ''}${fnum(net)} DA`}>
                                            <div style={{ background: heatColor(net), borderRadius: 3, padding: '3px 2px', fontSize: 8, color: Math.abs(net) / maxNet > 0.4 ? '#fff' : '#5a524a', fontWeight: Math.abs(net) / maxNet > 0.3 ? 600 : 400 }}>
                                              {net !== 0 ? fshort(net) : '·'}
                                            </div>
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          );
                        })()}
                      </div>
                    </article>
                  </div>

                  {/* ── 6. ROW: Résumé des données importées (analyst only) ── */}
                  {isAnalyst && (() => {
                    const entityEntries = Object.entries(entitiesMap);
                    const entityCount = entityEntries.length;
                    const sortedDates = [...allDates].sort();
                    const firstDate = sortedDates[0] || '—';
                    const lastDateVal = sortedDates[sortedDates.length - 1] || '—';
                    const totalComptes = Object.values(entitiesMap).reduce((s, e) => s + (e.comptes?.length || e.nombre_comptes || 0), 0);
                    const totalTx = Object.values(entitiesMap).reduce((s, e) => {
                      return s + (e.comptes || []).reduce((cs, c) => cs + (c.transactions?.length || 0), 0);
                    }, 0);

                    const missingDates = [];
                    if (sortedDates.length >= 2) {
                      const start = new Date(sortedDates[0]);
                      const end = new Date(sortedDates[sortedDates.length - 1]);
                      const dateSet = new Set(sortedDates);
                      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                        const iso = d.toISOString().slice(0, 10);
                        const dow = d.getDay();
                        if (dow !== 0 && dow !== 5 && dow !== 6 && !dateSet.has(iso)) missingDates.push(iso);
                      }
                    }

                    const coveragePct = sortedDates.length >= 2
                      ? Math.round((sortedDates.length / (sortedDates.length + missingDates.length)) * 100)
                      : 100;

                    // Build presence map: for each entity, which dates have data
                    const entityPresence = {};
                    entityEntries.forEach(([key]) => {
                      const datesWithData = new Set((trendsMap[key] || []).map(d => d.date));
                      entityPresence[key] = datesWithData;
                    });

                    return (
                      <div className="an-charts-row" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {/* Top stats bar */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
                          {[
                            { icon: CalendarDays, val: allDates.length, label: 'Jours importés', sub: `${firstDate} → ${lastDateVal}`, color: '#2d5f4a' },
                            { icon: Building2, val: entityCount, label: 'Sociétés', sub: `${totalComptes} comptes bancaires`, color: '#6b5b3e' },
                            { icon: Landmark, val: totalComptes, label: 'Comptes', sub: `${totalTx} transactions`, color: '#4a7c8a' },
                            { icon: missingDates.length > 0 ? AlertTriangle : CheckCircle2, val: coveragePct + '%', label: 'Couverture', sub: missingDates.length > 0 ? `${missingDates.length} date${missingDates.length > 1 ? 's' : ''} manquante${missingDates.length > 1 ? 's' : ''}` : 'Complète', color: missingDates.length > 0 ? '#c0392b' : '#2d5f4a' },
                          ].map((s, i) => (
                            <div key={i} className="panel" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
                              <div style={{ width: 38, height: 38, borderRadius: 10, background: s.color + '12', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <s.icon size={18} style={{ color: s.color }} />
                              </div>
                              <div>
                                <div style={{ fontSize: 22, fontWeight: 700, color: s.color, lineHeight: 1.1 }}>{s.val}</div>
                                <div style={{ fontSize: 11, fontWeight: 600, color: '#3a3228' }}>{s.label}</div>
                                <div style={{ fontSize: 9, color: '#8f847c', marginTop: 1 }}>{s.sub}</div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Timeline + Missing dates */}
                        <article className="panel" style={{ padding: '16px 18px' }}>
                          <div style={{ fontSize: 11, color: '#8f847c', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
                            Chronologie des imports
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginBottom: 14 }}>
                            {sortedDates.map((d, i) => {
                              const isActive = d === activeDate;
                              return (
                                <div key={d} style={{ display: 'flex', alignItems: 'center', flex: i < sortedDates.length - 1 ? 1 : 'none' }}>
                                  <div onClick={() => setSelectedDate(d === latestDate ? null : d)}
                                    style={{ width: 28, height: 28, borderRadius: '50%', background: isActive ? '#2d5f4a' : '#e8e2da', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, transition: 'all 0.2s', border: isActive ? '2px solid #2d5f4a' : '2px solid transparent' }}
                                    title={d}>
                                    <span style={{ fontSize: 8, fontWeight: 700, color: isActive ? '#fff' : '#5a524a' }}>{d.slice(8)}</span>
                                  </div>
                                  {i < sortedDates.length - 1 && (
                                    <div style={{ flex: 1, height: 2, background: '#e0dbd4', margin: '0 2px' }} />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                            {sortedDates.map(d => (
                              <span key={d} onClick={() => setSelectedDate(d === latestDate ? null : d)}
                                style={{ padding: '4px 10px', borderRadius: 8, fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
                                  background: d === activeDate ? '#2d5f4a' : '#f5f0eb', color: d === activeDate ? '#fff' : '#5a524a',
                                  boxShadow: d === activeDate ? '0 2px 6px rgba(45,95,74,0.25)' : 'none' }}>
                                {d}
                              </span>
                            ))}
                          </div>
                          {missingDates.length > 0 && (
                            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #f0ebe4' }}>
                              <div style={{ fontSize: 10, color: '#c0392b', fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                                <AlertTriangle size={12} /> Dates manquantes ({missingDates.length})
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                {missingDates.map(d => (
                                  <span key={d} style={{ padding: '3px 8px', borderRadius: 6, fontSize: 10, fontWeight: 500, background: '#fdecea', color: '#c0392b', border: '1px dashed #e6b0aa' }}>
                                    {d}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </article>

                        {/* Companies presence matrix */}
                        <article className="panel" style={{ padding: '16px 18px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <div style={{ fontSize: 11, color: '#8f847c', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                              Présence des sociétés par jour
                            </div>
                            <div style={{ display: 'flex', gap: 12, fontSize: 10, color: '#8f847c' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><CheckCircle2 size={11} style={{ color: '#2d5f4a' }} /> Présente</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><AlertTriangle size={11} style={{ color: '#c0392b' }} /> Absente</span>
                            </div>
                          </div>
                          <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse', minWidth: sortedDates.length * 70 + 200 }}>
                              <thead>
                                <tr style={{ borderBottom: '2px solid #e8e2da' }}>
                                  <th style={{ textAlign: 'left', padding: '8px 10px', color: '#8f847c', fontSize: 10, fontWeight: 600, position: 'sticky', left: 0, background: '#fff', zIndex: 1 }}>Société</th>
                                  {sortedDates.map(d => (
                                    <th key={d} style={{ padding: '8px 6px', color: d === activeDate ? '#2d5f4a' : '#8f847c', fontSize: 10, fontWeight: d === activeDate ? 700 : 400, textAlign: 'center' }}>{d}</th>
                                  ))}
                                  <th style={{ padding: '8px 10px', color: '#8f847c', fontSize: 10, fontWeight: 600, textAlign: 'center' }}>Taux</th>
                                </tr>
                              </thead>
                              <tbody>
                                {entityEntries.map(([key, e]) => {
                                  const presence = entityPresence[key];
                                  const presentCount = sortedDates.filter(d => presence.has(d)).length;
                                  const rate = sortedDates.length > 0 ? Math.round((presentCount / sortedDates.length) * 100) : 0;
                                  return (
                                    <tr key={key} style={{ borderBottom: '1px solid #f0ebe4', cursor: 'pointer' }}
                                      onClick={() => setSelectedEntityKey(key)}
                                      onMouseEnter={ev => ev.currentTarget.style.background = '#faf8f5'}
                                      onMouseLeave={ev => ev.currentTarget.style.background = 'transparent'}>
                                      <td style={{ padding: '8px 10px', position: 'sticky', left: 0, background: 'inherit', zIndex: 1 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: colorsMap[key] || '#8f847c', flexShrink: 0 }} />
                                          <span style={{ fontWeight: 500, color: '#3a3228', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>{e.name || key}</span>
                                        </div>
                                      </td>
                                      {sortedDates.map(d => {
                                        const present = presence.has(d);
                                        return (
                                          <td key={d} style={{ textAlign: 'center', padding: '6px 4px' }}>
                                            {present
                                              ? <CheckCircle2 size={16} style={{ color: '#2d5f4a' }} />
                                              : <AlertTriangle size={14} style={{ color: '#c0392b' }} />
                                            }
                                          </td>
                                        );
                                      })}
                                      <td style={{ textAlign: 'center', padding: '6px 8px' }}>
                                        <span style={{
                                          padding: '3px 8px', borderRadius: 10, fontSize: 10, fontWeight: 700,
                                          background: rate === 100 ? '#e8f5e9' : rate >= 50 ? '#fff8e1' : '#fdecea',
                                          color: rate === 100 ? '#2d5f4a' : rate >= 50 ? '#8d6e3f' : '#c0392b',
                                        }}>
                                          {rate}%
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </article>
                      </div>
                    );
                  })()}
                </>
              );
            })()}
          </>
        )}
      </main>
    </div>
  );
}

// ── Root ─────────────────────────────────────────────────────────────────────

export default function TresorerieApp({ onBack, session: externalSession, onLogout }) {
  const [localSession, setLocalSession] = useState(null);
  const [busy, setBusy] = useState(false);

  const session = externalSession || localSession;

  const login = async (account) => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 300));
    setLocalSession(account);
    setBusy(false);
  };

  const handleLogout = () => {
    if (onLogout) { onLogout(); return; }
    setLocalSession(null);
  };

  if (!session) return <TresLogin busy={busy} onLogin={login} onBack={onBack} />;
  return <TresDashboard session={session} onLogout={handleLogout} onBack={onBack} />;
}
