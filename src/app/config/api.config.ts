export const API_URL = 'https://evena-api-v3-ezcucshsgfhxbdcw.southafricanorth-01.azurewebsites.net/api';
export const API_ORIGIN = API_URL.replace(/\/api$/, '');
export function imagemUrl(url?: string | null): string { return url?.startsWith('/uploads/') ? API_ORIGIN + url : (url || ''); }
export function mapsUrl(query: string): string { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query); }
