export const supabaseUrl = 'https://xdghhelhbkmwyjobnsek.supabase.co';
export const supabasePublishableKey = 'sb_publishable_yZAneKxarQwyYVV54dTZDQ_0cTjQtqe';

export function isBrowserHttp() {
  return typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
}

export const databaseEnabled = Boolean(supabaseUrl && supabasePublishableKey && isBrowserHttp());
