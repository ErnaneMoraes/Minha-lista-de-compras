import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

export const SUPABASE_TAG_BUCKET = 'etiquetas';
export const SUPABASE_TAG_PHOTOS_TABLE = 'tag_photos';
export const SUPABASE_SCANNED_PRODUCTS_TABLE = 'scanned_products';
export const SUPABASE_MISSING_CONFIG_ERROR =
  'Configuração do Supabase ausente neste build (EXPO_PUBLIC_SUPABASE_URL / ANON_KEY).';

const expoExtra =
  Constants?.expoConfig?.extra ||
  Constants?.manifest2?.extra?.expoClient?.extra ||
  {};

const supabaseUrl = String(
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
    expoExtra.EXPO_PUBLIC_SUPABASE_URL ||
    expoExtra.supabaseUrl ||
    ''
).trim();

const supabaseAnonKey = String(
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    expoExtra.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    expoExtra.supabaseAnonKey ||
    ''
).trim();

export function isSupabaseConfigured() {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export function getSupabaseConfigError() {
  return isSupabaseConfigured() ? null : SUPABASE_MISSING_CONFIG_ERROR;
}

export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  : null;

export function getSupabaseClient() {
  return supabase;
}
