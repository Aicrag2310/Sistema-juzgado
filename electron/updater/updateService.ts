import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { app, shell } from 'electron';
import { localDb } from '../db/database';

export interface UpdateManifest {
  version: string;
  minSupportedVersion?: string;
  mandatory?: boolean;
  releaseDate?: string;
  title?: string;
  downloadUrl: string;
  changelog: string[];
}

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'offline' | 'not-configured' | 'error';
  currentVersion: string;
  mandatory?: boolean;
  manifest?: UpdateManifest;
  error?: string;
}

/**
 * Compara dos versiones semver (ej. "1.0.2" vs "1.0.10").
 * Retorna > 0 si a > b, < 0 si a < b, 0 si son iguales.
 */
export function compareSemver(a: string, b: string): number {
  const pa = String(a || '0.0.0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

export function getAppVersion(): string {
  try {
    return app.getVersion();
  } catch {
    return '1.0.0';
  }
}

export const DEFAULT_UPDATE_MANIFEST_URL =
  'https://raw.githubusercontent.com/Aicrag2310/Sistema-juzgado/dev/update-manifest.json';

export function getUpdateManifestUrl(): string {
  const row = localDb.queryOne<{ valor: string }>("SELECT valor FROM configuracion WHERE clave = 'update_url'");
  const saved = (row?.valor || '').trim();
  return saved || DEFAULT_UPDATE_MANIFEST_URL;
}

export async function checkForUpdates(overrideUrl?: string): Promise<UpdateCheckResult> {
  const currentVersion = getAppVersion();
  const url = (overrideUrl !== undefined ? overrideUrl : getUpdateManifestUrl()).trim();

  if (!url) {
    return { status: 'not-configured', currentVersion };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}t=${Date.now()}`, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
        'User-Agent': `Sistema-Juzgado/${currentVersion}`,
      },
    });
    if (!res.ok) {
      return { status: 'error', currentVersion, error: `HTTP ${res.status}` };
    }
    const manifest = (await res.json()) as UpdateManifest;
    if (!manifest || !manifest.version || !manifest.downloadUrl) {
      return { status: 'error', currentVersion, error: 'El manifiesto de actualización no tiene version o downloadUrl.' };
    }

    if (compareSemver(manifest.version, currentVersion) > 0) {
      const belowMin =
        manifest.minSupportedVersion && compareSemver(currentVersion, manifest.minSupportedVersion) < 0;
      const mandatory = Boolean(manifest.mandatory || belowMin);
      return {
        status: 'update-available',
        currentVersion,
        mandatory,
        manifest: {
          ...manifest,
          changelog: Array.isArray(manifest.changelog) ? manifest.changelog : [],
        },
      };
    }

    return { status: 'up-to-date', currentVersion, manifest };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { status: 'offline', currentVersion, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

export async function downloadAndInstallUpdate(
  downloadUrl: string,
  version: string,
  onProgress: (percent: number, downloadedMb: string, totalMb: string) => void
): Promise<{ ok: boolean; filePath?: string; error?: string }> {
  try {
    // 1. Respaldar y guardar la base de datos antes de actualizar
    localDb.createAutoBackup(`antes_actualizar_v${version}`);
    localDb.save();

    const res = await fetch(downloadUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': `Sistema-Juzgado/${getAppVersion()}`,
        Accept: 'application/octet-stream, */*',
      },
    });
    if (!res.ok || !res.body) {
      return { ok: false, error: `No se pudo descargar el instalador (HTTP ${res.status}).` };
    }

    const totalBytes = Number(res.headers.get('content-length') || 0);
    const updatesDir = path.join(app.getPath('userData'), 'updates');
    fs.mkdirSync(updatesDir, { recursive: true });

    const cleanVer = version.replace(/[^0-9A-Za-z._-]/g, '');
    const ext = downloadUrl.toLowerCase().endsWith('.exe') ? '.exe' : path.extname(new URL(downloadUrl).pathname) || '.exe';
    const destPath = path.join(updatesDir, `Sistema-Juzgado-Setup-${cleanVer}${ext}`);

    // Si existía un archivo parcial previo, borrarlo
    if (fs.existsSync(destPath)) {
      try {
        fs.unlinkSync(destPath);
      } catch {
        // ignore
      }
    }

    const reader = res.body.getReader();
    const out = fs.createWriteStream(destPath);
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        out.write(Buffer.from(value));
        received += value.length;
        const pct = totalBytes > 0 ? Math.min(100, Math.round((received / totalBytes) * 100)) : 50;
        onProgress(
          pct,
          (received / (1024 * 1024)).toFixed(1),
          totalBytes > 0 ? (totalBytes / (1024 * 1024)).toFixed(1) : '?'
        );
      }
    }

    await new Promise<void>((resolve, reject) => {
      out.end(() => resolve());
      out.on('error', reject);
    });

    if (received < 1024 * 100) {
      return { ok: false, error: 'El archivo descargado está incompleto o corrupto. Intenta de nuevo.' };
    }

    onProgress(100, (received / (1024 * 1024)).toFixed(1), (received / (1024 * 1024)).toFixed(1));

    // En Windows: lanzar el instalador desacoplado y cerrar inmediatamente para evitar bloqueos de archivos
    if (process.platform === 'win32' && destPath.toLowerCase().endsWith('.exe')) {
      try {
        const child = spawn(destPath, ['--updated'], {
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
        });
        child.unref();
        // Guardar DB y salir de inmediato tras 250ms para que el IPC responda y el instalador tome el control
        setTimeout(() => {
          try {
            localDb.save();
          } catch {
            // ignore
          }
          app.exit(0);
        }, 250);
      } catch {
        const errMsg = await shell.openPath(destPath);
        if (errMsg) {
          shell.showItemInFolder(destPath);
        } else {
          setTimeout(() => app.exit(0), 250);
        }
      }
    } else {
      shell.showItemInFolder(destPath);
    }

    return { ok: true, filePath: destPath };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
