import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowDownRight, ArrowUpRight,
  Building2, CalendarDays, CheckCircle2, ChevronDown, ChevronRight, ClipboardList,
  Eye, EyeOff, FileText, LogOut, Package, PackageCheck, RefreshCw,
  Search, ShieldAlert, ShieldCheck, Trash2, TrendingDown, TrendingUp,
  Truck, Upload, UserRound, Wallet, X, Zap,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { cloudEnabled, loadMagasinReports, upsertMagasinReport, deleteMagasinReports } from './lib/supabaseMagasin.js';

// ── Constants ─────────────────────────────────────────────────────────────────
const LS_KEY = 'mag_stock_reports';
const C = { red: '#7a3024', green: '#2d5f4a', gold: '#c99715', blue: '#3f6f68', ink: '#3a3228', muted: '#8f847c' };
const PIE_COLORS = ['#7a3024', '#c99715', '#3f6f68', '#5a8a6f', '#8f766c', '#d8b75a', '#4a7c8a', '#a67c52'];

const fnum = (n) => Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 });
const fmoney = (n) => Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fshort = (n) => {
  const v = Math.abs(Number(n || 0));
  if (v >= 1e9) return (n / 1e9).toFixed(1) + ' Md';
  if (v >= 1e6) return (n / 1e6).toFixed(1) + ' M';
  if (v >= 1e3) return (n / 1e3).toFixed(1) + ' k';
  return fnum(n);
};

const loadStore = () => {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch { return []; }
};
const saveStore = (data) => { try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch {} };

