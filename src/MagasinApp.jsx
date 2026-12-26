import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowDownRight, ArrowUpRight,
  Building2, CalendarDays, CheckCircle2, ChevronRight, ClipboardList,
  Eye, EyeOff, FileText, LogOut, Package, PackageCheck, RefreshCw,
  Search, ShieldAlert, ShieldCheck, Trash2, TrendingDown, TrendingUp,
  Truck, Upload, UserRound, Wallet, X, Zap,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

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
  const importRef = useRef();

  useEffect(() => { saveStore(reports); }, [reports]);

  const allDates = useMemo(() =>
    [...new Set(reports.map(r => r.date))].sort(), [reports]);

  const latestDate = allDates[allDates.length - 1] || null;
  const activeDate = selectedDate || latestDate;
  const report = reports.find(r => r.date === activeDate) || null;

  const isAnalyst = session?.role === 'ANALYST';

  // ── Import handler ────────────────────────────────────────────────────────
  const handleImport = useCallback(async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    let added = 0, errors = 0;
    const newReports = [...reports];

    for (const file of files) {
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        if (!json.date || !json.sorties) { errors++; continue; }
        const idx = newReports.findIndex(r => r.date === json.date);
        if (idx >= 0) newReports[idx] = json;
        else newReports.push(json);
        added++;
      } catch { errors++; }
    }

    newReports.sort((a, b) => a.date.localeCompare(b.date));
    setReports(newReports);
    if (added > 0 && !selectedDate) setSelectedDate(null);
    setImportToast({
      type: errors > 0 ? 'warning' : 'success',
      msg: `${added} fichier${added > 1 ? 's' : ''} importé${added > 1 ? 's' : ''}${errors > 0 ? ` · ${errors} erreur${errors > 1 ? 's' : ''}` : ''}`,
    });
    setTimeout(() => setImportToast(null), 4000);
  }, [reports, selectedDate]);

  const handleReset = () => {
    if (!window.confirm('Supprimer toutes les données magasin ?')) return;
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

  const totalMontantSorties = totals.sorties?.montant ?? sorties.reduce((s, r) => s + (r.Montant || 0), 0);
  const totalMontantReceptions = totals.receptions?.montant ?? receptions.reduce((s, r) => s + (r.Montant || 0), 0);

  const unservedDemandes = demandes.filter(d => d.QteSortieFaite === 0);
  const receptionsSansFacture = receptions.filter(r => !r.FactureFrs);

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
        sorties: r.totals?.sorties?.montant || (r.sorties || []).reduce((s, x) => s + (x.Montant || 0), 0),
        receptions: r.totals?.receptions?.montant || (r.receptions || []).reduce((s, x) => s + (x.Montant || 0), 0),
        sansDemande: sd,
        total,
      };
    });
  }, [reports, allDates]);

  // Filtered unauthorized sorties
  const filteredSansDemande = useMemo(() => {
    if (!searchQuery.trim()) return sansDemande;
    const q = searchQuery.toLowerCase();
    return sansDemande.filter(s =>
      (s.Designation || '').toLowerCase().includes(q) ||
      (s.Demandeur || '').toLowerCase().includes(q) ||
      (s.CentreCout || '').toLowerCase().includes(q) ||
      (s.NumSortie || '').toString().includes(q)
    );
  }, [sansDemande, searchQuery]);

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
                <span className="eyebrow"><CalendarDays size={13} /> Rapport du {activeDate}</span>
                <h1>Magasin — contrôle journalier</h1>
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
                        onChange={e => setSelectedDate(e.target.value === latestDate ? null : e.target.value || null)}>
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
                    ? `${totalSorties} sortie${totalSorties > 1 ? 's' : ''} vérifiée${totalSorties > 1 ? 's' : ''} · ${activeDate}`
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
              <KpiCard icon={ArrowUpRight} label="Sorties du jour" value={fshort(totalMontantSorties) + ' DA'} sub={`${totalSorties} ligne${totalSorties > 1 ? 's' : ''}`} tone="red" />
              <KpiCard icon={ArrowDownRight} label="Réceptions du jour" value={fshort(totalMontantReceptions) + ' DA'} sub={`${receptions.length} ligne${receptions.length > 1 ? 's' : ''}`} tone="green" />
              <KpiCard icon={ClipboardList} label="Demandes" value={String(demandes.length)} sub={unservedDemandes.length > 0 ? `${unservedDemandes.length} non servie${unservedDemandes.length > 1 ? 's' : ''}` : 'Toutes servies'} tone={unservedDemandes.length > 0 ? 'gold' : 'green'} />
              <KpiCard icon={ShieldAlert} label="Sans demande" value={String(sansDemandeCount)} sub={complianceOk ? 'Aucune anomalie' : `${fmoney(sansDemande.reduce((s, r) => s + (r.Montant || 0), 0))} DA`} tone={complianceOk ? 'green' : 'red'} />
            </div>

            {/* ── Unauthorized Sorties Table ── */}
            {sansDemande.length > 0 && (
              <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <header className="panel-header" style={{ padding: '14px 18px', background: '#fdf2f0' }}>
                  <div>
                    <span style={{ color: C.red, fontWeight: 700, fontSize: 10, textTransform: 'uppercase' }}>Anomalies</span>
                    <h2 style={{ fontSize: 14, color: C.red }}>Sorties sans demande — {sansDemande.length} ligne{sansDemande.length > 1 ? 's' : ''}</h2>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ position: 'relative' }}>
                      <Search size={14} style={{ position: 'absolute', left: 8, top: 7, color: C.muted }} />
                      <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                        placeholder="Rechercher…" style={{ padding: '5px 8px 5px 28px', borderRadius: 6, border: '1px solid #e0dbd4', fontSize: 11, width: 160 }} />
                    </div>
                    <span style={{ fontSize: 10, color: C.red, fontWeight: 600 }}>{fmoney(sansDemande.reduce((s, r) => s + (r.Montant || 0), 0))} DA</span>
                  </div>
                </header>
                <div style={{ overflowX: 'auto', maxHeight: 350, overflowY: 'auto' }}>
                  <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #f5c6cb', background: '#fef9f8' }}>
                        {['N° Sortie', 'Date', 'Magasin', 'Article', 'Qté', 'Montant DA', 'Demandeur', 'Centre coût'].map(h => (
                          <th key={h} style={{ padding: '8px 10px', textAlign: h === 'Qté' || h === 'Montant DA' ? 'right' : 'left', color: C.red, fontSize: 10, fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSansDemande.map((s, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #f0ebe4' }}>
                          <td style={{ padding: '6px 10px', fontWeight: 600, color: C.ink }}>{s.NumSortie}</td>
                          <td style={{ padding: '6px 10px', color: C.muted }}>{s.DateSortie}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a' }}>{s.Magasin}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.Designation}>{s.Designation}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600 }}>{fnum(s.QteSortie)}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600, color: C.red }}>{fmoney(s.Montant)}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a' }}>{s.Demandeur || '—'}</td>
                          <td style={{ padding: '6px 10px', color: '#5a524a' }}>{s.CentreCout || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            )}

            {/* ── Unserved demandes ── */}
            {unservedDemandes.length > 0 && (
              <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <header className="panel-header" style={{ padding: '14px 18px', background: '#fff8e1' }}>
                  <div>
                    <span style={{ color: C.gold, fontWeight: 700, fontSize: 10, textTransform: 'uppercase' }}>En attente</span>
                    <h2 style={{ fontSize: 14, color: '#8d6e3f' }}>Demandes non servies — {unservedDemandes.length}</h2>
                  </div>
                </header>
                <div style={{ overflowX: 'auto', maxHeight: 280, overflowY: 'auto' }}>
                  <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #ffe082', background: '#fffde7' }}>
                        {['N° Demande', 'Date', 'Demandeur', 'Entité', 'Article', 'Qté demandée', 'Qté restante'].map(h => (
                          <th key={h} style={{ padding: '8px 10px', textAlign: h.startsWith('Qté') ? 'right' : 'left', color: '#8d6e3f', fontSize: 10, fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {unservedDemandes.map((d, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #f0ebe4' }}>
                          <td style={{ padding: '6px 10px', fontWeight: 600 }}>{d.NumDemande}</td>
                          <td style={{ padding: '6px 10px', color: C.muted }}>{d.DateDemande}</td>
                          <td style={{ padding: '6px 10px' }}>{d.Demandeur}</td>
                          <td style={{ padding: '6px 10px' }}>{d.Entite || '—'}</td>
                          <td style={{ padding: '6px 10px', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.Designation}>{d.Designation}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600 }}>{fnum(d.QteDemandee)}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600, color: C.red }}>{fnum(d.QteRestante)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            )}

            {/* ── Charts Row: Cost Center + Magasin ── */}
            <div className="an-charts-row">
              <article className="panel chart-panel">
                <header className="panel-header">
                  <div><span>Répartition</span><h2>Sorties par centre de coût</h2></div>
                  <small>{byCostCenter.length} centre{byCostCenter.length > 1 ? 's' : ''}</small>
                </header>
                <div className="chart-wrap">
                  {byCostCenter.length > 0 ? (
                    <ResponsiveContainer width="100%" height={Math.max(200, byCostCenter.length * 32)}>
                      <BarChart data={byCostCenter} layout="vertical" margin={{ left: 10, right: 20 }}>
                        <CartesianGrid horizontal={false} stroke="#eee7df" strokeDasharray="4 4" />
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={120} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: C.muted }} />
                        <Tooltip content={<ChartTooltipContent />} />
                        <Bar dataKey="montant" name="Montant DA" fill={C.red} radius={[0, 6, 6, 0]} maxBarSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <div style={{ padding: 30, textAlign: 'center', color: C.muted, fontSize: 12 }}>Aucune donnée</div>}
                </div>
              </article>

              <article className="panel chart-panel">
                <header className="panel-header">
                  <div><span>Répartition</span><h2>Sorties par magasin</h2></div>
                  <small>{byMagasin.length} magasin{byMagasin.length > 1 ? 's' : ''}</small>
                </header>
                <div className="chart-wrap">
                  {byMagasin.length > 0 ? (
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie data={byMagasin} dataKey="montant" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3}>
                          {byMagasin.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                        </Pie>
                        <Tooltip content={<ChartTooltipContent />} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <div style={{ padding: 30, textAlign: 'center', color: C.muted, fontSize: 12 }}>Aucune donnée</div>}
                </div>
              </article>
            </div>

            {/* ── Money Flow ── */}
            <div className="an-charts-row">
              <article className="panel chart-panel" style={{ flex: '1 1 100%' }}>
                <header className="panel-header">
                  <div><span>Flux</span><h2>Flux de valeur — Sorties vs Réceptions</h2></div>
                  <div style={{ display: 'flex', gap: 16, fontSize: 11 }}>
                    <span style={{ color: C.red, fontWeight: 600 }}>Sorties: {fshort(totalMontantSorties)} DA</span>
                    <span style={{ color: C.green, fontWeight: 600 }}>Réceptions: {fshort(totalMontantReceptions)} DA</span>
                  </div>
                </header>
                <div className="chart-wrap" style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '16px 20px' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                      <div style={{ flex: 1, background: '#f0ebe4', borderRadius: 8, height: 28, overflow: 'hidden', position: 'relative' }}>
                        {totalMontantSorties + totalMontantReceptions > 0 && (
                          <>
                            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(totalMontantReceptions / (totalMontantSorties + totalMontantReceptions)) * 100}%`, background: C.green, borderRadius: '8px 0 0 8px', transition: 'width 0.5s' }} />
                            <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: `${(totalMontantSorties / (totalMontantSorties + totalMontantReceptions)) * 100}%`, background: C.red, borderRadius: '0 8px 8px 0', transition: 'width 0.5s' }} />
                          </>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div style={{ padding: '12px 16px', background: '#e8f5e9', borderRadius: 10 }}>
                        <div style={{ fontSize: 10, color: C.green, fontWeight: 600, marginBottom: 4 }}>RÉCEPTIONS (IN)</div>
                        <div style={{ fontSize: 20, fontWeight: 700, color: C.green }}>{fmoney(totalMontantReceptions)} DA</div>
                        <div style={{ fontSize: 10, color: C.muted }}>{receptions.length} ligne{receptions.length > 1 ? 's' : ''} · {byFournisseur.length} fournisseur{byFournisseur.length > 1 ? 's' : ''}</div>
                      </div>
                      <div style={{ padding: '12px 16px', background: '#fdecea', borderRadius: 10 }}>
                        <div style={{ fontSize: 10, color: C.red, fontWeight: 600, marginBottom: 4 }}>SORTIES (OUT)</div>
                        <div style={{ fontSize: 20, fontWeight: 700, color: C.red }}>{fmoney(totalMontantSorties)} DA</div>
                        <div style={{ fontSize: 10, color: C.muted }}>{totalSorties} ligne{totalSorties > 1 ? 's' : ''} · {byCostCenter.length} centre{byCostCenter.length > 1 ? 's' : ''} de coût</div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </div>

            {/* ── Supplier receptions ── */}
            {receptions.length > 0 && (
              <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <header className="panel-header" style={{ padding: '14px 18px' }}>
                  <div>
                    <span>Réceptions</span>
                    <h2>Réceptions par fournisseur</h2>
                  </div>
                  {receptionsSansFacture.length > 0 && (
                    <span style={{ padding: '3px 10px', borderRadius: 8, fontSize: 10, fontWeight: 600, background: '#fff3cd', color: '#856404' }}>
                      {receptionsSansFacture.length} sans facture
                    </span>
                  )}
                </header>
                <div style={{ overflowX: 'auto', maxHeight: 300, overflowY: 'auto' }}>
                  <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #e8e2da' }}>
                        {['Fournisseur', 'Lignes', 'Montant DA', 'Sans facture'].map(h => (
                          <th key={h} style={{ padding: '8px 10px', textAlign: h === 'Fournisseur' ? 'left' : 'right', color: C.muted, fontSize: 10, fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {byFournisseur.map((f, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #f0ebe4' }}>
                          <td style={{ padding: '6px 10px', fontWeight: 500 }}>{f.name}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right' }}>{f.count}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600, color: C.green }}>{fmoney(f.montant)}</td>
                          <td style={{ padding: '6px 10px', textAlign: 'right' }}>
                            {f.sansFacture > 0
                              ? <span style={{ padding: '2px 6px', borderRadius: 6, fontSize: 10, background: '#fff3cd', color: '#856404', fontWeight: 600 }}>{f.sansFacture}</span>
                              : <span style={{ color: C.green, fontSize: 10 }}>✓</span>
                            }
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            )}

            {/* ── Cross-dock ── */}
            {crossDock.length > 0 && (
              <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <header className="panel-header" style={{ padding: '14px 18px', background: '#e3f2fd' }}>
                  <div>
                    <span style={{ color: C.blue, fontWeight: 700, fontSize: 10, textTransform: 'uppercase' }}>Attention</span>
                    <h2 style={{ fontSize: 14, color: C.blue }}>Articles reçus et sortis le même jour — {crossDock.length}</h2>
                  </div>
                  <small style={{ color: C.blue }}>Cross-dock / pas de stock réel</small>
                </header>
                <div style={{ overflowX: 'auto', maxHeight: 250, overflowY: 'auto' }}>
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
                </div>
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
                              <div style={{ color: C.gold }}>Sorties: {fshort(d?.sorties)} DA</div>
                              <div style={{ color: C.green }}>Réceptions: {fshort(d?.receptions)} DA</div>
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

            {/* ── Cost center detail table ── */}
            {byCostCenter.length > 0 && (
              <article className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <header className="panel-header" style={{ padding: '14px 18px' }}>
                  <div>
                    <span>Détail</span>
                    <h2>Consommation par centre de coût</h2>
                  </div>
                  <small>{byCostCenter.length} centre{byCostCenter.length > 1 ? 's' : ''}</small>
                </header>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #e8e2da' }}>
                        {['Centre de coût', 'Sorties', 'Sans demande', 'Montant DA', 'Conformité'].map(h => (
                          <th key={h} style={{ padding: '8px 10px', textAlign: h === 'Centre de coût' ? 'left' : 'right', color: C.muted, fontSize: 10, fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {byCostCenter.map((cc, i) => {
                        const rate = cc.count > 0 ? Math.round(((cc.count - cc.sansDemande) / cc.count) * 100) : 100;
                        return (
                          <tr key={i} style={{ borderBottom: '1px solid #f0ebe4' }}>
                            <td style={{ padding: '8px 10px', fontWeight: 500, color: C.ink }}>{cc.name}</td>
                            <td style={{ padding: '8px 10px', textAlign: 'right' }}>{cc.count}</td>
                            <td style={{ padding: '8px 10px', textAlign: 'right', color: cc.sansDemande > 0 ? C.red : C.green, fontWeight: 600 }}>
                              {cc.sansDemande > 0 ? cc.sansDemande : '✓'}
                            </td>
                            <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 600 }}>{fmoney(cc.montant)}</td>
                            <td style={{ padding: '8px 10px', textAlign: 'right' }}>
                              <span style={{
                                padding: '3px 8px', borderRadius: 10, fontSize: 10, fontWeight: 700,
                                background: rate === 100 ? '#e8f5e9' : rate >= 50 ? '#fff8e1' : '#fdecea',
                                color: rate === 100 ? C.green : rate >= 50 ? '#8d6e3f' : C.red,
                              }}>{rate}%</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </article>
            )}
          </>
        )}
      </main>
    </div>
  );
}
