import { supabase } from './supabase';
import { DEMO } from './demo';
import { authErrorMessage } from '../auth/useAuth';
import { demoCall } from '../battle/demoEngine';

/** Wywołanie funkcji w bazie (w trybie demo — lokalny silnik). Błędy po polsku. */
export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (DEMO) {
    try {
      return (await demoCall(fn, args)) as T;
    } catch (e) {
      throw new Error(authErrorMessage(e));
    }
  }
  if (!supabase) throw new Error('Brak konfiguracji Supabase.');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(authErrorMessage(error));
  return data as T;
}
