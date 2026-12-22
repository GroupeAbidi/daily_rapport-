import { supabase, cloudEnabled } from './supabase.js';

export { cloudEnabled };

const CANONICAL = [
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
const JUNK = new Set(['1221', 'rapport_caisses_manager']);

function match(rawKey, rawName) {
  const k = (rawKey || '').replace(/_?\d{2}_\d{2}_\d{4}$/, '').replace(/_+$/, '').toLowerCase();
  const n = (rawName || '').replace(/\s*\d{2}\.\d{2}\.\d{4}\s*$/, '').trim().toLowerCase();
  if (JUNK.has(k)) return null;
  for (const c of CANONICAL) {
    if (k === c.key || c.aliases.some(a => k === a || n === a) || (n && c.name.toLowerCase() === n) || (n && n.length >= 4 && c.name.toLowerCase().startsWith(n))) return c;
  }
  return { key: k, name: rawName?.replace(/\s*\d{2}\.\d{2}\.\d{4}\s*$/, '').trim() || k };
}

function stripDateFromKey(key, name) {
  const m = match(key, name);
  return m ? m.key : null;
}
function stripDateFromName(name, key) {
  const m = match(key, name);
  return m ? m.name : (name || '').replace(/\s*\d{2}\.\d{2}\.\d{4}\s*$/, '').trim();
}

export async function loadTreasuryReports() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('treasury_reports')
    .select('*')
    .order('report_date', { ascending: false });
  if (error) throw error;
  return (data || []).filter(r => stripDateFromKey(r.entity_key, r.entity_name)).map(r => ({
    key: stripDateFromKey(r.entity_key, r.entity_name),
    name: stripDateFromName(r.entity_name, r.entity_key),
    solde_initial: Number(r.solde_initial),
    total_recette: Number(r.total_recette),
    total_depense: Number(r.total_depense),
    solde_final: Number(r.solde_final),
    balance: Number(r.balance),
    comptes: r.comptes || [],
    report_date: formatDateLabel(r.report_date),
    report_date_iso: r.report_date,
  }));
}

export async function upsertTreasuryReport(entity, reportDateIso, userId) {
  if (!supabase) return null;
  const payload = {
    report_date: reportDateIso,
    entity_key: entity.key,
    entity_name: entity.name || '',
    solde_initial: entity.solde_initial ?? 0,
    total_recette: entity.total_recette ?? 0,
    total_depense: entity.total_depense ?? 0,
    solde_final: entity.solde_final ?? 0,
    balance: entity.balance ?? 0,
    comptes: entity.comptes || [],
    created_by: userId || null,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from('treasury_reports')
    .upsert(payload, { onConflict: 'report_date,entity_key' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTreasuryReports() {
  if (!supabase) return;
  const { error } = await supabase.from('treasury_reports').delete().not('id', 'is', null);
  if (error) throw error;
}

function formatDateLabel(isoDate) {
  if (!isoDate) return '';
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}