// ── KPI Card ──────────────────────────────────────────────────────────────────
function KpiCard({ icon: Icon, label, value, sub, tone = 'ink', large = false }) {
  const colors = { green: C.green, red: C.red, gold: C.gold, blue: C.blue, ink: C.ink };
  const color = colors[tone] || C.ink;
  return (
    <article className="panel" style={{ padding: large ? '18px 20px' : '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ width: large ? 44 : 36, height: large ? 44 : 36, borderRadius: 10, background: color + '12', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={large ? 22 : 17} style={{ color }} />
      </div>
      <div>
        <div style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
        <div style={{ fontSize: large ? 24 : 18, fontWeight: 700, color, lineHeight: 1.15, marginTop: 2 }}>{value}</div>
        {sub && <div style={{ fontSize: 9, color: C.muted, marginTop: 1 }}>{sub}</div>}
      </div>
    </article>
  );
}

// ── Tooltip ───────────────────────────────────────────────────────────────────
function ChartTooltipContent({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#fff', border: '1px solid #e0dbd4', borderRadius: 8, padding: '8px 12px', fontSize: 11, boxShadow: '0 4px 12px rgba(0,0,0,.1)' }}>
      <div style={{ fontWeight: 600, color: C.ink, marginBottom: 4 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: p.color || C.ink }}>
          <span>{p.name}</span>
          <span style={{ fontWeight: 600 }}>{typeof p.value === 'number' ? fnum(p.value) : p.value}{p.unit || ''}</span>
        </div>
      ))}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function MagasinApp({ onBack, session, onLogout }) {
  const [reports, setReports] = useState(loadStore);
  const [selectedDate, setSelectedDate] = useState(null);
  const [importToast, setImportToast] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsed, setCollapsed] = useState({});
  const [cloudStatus, setCloudStatus] = useState(cloudEnabled ? 'loading' : 'off');
  const toggle = (key) => setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));
  const importRef = useRef();

  useEffect(() => { saveStore(reports); }, [reports]);

  useEffect(() => {
    if (!cloudEnabled) { setCloudStatus('off'); return; }
    loadMagasinReports().then(cloudData => {
      setCloudStatus('connected');
      if (cloudData.length > 0) {
        setReports(prev => {
          const merged = [...prev];
          cloudData.forEach(cr => {
            const idx = merged.findIndex(r => r.date === cr.date);
            if (idx >= 0) merged[idx] = { ...merged[idx], ...cr };
            else merged.push(cr);
          });
          merged.sort((a, b) => a.date.localeCompare(b.date));
          return merged;
        });
      }
    }).catch(err => { console.error('Magasin cloud load failed:', err); setCloudStatus('error'); });
  }, []);

  const allDates = useMemo(() =>
    [...new Set(reports.map(r => r.date))].sort(), [reports]);

  const latestDate = allDates[allDates.length - 1] || null;
  const activeDate = selectedDate || latestDate;
  const isAllDates = activeDate === 'ALL';

  const mergedReport = useMemo(() => {
    if (!isAllDates || reports.length === 0) return null;
    return {
      date: 'ALL',
      sorties: reports.flatMap(r => r.sorties || []),
      receptions: reports.flatMap(r => r.receptions || []),
      demandes: reports.flatMap(r => r.demandes || []),
      totals: {},
    };
  }, [isAllDates, reports]);

  const report = isAllDates ? mergedReport : (reports.find(r => r.date === activeDate) || null);

  const isAnalyst = session?.role === 'ANALYST';

  // ── Import handler ────────────────────────────────────────────────────────
  const handleImport = useCallback(async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    let added = 0, errors = 0;
    const newReports = [...reports];
    const toSync = [];

    for (const file of files) {
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        if (!json.date || !json.sorties) { errors++; continue; }
        const idx = newReports.findIndex(r => r.date === json.date);
        if (idx >= 0) newReports[idx] = json;
        else newReports.push(json);
        toSync.push(json);
        added++;
      } catch { errors++; }
    }

    newReports.sort((a, b) => a.date.localeCompare(b.date));
    setReports(newReports);
    if (added > 0 && !selectedDate) setSelectedDate(null);

    if (cloudEnabled && toSync.length > 0) {
      const userId = session?.userId || null;
      Promise.all(toSync.map(r => upsertMagasinReport(r, userId)))
        .then(() => setImportToast(prev => prev ? { ...prev, msg: prev.msg + ' · ☁️ Synchronisé' } : prev))
        .catch(err => console.error('Magasin cloud sync failed:', err));
    }

    setImportToast({
      type: errors > 0 ? 'warning' : 'success',
      msg: `${added} fichier${added > 1 ? 's' : ''} importé${added > 1 ? 's' : ''}${errors > 0 ? ` · ${errors} erreur${errors > 1 ? 's' : ''}` : ''}`,
    });
    setTimeout(() => setImportToast(null), 5000);
  }, [reports, selectedDate, session]);

  const handleReset = async () => {
    if (!window.confirm('Supprimer toutes les données magasin ?')) return;
    if (cloudEnabled) {
      try { await deleteMagasinReports(); } catch (err) { console.error('Cloud delete failed:', err); }
    }
    setReports([]);
    setSelectedDate(null);
  };

  // ── Derived data ──────────────────────────────────────────────────────────
  const sorties = report?.sorties || [];
  const receptions = report?.receptions || [];
  const demandes = report?.demandes || [];
  const totals = report?.totals || { sorties: {}, receptions: {}, demandes: {} };

  const sansDemande = sorties.filter(s => !s.HasDemande);
  const avecDemande = sorties.filter(s => s.HasDemande);
  const sansDemandeCount = totals.sorties?.sansDemande ?? sansDemande.length;
  const totalSorties = totals.sorties?.count ?? sorties.length;
  const compliancePct = totalSorties > 0 ? Math.round((sansDemandeCount / totalSorties) * 100) : 0;
  const complianceOk = compliancePct === 0;

  const totalQteSorties = sorties.reduce((s, r) => s + (r.QteSortie || 0), 0);
  const totalQteReceptions = receptions.reduce((s, r) => s + (r.QteRecue || 0), 0);

  const unservedDemandes = demandes.filter(d => d.QteSortieFaite === 0);
  const servedDemandes = demandes.filter(d => d.QteSortieFaite > 0);
  const receptionsSansFacture = receptions.filter(r => !r.FactureFrs);
  const receptionsAvecFacture = receptions.filter(r => !!r.FactureFrs);
  const sortieCompliancePct = totalSorties > 0 ? Math.round(((totalSorties - sansDemandeCount) / totalSorties) * 100) : 100;
  const receptionCompliancePct = receptions.length > 0 ? Math.round((receptionsAvecFacture.length / receptions.length) * 100) : 100;

  // Cost center breakdown
  const byCostCenter = useMemo(() => {
    const map = {};
    sorties.forEach(s => {
      const cc = s.CentreCout || 'Non défini';
      if (!map[cc]) map[cc] = { name: cc, count: 0, montant: 0, sansDemande: 0 };
      map[cc].count++;
      map[cc].montant += s.Montant || 0;
      if (!s.HasDemande) map[cc].sansDemande++;
    });
    return Object.values(map).sort((a, b) => b.montant - a.montant);
  }, [sorties]);

  // By magasin
  const byMagasin = useMemo(() => {
    const map = {};
    sorties.forEach(s => {
      const m = s.Magasin || 'Non défini';
      if (!map[m]) map[m] = { name: m, count: 0, montant: 0 };
      map[m].count++;
      map[m].montant += s.Montant || 0;
    });
    return Object.values(map).sort((a, b) => b.montant - a.montant);
  }, [sorties]);

  // By supplier
  const byFournisseur = useMemo(() => {
    const map = {};
    receptions.forEach(r => {
      const f = r.Fournisseur || 'Non défini';
      if (!map[f]) map[f] = { name: f, count: 0, montant: 0, sansFacture: 0 };
      map[f].count++;
      map[f].montant += r.Montant || 0;
      if (!r.FactureFrs) map[f].sansFacture++;
    });
    return Object.values(map).sort((a, b) => b.montant - a.montant);
  }, [receptions]);

  // Same-day in-and-out
  const crossDock = useMemo(() => {
    const sortieArticles = new Set(sorties.map(s => s.CodeArt));
    return receptions.filter(r => sortieArticles.has(r.CodeArt)).map(r => {
      const matchedSorties = sorties.filter(s => s.CodeArt === r.CodeArt);
      return { ...r, sortieQty: matchedSorties.reduce((s, x) => s + (x.QteSortie || 0), 0), sortieMontant: matchedSorties.reduce((s, x) => s + (x.Montant || 0), 0) };
    });
  }, [sorties, receptions]);

  // Trend data
  const trendData = useMemo(() => {
    return allDates.slice(-14).map(date => {
      const r = reports.find(rep => rep.date === date);
      if (!r) return { date: date.slice(5), pct: 0, sorties: 0, receptions: 0 };
      const total = r.totals?.sorties?.count || r.sorties?.length || 0;
      const sd = r.totals?.sorties?.sansDemande ?? (r.sorties || []).filter(s => !s.HasDemande).length;
      return {
        date: date.slice(5),
        fullDate: date,
        pct: total > 0 ? Math.round((sd / total) * 100) : 0,
        sorties: (r.sorties || []).reduce((s, x) => s + (x.QteSortie || 0), 0),
        receptions: (r.receptions || []).reduce((s, x) => s + (x.QteRecue || 0), 0),
        sansDemande: sd,
        total,
      };
    });
  }, [reports, allDates]);


  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="app-shell" style={{ '--accent': C.gold }}>
      <header className="app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand compact">
            <div className="brand-mark"><img src={`${import.meta.env.BASE_URL}abidi-logo.png`} alt="Groupe ABIDI" /></div>
            <div><span>GROUPE ABIDI</span><strong>Magasin</strong></div>
          </div>
        </div>
        <div className="header-actions">
          {isAnalyst && (
            <button className="header-import tres-import-btn" onClick={() => importRef.current?.click()}>
              <Upload size={17} /><span>Importer JSON</span>
            </button>
          )}
          {isAnalyst && reports.length > 0 && (
            <button className="header-import tres-reset-btn" onClick={handleReset} title="Supprimer toutes les données">
              <Trash2 size={16} /><span>Réinitialiser</span>
            </button>
          )}
          <input ref={importRef} type="file" accept=".json" multiple hidden onChange={handleImport} />
          <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 9, fontWeight: 600, background: cloudStatus === 'connected' ? '#c8e6c9' : cloudStatus === 'error' ? '#f5c6cb' : cloudStatus === 'loading' ? '#fff3cd' : '#e0dbd4', color: cloudStatus === 'connected' ? '#2d5f4a' : cloudStatus === 'error' ? '#7a3024' : '#5a524a' }}>
            {cloudStatus === 'connected' ? '☁️ Cloud' : cloudStatus === 'error' ? '⚠️ Hors ligne' : cloudStatus === 'loading' ? '⏳ Connexion…' : '💾 Local'}
          </span>
          <div className="user-chip">
            <div><strong>{session?.full_name || 'Utilisateur'}</strong><small>{session?.role === 'ANALYST' ? 'Analyste' : 'Manager'}</small></div>
            <span>{(session?.full_name || 'U').charAt(0)}</span>
          </div>
          <button className="icon-button" onClick={onLogout} aria-label="Déconnexion"><LogOut size={18} /></button>
          <button className="tres-back-btn" onClick={onBack}><ArrowLeft size={15} /> Portail</button>
        </div>
      </header>

      {importToast && (
        <div className={`toast ${importToast.type}`} style={{ zIndex: 200 }}>
          <span>{importToast.msg}</span>
          <button onClick={() => setImportToast(null)}><X size={14} /></button>
        </div>
      )}

      <main className="app-main tres-main">
        {!report ? (
          <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
            <div style={{ textAlign: 'center', color: C.muted }}>
              <Package size={56} style={{ marginBottom: 16, color: C.gold }} />
              <h2 style={{ color: C.ink, marginBottom: 8 }}>Aucun rapport magasin</h2>
              <p style={{ fontSize: 14, maxWidth: 400 }}>Importez un fichier stock_YYYY-MM-DD.json pour commencer.</p>
              {isAnalyst && (
                <button className="header-import tres-import-btn" style={{ marginTop: 16, display: 'inline-flex' }} onClick={() => importRef.current?.click()}>
                  <Upload size={17} /><span>Importer JSON</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* ── Hero ── */}
            <section className="tres-hero">
              <div className="tres-hero-copy">
                <span className="eyebrow"><CalendarDays size={13} /> {isAllDates ? `Tous les jours · ${allDates.length} rapport${allDates.length > 1 ? 's' : ''}` : `Rapport du ${activeDate}`}</span>
                <h1>Magasin — {isAllDates ? 'contrôle global' : 'contrôle journalier'}</h1>
                <p>Sorties · Réceptions · Demandes · {report.source || 'STK_GROUPE_2026'}</p>
              </div>
              <div className="tres-hero-right">
                <div className="tres-hero-score">
                  <small>Conformité sorties</small>
                  <strong style={{ color: complianceOk ? C.green : C.red }}>
                    {complianceOk ? '100%' : (100 - compliancePct) + '%'}
                  </strong>
                  <span>{complianceOk ? 'Toutes avec demande' : `${sansDemandeCount} sans demande`}</span>
                </div>
                {allDates.length > 0 && (
                  <div className="tres-hero-date">
                    <label htmlFor="mag-date-select"><CalendarDays size={12} /> Date :</label>
                    <div className="tres-date-select-wrap">
                      <select id="mag-date-select" className="tres-date-select" value={activeDate || ''}
                        onChange={e => { const v = e.target.value; setSelectedDate(v === latestDate ? null : v || null); }}>
                        <option value="ALL">📋 Tous les jours ({allDates.length})</option>
                        {[...allDates].reverse().map(d => (
                          <option key={d} value={d}>{d}{d === latestDate ? '  ✓ Dernier' : ''}</option>
                        ))}
                      </select>
                      <CalendarDays size={12} className="tres-date-select-icon" />
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* ── Compliance Alert ── */}
            <div className="panel" style={{
              padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16,
              background: complianceOk ? '#e8f5e9' : '#fdecea',
              border: `1px solid ${complianceOk ? '#c8e6c9' : '#f5c6cb'}`,
              borderRadius: 12, marginBottom: 4,
            }}>
              {complianceOk
                ? <ShieldCheck size={28} style={{ color: C.green, flexShrink: 0 }} />
                : <ShieldAlert size={28} style={{ color: C.red, flexShrink: 0 }} />
              }
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: complianceOk ? C.green : C.red }}>
                  {complianceOk
                    ? 'Conformité totale — toutes les sorties ont une demande approuvée'
                    : `ALERTE — ${sansDemandeCount} sortie${sansDemandeCount > 1 ? 's' : ''} sans demande (${compliancePct}%)`
                  }
                </div>
                <div style={{ fontSize: 11, color: complianceOk ? '#388e3c' : '#c0392b', marginTop: 2 }}>
                  {complianceOk
                    ? `${totalSorties} sortie${totalSorties > 1 ? 's' : ''} vérifiée${totalSorties > 1 ? 's' : ''} · ${isAllDates ? allDates.length + ' jours' : activeDate}`
                    : `${totalSorties - sansDemandeCount} conforme${totalSorties - sansDemandeCount > 1 ? 's' : ''} sur ${totalSorties} · Stock sorti sans autorisation formelle`
                  }
                </div>
              </div>
              <div style={{ textAlign: 'center', flexShrink: 0 }}>
                <div style={{ fontSize: 32, fontWeight: 800, color: complianceOk ? C.green : C.red }}>{compliancePct}%</div>
                <div style={{ fontSize: 9, color: C.muted }}>Sans demande</div>
              </div>
            </div>

            {/* ── KPIs ── */}
            <div className="tres-kpi-row">
              <KpiCard icon={ArrowUpRight} label="Sorties du jour" value={`${totalSorties} lignes`} sub={`${avecDemande.length} avec demande · ${sansDemandeCount} sans`} tone={complianceOk ? 'green' : 'red'} />
              <KpiCard icon={ArrowDownRight} label="Réceptions du jour" value={`${receptions.length} lignes`} sub={`${receptionsAvecFacture.length} avec facture · ${receptionsSansFacture.length} sans`} tone={receptionsSansFacture.length === 0 ? 'green' : 'gold'} />
              <KpiCard icon={ClipboardList} label="Demandes" value={String(demandes.length)} sub={`${servedDemandes.length} servie${servedDemandes.length > 1 ? 's' : ''} · ${unservedDemandes.length} en attente`} tone={unservedDemandes.length > 0 ? 'gold' : 'green'} />
              <KpiCard icon={ShieldAlert} label="Conformité globale" value={sortieCompliancePct + '%'} sub={complianceOk ? 'Aucune anomalie' : `${sansDemandeCount} sortie${sansDemandeCount > 1 ? 's' : ''} non conforme${sansDemandeCount > 1 ? 's' : ''}`} tone={complianceOk ? 'green' : 'red'} />
            </div>

            {/* ── Compliance Progress Bars ── */}
            <div className="panel" style={{ padding: '16px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <ShieldCheck size={16} style={{ color: C.ink }} />
                <span style={{ fontWeight: 700, fontSize: 13, color: C.ink }}>Tableau de conformité</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 4 }}>
                    <span>Sorties avec demande</span>
                    <span style={{ color: complianceOk ? C.green : C.red }}>{avecDemande.length}/{totalSorties}</span>
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: '#f0ebe4', overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 4, width: sortieCompliancePct + '%', background: sortieCompliancePct === 100 ? C.green : C.red, transition: 'width .4s ease' }} />
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 4 }}>
                    <span>Réceptions avec facture</span>
                    <span style={{ color: receptionCompliancePct === 100 ? C.green : C.gold }}>{receptionsAvecFacture.length}/{receptions.length}</span>
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: '#f0ebe4', overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 4, width: receptionCompliancePct + '%', background: receptionCompliancePct === 100 ? C.green : C.gold, transition: 'width .4s ease' }} />
                  </div>
                </div>
                <div>
                  {(() => {
                    const demandesPct = demandes.length > 0 ? Math.round((servedDemandes.length / demandes.length) * 100) : 100;
                    return (<>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 4 }}>
                        <span>Demandes servies</span>
                        <span style={{ color: demandesPct === 100 ? C.green : C.gold }}>{servedDemandes.length}/{demandes.length}</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 4, background: '#f0ebe4', overflow: 'hidden' }}>
                        <div style={{ height: '100%', borderRadius: 4, width: demandesPct + '%', background: demandesPct === 100 ? C.green : C.gold, transition: 'width .4s ease' }} />
                      </div>
                    </>);
                  })()}
                </div>
              </div>
            </div>

            {/* ── Contrôle Sorties — full list ── */}
            <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
              <header className="panel-header" style={{ padding: '14px 18px', background: sansDemandeCount > 0 ? '#fdf2f0' : '#e8f5e9', cursor: 'pointer' }} onClick={() => toggle('sorties')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ChevronDown size={16} style={{ color: C.muted, transition: 'transform .2s', transform: collapsed.sorties ? 'rotate(-90deg)' : 'rotate(0)' }} />
                  <div>
                    <span style={{ color: sansDemandeCount > 0 ? C.red : C.green, fontWeight: 700, fontSize: 10, textTransform: 'uppercase' }}>Contrôle sorties</span>
                    <h2 style={{ fontSize: 14, color: sansDemandeCount > 0 ? C.red : C.green }}>Toutes les sorties — {totalSorties} lignes</h2>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {!collapsed.sorties && (
                    <div style={{ position: 'relative' }} onClick={e => e.stopPropagation()}>
                      <Search size={14} style={{ position: 'absolute', left: 8, top: 7, color: C.muted }} />
                      <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                        placeholder="Rechercher…" style={{ padding: '5px 8px 5px 28px', borderRadius: 6, border: '1px solid #e0dbd4', fontSize: 11, width: 160 }} />
                    </div>
                  )}
                  <span style={{ padding: '3px 10px', borderRadius: 8, fontSize: 10, fontWeight: 600, background: complianceOk ? '#c8e6c9' : '#f5c6cb', color: complianceOk ? C.green : C.red }}>
                    {avecDemande.length} ✓ · {sansDemandeCount} ✗
                  </span>
                </div>
              </header>
              {!collapsed.sorties && <div style={{ overflowX: 'auto', maxHeight: 400, overflowY: 'auto' }}>
                <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e8e2da', background: '#faf8f5' }}>
                      {['Statut', 'N° Sortie', 'Date', 'Magasin', 'Article', 'Qté', 'Demandeur', 'Centre coût'].map(h => (
                        <th key={h} style={{ padding: '8px 10px', textAlign: h === 'Qté' ? 'right' : h === 'Statut' ? 'center' : 'left', color: C.muted, fontSize: 10, fontWeight: 600 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const q = searchQuery.toLowerCase().trim();
                      const filtered = q ? sorties.filter(s =>
                        (s.Designation || '').toLowerCase().includes(q) ||
                        (s.Demandeur || '').toLowerCase().includes(q) ||
                        (s.CentreCout || '').toLowerCase().includes(q) ||
                        (s.NumSortie || '').toString().includes(q)
                      ) : sorties;
                      return filtered.map((s, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #f0ebe4', background: s.HasDemande ? 'transparent' : '#fef5f4' }}>
                          <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                            {s.HasDemande
                              ? <CheckCircle2 size={16} style={{ color: C.green }} />
                              : <AlertTriangle size={16} style={{ color: C.red }} />
                            }
                          </td>
                          <td style={{ padding: '6px 10px', fontWeight: 600, color: C.ink }}>{s.NumSortie}</td>
                          <td style={{ padding: '6px 10px', color: C.muted }}>{s.DateSortie}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a' }}>{s.Magasin}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.Designation}>{s.Designation}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600 }}>{fnum(s.QteSortie)}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a' }}>{s.Demandeur || '—'}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a' }}>{s.CentreCout || '—'}</td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>}
            </article>

            {/* ── Contrôle Réceptions — full list ── */}
            {receptions.length > 0 && (
              <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <header className="panel-header" style={{ padding: '14px 18px', background: receptionsSansFacture.length > 0 ? '#fff8e1' : '#e8f5e9', cursor: 'pointer' }} onClick={() => toggle('receptions')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ChevronDown size={16} style={{ color: C.muted, transition: 'transform .2s', transform: collapsed.receptions ? 'rotate(-90deg)' : 'rotate(0)' }} />
                    <div>
                      <span style={{ color: receptionsSansFacture.length > 0 ? C.gold : C.green, fontWeight: 700, fontSize: 10, textTransform: 'uppercase' }}>Contrôle réceptions</span>
                      <h2 style={{ fontSize: 14, color: receptionsSansFacture.length > 0 ? '#8d6e3f' : C.green }}>Toutes les réceptions — {receptions.length} lignes</h2>
                    </div>
                  </div>
                  <span style={{ padding: '3px 10px', borderRadius: 8, fontSize: 10, fontWeight: 600, background: receptionsSansFacture.length === 0 ? '#c8e6c9' : '#fff3cd', color: receptionsSansFacture.length === 0 ? C.green : '#856404' }}>
                    {receptionsAvecFacture.length} avec facture · {receptionsSansFacture.length} sans
                  </span>
                </header>
                {!collapsed.receptions && <div style={{ overflowX: 'auto', maxHeight: 400, overflowY: 'auto' }}>
                  <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #e8e2da', background: '#faf8f5' }}>
                        {['Facture', 'Fournisseur', 'Article', 'Qté reçue', 'Montant DA', 'N° Facture'].map(h => (
                          <th key={h} style={{ padding: '8px 10px', textAlign: h === 'Qté reçue' || h === 'Montant DA' ? 'right' : h === 'Facture' ? 'center' : 'left', color: C.muted, fontSize: 10, fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {receptions.map((r, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #f0ebe4', background: r.FactureFrs ? 'transparent' : '#fffde7' }}>
                          <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                            {r.FactureFrs
                              ? <CheckCircle2 size={16} style={{ color: C.green }} />
                              : <AlertTriangle size={16} style={{ color: '#c99715' }} />
                            }
                          </td>
                          <td style={{ padding: '6px 10px', fontWeight: 500 }}>{r.Fournisseur || '—'}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.Designation}>{r.Designation}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600, color: C.green }}>{fnum(r.QteRecue)}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600 }}>{fmoney(r.Montant)}</td>
                          <td style={{ padding: '6px 10px', color: r.FactureFrs ? '#5a524a' : C.red, fontWeight: r.FactureFrs ? 400 : 600 }}>{r.FactureFrs || 'Manquante'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>}
              </article>
            )}

            {/* ── Demandes — full control ── */}
            {demandes.length > 0 && (
              <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <header className="panel-header" style={{ padding: '14px 18px', background: unservedDemandes.length > 0 ? '#fff8e1' : '#e8f5e9', cursor: 'pointer' }} onClick={() => toggle('demandes')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ChevronDown size={16} style={{ color: C.muted, transition: 'transform .2s', transform: collapsed.demandes ? 'rotate(-90deg)' : 'rotate(0)' }} />
                    <div>
                      <span style={{ color: unservedDemandes.length > 0 ? C.gold : C.green, fontWeight: 700, fontSize: 10, textTransform: 'uppercase' }}>Contrôle demandes</span>
                      <h2 style={{ fontSize: 14, color: unservedDemandes.length > 0 ? '#8d6e3f' : C.green }}>Toutes les demandes — {demandes.length} lignes</h2>
                    </div>
                  </div>
                  <span style={{ padding: '3px 10px', borderRadius: 8, fontSize: 10, fontWeight: 600, background: unservedDemandes.length === 0 ? '#c8e6c9' : '#fff3cd', color: unservedDemandes.length === 0 ? C.green : '#856404' }}>
                    {servedDemandes.length} servies · {unservedDemandes.length} en attente
                  </span>
                </header>
                {!collapsed.demandes && <div style={{ overflowX: 'auto', maxHeight: 400, overflowY: 'auto' }}>
                  <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #e8e2da', background: '#faf8f5' }}>
                        {['Statut', 'N° Demande', 'Date', 'Demandeur', 'Article', 'Qté demandée', 'Qté servie', 'Qté restante'].map(h => (
                          <th key={h} style={{ padding: '8px 10px', textAlign: h.startsWith('Qté') ? 'right' : h === 'Statut' ? 'center' : 'left', color: C.muted, fontSize: 10, fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {demandes.map((d, i) => {
                        const served = d.QteSortieFaite > 0;
                        return (
                          <tr key={i} style={{ borderBottom: '1px solid #f0ebe4', background: served ? 'transparent' : '#fffde7' }}>
                            <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                              {served
                                ? <CheckCircle2 size={16} style={{ color: C.green }} />
                                : <AlertTriangle size={16} style={{ color: '#c99715' }} />
                              }
                            </td>
                            <td style={{ padding: '6px 10px', fontWeight: 600 }}>{d.NumDemande}</td>
                            <td style={{ padding: '6px 10px', color: C.muted }}>{d.DateDemande}</td>
                            <td style={{ padding: '6px 10px' }}>{d.Demandeur}</td>
                            <td style={{ padding: '6px 10px', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.Designation}>{d.Designation}</td>
                            <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600 }}>{fnum(d.QteDemandee)}</td>
                            <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600, color: served ? C.green : C.muted }}>{fnum(d.QteSortieFaite)}</td>
                            <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600, color: d.QteRestante > 0 ? C.red : C.green }}>{fnum(d.QteRestante)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>}
              </article>
            )}

            {/* ── Cross-dock ── */}
            {crossDock.length > 0 && (
              <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <header className="panel-header" style={{ padding: '14px 18px', background: '#e3f2fd', cursor: 'pointer' }} onClick={() => toggle('crossdock')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ChevronDown size={16} style={{ color: C.muted, transition: 'transform .2s', transform: collapsed.crossdock ? 'rotate(-90deg)' : 'rotate(0)' }} />
                    <div>
                      <span style={{ color: C.blue, fontWeight: 700, fontSize: 10, textTransform: 'uppercase' }}>Attention</span>
                      <h2 style={{ fontSize: 14, color: C.blue }}>Articles reçus et sortis le même jour — {crossDock.length}</h2>
                    </div>
                  </div>
                  <small style={{ color: C.blue }}>Cross-dock / pas de stock réel</small>
                </header>
                {!collapsed.crossdock && <div style={{ overflowX: 'auto', maxHeight: 250, overflowY: 'auto' }}>
                  <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #bbdefb' }}>
                        {['Code', 'Article', 'Qté reçue', 'Montant réception', 'Qté sortie', 'Montant sortie'].map(h => (
                          <th key={h} style={{ padding: '8px 10px', textAlign: h === 'Code' || h === 'Article' ? 'left' : 'right', color: C.blue, fontSize: 10, fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {crossDock.map((r, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #f0ebe4' }}>
                          <td style={{ padding: '6px 10px', fontWeight: 600, color: C.ink }}>{r.CodeArt}</td>
                          <td style={{ padding: '6px 10px', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.Designation}>{r.Designation}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', color: C.green, fontWeight: 600 }}>{fnum(r.QteRecue)}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', color: C.green }}>{fmoney(r.Montant)}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', color: C.red, fontWeight: 600 }}>{fnum(r.sortieQty)}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', color: C.red }}>{fmoney(r.sortieMontant)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>}
              </article>
            )}

            {/* ── Trend Chart ── */}
            {trendData.length > 1 && (
              <div className="an-charts-row">
                <article className="panel chart-panel" style={{ flex: '1 1 100%' }}>
                  <header className="panel-header">
                    <div>
                      <span>Tendance</span>
                      <h2>% Sorties sans demande — {trendData.length} derniers jours</h2>
                    </div>
                    <div style={{ display: 'flex', gap: 10, fontSize: 10, alignItems: 'center' }}>
                      <span style={{ color: C.red }}>■ % Sans demande</span>
                      <span style={{ color: C.green }}>■ Réceptions</span>
                      <span style={{ color: C.gold }}>■ Sorties</span>
                    </div>
                  </header>
                  <div className="chart-wrap">
                    <ResponsiveContainer width="100%" height={260}>
                      <AreaChart data={trendData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                        <defs>
                          <linearGradient id="magRedFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={C.red} stopOpacity={0.3} /><stop offset="95%" stopColor={C.red} stopOpacity={0} /></linearGradient>
                        </defs>
                        <CartesianGrid stroke="#eee7df" strokeDasharray="4 4" vertical={false} />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: C.muted }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: C.muted }} domain={[0, 100]} tickFormatter={v => v + '%'} />
                        <Tooltip content={({ active, payload, label }) => {
                          if (!active || !payload?.length) return null;
                          const d = payload[0]?.payload;
                          return (
                            <div style={{ background: '#fff', border: '1px solid #e0dbd4', borderRadius: 8, padding: '8px 12px', fontSize: 11, boxShadow: '0 4px 12px rgba(0,0,0,.1)' }}>
                              <div style={{ fontWeight: 600, marginBottom: 4 }}>{d?.fullDate || label}</div>
                              <div style={{ color: C.red }}>Sans demande: {d?.sansDemande}/{d?.total} ({d?.pct}%)</div>
                              <div style={{ color: C.gold }}>Sorties: {fnum(d?.sorties)} unités</div>
                              <div style={{ color: C.green }}>Réceptions: {fnum(d?.receptions)} unités</div>
                            </div>
                          );
                        }} />
                        <Area type="monotone" dataKey="pct" name="% Sans demande" stroke={C.red} strokeWidth={2.5} fill="url(#magRedFill)" dot={{ r: 4, fill: C.red }} activeDot={{ r: 6 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </article>
              </div>
            )}

          </>
        )}
      </main>
    </div>
  );
}
