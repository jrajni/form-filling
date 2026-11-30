import 'server-only';

import type { createSupabaseServerClient } from '@/lib/supabase/server';
import type { EpisodeRecord } from './model';

export type SignedInClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;
const episodeColumns = 'id,participant_id,headache_date,started_at,ended_at,intensity,medication_taken,triggers,symptoms,headache_medications(position,name,dosage,relief,minutes_to_relief)';

export async function loadEpisodes(supabase: SignedInClient, filters: {
  participantIds?: string[]; from?: string; to?: string;
} = {}) {
  if (filters.participantIds?.length === 0) return [];
  const episodes: EpisodeRecord[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    let query = supabase.from('headache_episodes').select(episodeColumns)
      .order('headache_date', { ascending: false }).order('started_at', { ascending: false }).order('id')
      .range(offset, offset + pageSize - 1);
    if (filters.participantIds) query = query.in('participant_id', filters.participantIds);
    if (filters.from) query = query.gte('headache_date', filters.from);
    if (filters.to) query = query.lte('headache_date', filters.to);
    const { data, error } = await query.returns<EpisodeRecord[]>();
    if (error || !data) return null;
    episodes.push(...data);
    if (data.length < pageSize) return episodes;
  }
}
