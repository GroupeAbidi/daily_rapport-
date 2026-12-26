import { supabase, cloudEnabled } from './supabase.js';

export { cloudEnabled };

export async function loadMagasinReports() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('magasin_reports')
    .select('*')
    .order('report_date', { ascending: true });
  if (error) throw error;
  return (data || []).map(r => ({
    date: r.report_date,
    source: r.source || '',
    sorties: r.sorties || [],
    receptions: r.receptions || [],
    demandes: r.demandes || [],
    totals: r.totals || {},
    _id: r.id,
  }));
}

export async function upsertMagasinReport(report, userId) {
  if (!supabase) return null;
  const payload = {
    report_date: report.date,
    source: report.source || '',
    sorties: report.sorties || [],
    receptions: report.receptions || [],
    demandes: report.demandes || [],
    totals: report.totals || {},
    created_by: userId || null,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from('magasin_reports')
    .upsert(payload, { onConflict: 'report_date' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteMagasinReports() {
  if (!supabase) return;
  const { error } = await supabase.from('magasin_reports').delete().not('id', 'is', null);
  if (error) throw error;
}
