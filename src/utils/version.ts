export const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

export const APP_BUILD_TIME =
  typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : '';

export function formatBuildTime(value: string = APP_BUILD_TIME): string {
  if (!value) return 'horário indisponível';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function versionLabel(): string {
  return APP_BUILD_TIME
    ? `${APP_VERSION} · ${formatBuildTime(APP_BUILD_TIME)}`
    : APP_VERSION;
}

export function exposeAppVersion(): void {
  if (typeof window === 'undefined') return;
  window.__APP_VERSION__ = versionLabel();
  window.__APP_BUILD_TIME__ = APP_BUILD_TIME;
}
