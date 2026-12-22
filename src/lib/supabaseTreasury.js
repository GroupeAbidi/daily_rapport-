import { supabase, cloudEnabled } from './supabase.js';

export { cloudEnabled };

const KEY_ALIASES = { bascul: 'bascule', '1221': null, minoterie: null };
const NAME_ALIASES = { 'BASCUL': 'BASCULE' };

function stripDateFromKey(key) {
  const stripped = (key || '').replace(/_?\d{2}_\d{2}_\d{4}$/, '').replace(/_+$/, '');
  if (stripped in KEY_ALIASES) return KEY_ALIASES[stripped];
  return stripped;
}
function stripDateFromName(n) {
  const stripped = (n || '').replace(/\s*\d{2}\.\d{2}\.\d{4}\s*$/, '').trim();
  return NAME_ALIASES[stripped] || stripped;
}

export async function loadTreasuryReports() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('treasury_reports')
    .select('*')
    .order('report_date', { ascending: false });
  if (error) throw error;
  return (data || []).filter(r => stripDateFromKey(r.entity_key)).map(r => ({
    key: stripDateFromKey(r.entity_key),
    name: stripDateFromName(r.entity_name),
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
