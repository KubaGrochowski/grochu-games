import { supabase } from './supabase';
import { DEMO, demoInventory } from './demo';
import { authErrorMessage } from '../auth/useAuth';

/** Id posiadanych przedmiotów (RLS: tylko własne). */
export async function loadInventory(): Promise<string[]> {
  if (DEMO) return [...demoInventory];
  if (!supabase) throw new Error('Brak konfiguracji Supabase.');
  const { data, error } = await supabase.from('inventory').select('item_id');
  if (error) throw new Error(authErrorMessage(error));
  return (data as { item_id: string }[]).map((r) => r.item_id);
}
