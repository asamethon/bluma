/** Ayarlar'daki sürüm satırı ve destek kopyası için saf biçimlendirme (native import yok, test edilebilir). */
export type VersionInfo = {
  appVersion: string;
  buildNumber: string | null;
  /** Çalışan OTA'nın kimliği; gömülü pakette (veya dev'de) null. */
  updateId: string | null;
  runtimeVersion: string | null;
  channel: string | null;
};

const SHORT_ID_LENGTH = 8;

/** "4.0.0 (33) · b1d72305"; gömülü pakette OTA yerine `embeddedLabel` yazılır. */
export function formatVersionLabel(info: VersionInfo, embeddedLabel: string): string {
  const base = info.buildNumber ? `${info.appVersion} (${info.buildNumber})` : info.appVersion;
  const ota = info.updateId ? info.updateId.slice(0, SHORT_ID_LENGTH) : embeddedLabel;
  return `${base} · ${ota}`;
}

/** Destek yazışmasına yapıştırılacak tam kimlik; dile bağlı değil, bilerek İngilizce anahtarlar. */
export function formatSupportInfo(info: VersionInfo): string {
  return [
    `version: ${info.buildNumber ? `${info.appVersion} (${info.buildNumber})` : info.appVersion}`,
    `updateId: ${info.updateId ?? 'embedded'}`,
    `runtimeVersion: ${info.runtimeVersion ?? '-'}`,
    `channel: ${info.channel ?? '-'}`,
  ].join('\n');
}
