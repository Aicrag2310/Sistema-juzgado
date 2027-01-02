import './streamPolyfill';
import path from 'path';
import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import { localDb } from './db/database';
import { hashPassword, verifyPassword } from './db/auth';
import { normalizeCausaKey, normalizeTextKey, validateDateOrder, validateTimeOrder } from './db/validators';
import {
  exportAudienciasExcel,
  exportCarpetasCasaExcel,
  exportExpedienteExcel,
  exportGenericModuleExcel,
  exportLibroGobiernoExcel,
} from './export/excelExporter';
import { calculateEstadisticaMensual } from './export/estadisticaCalculator';
import { exportPenalesOralesExcel } from './export/penalesOralesExporter';
import {
  addRowToApartado,
  clonePlantillaToYear,
  deletePlantilla,
  deletePlantillaRow,
  exportPlantillaFilledExcel,
  getPlantillaByYear,
  getPlantillasList,
  previewPlantillaExcel,
  renameApartado,
  SavePlantillaPayload,
  savePlantillaToDb,
  updatePlantillaCell,
  updatePlantillaMesCorte,
  updatePlantillaRowMeta,
} from './export/plantillaEstadisticaService';
import { importExcelsFromFolder } from './import/excelImporter';
import { commitModuleExcelImport, ImportableModulo, previewModuleExcel } from './import/moduleExcelImporter';
import { checkForUpdates, downloadAndInstallUpdate, getAppVersion } from './updater/updateService';

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  Menu.setApplicationMenu(null);
  const iconPath = path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    icon: iconPath,
    title: 'Sistema de Gestión Judicial — Distrito XI, Colotlán, Jalisco',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    mainWindow.maximize();
    mainWindow.show();
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function getCausaListQuery(filters: { anio?: number | null; search?: string; estado?: string; delito?: string }) {
  const where: string[] = [];
  const params: unknown[] = [];

  if (filters.anio) {
    where.push('c.anio = ?');
    params.push(filters.anio);
  }
  if (filters.estado && filters.estado !== 'TODOS') {
    where.push('c.estado = ?');
    params.push(filters.estado);
  }
  if (filters.delito && filters.delito.trim() && filters.delito !== 'TODOS') {
    where.push('c.delito LIKE ?');
    params.push(`%${filters.delito.trim()}%`);
  }
  if (filters.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    where.push(`(
      c.numero_causa LIKE ? OR
      c.carpeta_investigacion LIKE ? OR
      c.delito LIKE ? OR
      c.municipio LIKE ? OR
      c.juez_turno LIKE ? OR
      EXISTS (SELECT 1 FROM partes p WHERE p.causa_id = c.id AND p.nombre_completo LIKE ?)
    )`);
    params.push(q, q, q, q, q, q);
  }

  const sql = `
    SELECT
      c.*,
      COALESCE((SELECT GROUP_CONCAT(p.nombre_completo, '; ') FROM partes p WHERE p.causa_id = c.id AND p.rol = 'IMPUTADO'), '') AS imputados,
      (SELECT COUNT(*) FROM partes p WHERE p.causa_id = c.id AND p.rol = 'IMPUTADO') AS num_imputados,
      COALESCE((SELECT GROUP_CONCAT(p.nombre_completo, '; ') FROM partes p WHERE p.causa_id = c.id AND p.rol = 'VICTIMA'), '') AS victimas,
      (SELECT COUNT(*) FROM audiencias a WHERE a.causa_id = c.id OR a.numero_causa = c.numero_causa) AS total_audiencias
    FROM causas c
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY c.anio DESC, c.id DESC
  `;
  return localDb.queryAll<Record<string, unknown>>(sql, params);
}

function getAudienciasQuery(filters: { anio?: number | null; search?: string; juez?: string }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filters.anio) {
    where.push('a.anio = ?');
    params.push(filters.anio);
  }
  if (filters.juez && filters.juez !== 'TODOS') {
    where.push('a.juez LIKE ?');
    params.push(`%${filters.juez.trim()}%`);
  }
  if (filters.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    where.push(`(
      a.numero_causa LIKE ? OR
      a.carpeta_investigacion LIKE ? OR
      a.tipo_audiencia LIKE ? OR
      a.delito LIKE ? OR
      a.juez LIKE ? OR
      a.imputado_nombre LIKE ? OR
      a.victima_nombre LIKE ? OR
      a.municipio LIKE ?
    )`);
    params.push(q, q, q, q, q, q, q, q);
  }
  const sql = `
    SELECT a.*
    FROM audiencias a
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY a.fecha DESC, a.id DESC
  `;
  return localDb.queryAll<Record<string, unknown>>(sql, params);
}

function getModuloRows(modulo: string, filters: { search?: string; anio?: number | null }) {
  const q = (filters?.search || '').trim();
  const like = `%${q}%`;
  const anio = filters?.anio || null;

  const yearClause = (col: string, params: unknown[]) => {
    if (!anio) return '';
    params.push(`${anio}-%`);
    return `${col} LIKE ?`;
  };

  if (modulo === 'medidas_cautelares') {
    const w: string[] = [];
    const p: unknown[] = [];
    const yc = yearClause('fecha', p);
    if (yc) w.push(yc);
    if (q) {
      w.push('(numero_causa LIKE ? OR imputado LIKE ? OR juez LIKE ? OR carpeta_investigacion LIKE ?)');
      p.push(like, like, like, like);
    }
    return localDb.queryAll<Record<string, unknown>>(
      `SELECT *, CASE WHEN fecha_fenece != '' THEN CAST(julianday(fecha_fenece) - julianday(date('now','localtime')) AS INTEGER) ELSE NULL END AS dias_restantes
       FROM medidas_cautelares ${w.length ? 'WHERE ' + w.join(' AND ') : ''}
       ORDER BY fecha DESC, id DESC`,
      p
    );
  }

  if (modulo === 'prision_preventiva') {
    const w: string[] = [];
    const p: unknown[] = [];
    const yc = yearClause('fecha_inicio', p);
    if (yc) w.push(yc);
    if (q) {
      w.push('(numero_causa LIKE ? OR imputado LIKE ? OR delito LIKE ? OR tipo_prision LIKE ?)');
      p.push(like, like, like, like);
    }
    return localDb.queryAll<Record<string, unknown>>(
      `SELECT *, CASE WHEN fecha_fenece != '' THEN CAST(julianday(fecha_fenece) - julianday(date('now','localtime')) AS INTEGER) ELSE NULL END AS dias_restantes
       FROM prision_preventiva ${w.length ? 'WHERE ' + w.join(' AND ') : ''}
       ORDER BY fecha_fenece ASC, id DESC`,
      p
    );
  }

  if (modulo === 'suspension_condicional') {
    const w: string[] = [];
    const p: unknown[] = [];
    const yc = yearClause('fecha', p);
    if (yc) w.push(yc);
    if (q) {
      w.push('(numero_causa LIKE ? OR imputado LIKE ? OR carpeta_investigacion LIKE ? OR situacion LIKE ?)');
      p.push(like, like, like, like);
    }
    return localDb.queryAll<Record<string, unknown>>(
      `SELECT *, CASE WHEN fecha_fenece != '' THEN CAST(julianday(fecha_fenece) - julianday(date('now','localtime')) AS INTEGER) ELSE NULL END AS dias_restantes
       FROM suspension_condicional ${w.length ? 'WHERE ' + w.join(' AND ') : ''}
       ORDER BY fecha DESC, id DESC`,
      p
    );
  }

  if (modulo === 'ordenes_aprehension' || modulo === 'ordenes_comparecencia') {
    const tipo = modulo === 'ordenes_aprehension' ? 'APREHENSION' : 'COMPARECENCIA';
    const w: string[] = ['tipo_orden = ?'];
    const p: unknown[] = [tipo];
    const yc = yearClause('fecha', p);
    if (yc) w.push(yc);
    if (q) {
      w.push('(numero_causa LIKE ? OR nombre LIKE ? OR delito LIKE ? OR juez LIKE ? OR sentido LIKE ?)');
      p.push(like, like, like, like, like);
    }
    return localDb.queryAll<Record<string, unknown>>(
      `SELECT * FROM ordenes WHERE ${w.join(' AND ')} ORDER BY fecha DESC, id DESC`,
      p
    );
  }

  if (modulo === 'sobreseimientos') {
    const w: string[] = [];
    const p: unknown[] = [];
    const yc = yearClause('fecha', p);
    if (yc) w.push(yc);
    if (q) {
      w.push('(numero_causa LIKE ? OR juez LIKE ? OR motivo LIKE ?)');
      p.push(like, like, like);
    }
    return localDb.queryAll<Record<string, unknown>>(
      `SELECT * FROM sobreseimientos ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY fecha DESC, id DESC`,
      p
    );
  }

  if (modulo === 'sentencias') {
    const w: string[] = [];
    const p: unknown[] = [];
    const yc = yearClause('fecha', p);
    if (yc) w.push(yc);
    if (q) {
      w.push('(numero_causa LIKE ? OR delito LIKE ? OR juez LIKE ? OR imputado LIKE ? OR victima LIKE ? OR sentido LIKE ?)');
      p.push(like, like, like, like, like, like);
    }
    return localDb.queryAll<Record<string, unknown>>(
      `SELECT * FROM sentencias ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY fecha DESC, id DESC`,
      p
    );
  }

  if (modulo === 'promociones') {
    const w: string[] = [];
    const p: unknown[] = [];
    const yc = yearClause('fecha', p);
    if (yc) w.push(yc);
    if (q) {
      w.push('(tipo_expediente LIKE ? OR numero_expediente LIKE ? OR promovente LIKE ? OR observaciones LIKE ?)');
      p.push(like, like, like, like);
    }
    return localDb.queryAll<Record<string, unknown>>(
      `SELECT * FROM promociones ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY fecha DESC, id DESC`,
      p
    );
  }

  // inventario
  const w: string[] = [];
  const p: unknown[] = [];
  if (q) {
    w.push('(descripcion LIKE ? OR codigo LIKE ? OR num_serie LIKE ? OR marca LIKE ? OR ubicacion LIKE ? OR responsable LIKE ?)');
    p.push(like, like, like, like, like, like);
  }
  return localDb.queryAll<Record<string, unknown>>(
    `SELECT * FROM inventario ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY num ASC, id ASC`,
    p
  );
}

function resolveCausaByNumber(numCausa: string, existingId?: unknown): number | null {
  if (existingId && Number(existingId) > 0) return Number(existingId);
  const key = normalizeCausaKey(numCausa);
  if (!key) return null;
  const exact = localDb.queryOne<{ id: number }>('SELECT id FROM causas WHERE UPPER(numero_causa) = UPPER(?)', [numCausa.trim()]);
  if (exact) return exact.id;
  const all = localDb.queryAll<{ id: number; numero_causa: string }>('SELECT id, numero_causa FROM causas');
  const match = all.find((c) => normalizeCausaKey(c.numero_causa) === key);
  return match?.id ?? null;
}

function findDuplicateCausa(numCausa: string, excludeId = 0): { id: number; numero_causa: string; delito: string; fecha_ingreso: string } | null {
  const key = normalizeCausaKey(numCausa);
  if (!key) return null;
  const all = localDb.queryAll<{ id: number; numero_causa: string; delito: string; fecha_ingreso: string }>(
    'SELECT id, numero_causa, delito, fecha_ingreso FROM causas'
  );
  return all.find((c) => c.id !== excludeId && normalizeCausaKey(c.numero_causa) === key) || null;
}

function registerHandlers(): void {
  // === AUTH & CONFIG ===
  ipcMain.handle('auth:info', () => {
    const rows = localDb.queryAll<{ clave: string; valor: string }>('SELECT clave, valor FROM configuracion');
    const map: Record<string, string> = {};
    for (const r of rows) map[r.clave] = r.valor;
    return {
      isDefaultPassword: map.clave_default_cambiada === '0',
      juzgado: map.juzgado || '',
      distrito: map.distrito || '',
      compania: map.compania || 'aicrag',
      tema_color: map.tema_color || 'blue',
      tema_modo: map.tema_modo || 'light',
    };
  });

  ipcMain.handle('config:getAll', () => {
    const rows = localDb.queryAll<{ clave: string; valor: string }>('SELECT clave, valor FROM configuracion');
    const map: Record<string, string> = {
      juzgado: 'JUZGADO DE CONTROL, ENJUICIAMIENTO, JUSTICIA INTEGRAL PARA ADOLESCENTES Y EJECUCIÓN PENAL',
      distrito: 'DÉCIMO PRIMERO — COLOTLÁN, JALISCO',
      compania: 'aicrag',
      tema_color: 'blue',
      tema_modo: 'light',
      update_url: 'https://raw.githubusercontent.com/Aicrag2310/Sistema-juzgado/dev/update-manifest.json',
    };
    for (const r of rows) {
      if (r.clave === 'update_url' && !r.valor.trim()) continue;
      map[r.clave] = r.valor;
    }
    return map;
  });

  ipcMain.handle('config:save', (_evt, entries: Record<string, string>) => {
    localDb.runTransaction(() => {
      for (const [k, v] of Object.entries(entries || {})) {
        if (!k || k === 'clave_default_cambiada') continue;
        localDb.rawRun('INSERT OR REPLACE INTO configuracion (clave, valor) VALUES (?, ?)', [k, String(v ?? '')]);
      }
    });
    return { ok: true };
  });

  ipcMain.handle('auth:login', (_evt, { username, password }: { username: string; password: string }) => {
    const user = localDb.queryOne<{
      id: number;
      username: string;
      nombre: string;
      password_hash: string;
      salt: string;
      activo: number;
    }>('SELECT * FROM usuarios WHERE LOWER(username) = LOWER(?) AND activo = 1', [username.trim()]);
    if (!user || !verifyPassword(password, user.password_hash, user.salt)) {
      return { ok: false, error: 'Usuario o contraseña incorrectos.' };
    }
    return { ok: true, user: { id: user.id, username: user.username, nombre: user.nombre } };
  });

  ipcMain.handle(
    'auth:changePassword',
    (_evt, { username, currentPassword, newPassword }: { username: string; currentPassword: string; newPassword: string }) => {
      if (!newPassword || newPassword.length < 4) {
        return { ok: false, error: 'La nueva contraseña debe tener al menos 4 caracteres.' };
      }
      const user = localDb.queryOne<{ id: number; password_hash: string; salt: string }>(
        'SELECT id, password_hash, salt FROM usuarios WHERE LOWER(username) = LOWER(?)',
        [username.trim()]
      );
      if (!user || !verifyPassword(currentPassword, user.password_hash, user.salt)) {
        return { ok: false, error: 'La contraseña actual no es correcta.' };
      }
      const { hash, salt } = hashPassword(newPassword);
      localDb.run('UPDATE usuarios SET password_hash = ?, salt = ? WHERE id = ?', [hash, salt, user.id]);
      localDb.run("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('clave_default_cambiada', '1')");
      return { ok: true };
    }
  );

  ipcMain.handle(
    'auth:updateProfile',
    (
      _evt,
      {
        id,
        username,
        nombre,
        currentPassword,
        newPassword,
      }: { id: number; username: string; nombre: string; currentPassword: string; newPassword?: string }
    ) => {
      const cleanUser = (username || '').trim();
      const cleanName = (nombre || '').trim();
      if (!cleanUser || cleanUser.length < 3) {
        return { ok: false, error: 'El nombre de usuario debe tener al menos 3 caracteres.' };
      }
      if (!cleanName) {
        return { ok: false, error: 'El nombre completo no puede estar vacío.' };
      }
      const user = localDb.queryOne<{ id: number; username: string; nombre: string; password_hash: string; salt: string }>(
        'SELECT * FROM usuarios WHERE id = ?',
        [id]
      );
      if (!user || !verifyPassword(currentPassword, user.password_hash, user.salt)) {
        return { ok: false, error: 'La contraseña actual es incorrecta.' };
      }
      const dup = localDb.queryOne<{ id: number }>(
        'SELECT id FROM usuarios WHERE LOWER(username) = LOWER(?) AND id != ?',
        [cleanUser, id]
      );
      if (dup) {
        return { ok: false, error: 'Ya existe otro usuario con ese nombre.' };
      }
      if (newPassword && newPassword.trim()) {
        if (newPassword.length < 4) {
          return { ok: false, error: 'La nueva contraseña debe tener al menos 4 caracteres.' };
        }
        const { hash, salt } = hashPassword(newPassword);
        localDb.run('UPDATE usuarios SET username = ?, nombre = ?, password_hash = ?, salt = ? WHERE id = ?', [
          cleanUser,
          cleanName,
          hash,
          salt,
          id,
        ]);
        localDb.run("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('clave_default_cambiada', '1')");
      } else {
        localDb.run('UPDATE usuarios SET username = ?, nombre = ? WHERE id = ?', [cleanUser, cleanName, id]);
      }
      return { ok: true, user: { id, username: cleanUser, nombre: cleanName } };
    }
  );

  // === DASHBOARD (CON ALERTAS DE LOS 4 MÓDULOS CON VENCIMIENTO) ===
  ipcMain.handle('dashboard:summary', () => {
    const currentYear = new Date().getFullYear();
    const count = (sql: string, p: unknown[] = []) => localDb.queryOne<{ c: number }>(sql, p)?.c ?? 0;

    const alertas = localDb.queryAll<Record<string, unknown>>(
      `SELECT * FROM (
        SELECT id, causa_id, numero_causa, fecha_inicio, fecha_fenece, plazo_texto AS detalle, estatus,
               CAST(julianday(fecha_fenece) - julianday(date('now','localtime')) AS INTEGER) AS dias_restantes,
               'CIERRE DE INVESTIGACIÓN' AS modulo
        FROM cierres_investigacion
        WHERE estatus = 'VIGENTE' AND fecha_fenece != '' AND julianday(fecha_fenece) - julianday(date('now','localtime')) <= 30
        UNION ALL
        SELECT id, causa_id, numero_causa, fecha_inicio, fecha_fenece, imputado AS detalle, estatus,
               CAST(julianday(fecha_fenece) - julianday(date('now','localtime')) AS INTEGER) AS dias_restantes,
               'PRISIÓN PREVENTIVA' AS modulo
        FROM prision_preventiva
        WHERE estatus = 'VIGENTE' AND fecha_fenece != '' AND julianday(fecha_fenece) - julianday(date('now','localtime')) <= 30
        UNION ALL
        SELECT id, causa_id, numero_causa, fecha_inicio, fecha_fenece, imputado AS detalle, situacion_actual AS estatus,
               CAST(julianday(fecha_fenece) - julianday(date('now','localtime')) AS INTEGER) AS dias_restantes,
               'MEDIDAS CAUTELARES' AS modulo
        FROM medidas_cautelares
        WHERE situacion_actual = 'VIGENTE' AND fecha_fenece != '' AND julianday(fecha_fenece) - julianday(date('now','localtime')) <= 30
        UNION ALL
        SELECT id, causa_id, numero_causa, fecha_inicio, fecha_fenece, imputado AS detalle, situacion AS estatus,
               CAST(julianday(fecha_fenece) - julianday(date('now','localtime')) AS INTEGER) AS dias_restantes,
               'SUSPENSIÓN CONDICIONAL' AS modulo
        FROM suspension_condicional
        WHERE situacion = 'VIGENTE' AND fecha_fenece != '' AND julianday(fecha_fenece) - julianday(date('now','localtime')) <= 30
      ) ORDER BY dias_restantes ASC LIMIT 25`
    );

    const ultimasAudiencias = localDb.queryAll<Record<string, unknown>>(
      `SELECT id, causa_id, numero_causa, fecha, hora_programada, tipo_audiencia, juez, imputado_nombre
       FROM audiencias ORDER BY fecha DESC, id DESC LIMIT 8`
    );

    return {
      currentYear,
      stats: {
        totalCausas: count('SELECT COUNT(*) as c FROM causas'),
        causasAnio: count('SELECT COUNT(*) as c FROM causas WHERE anio = ?', [currentYear]),
        totalAudiencias: count('SELECT COUNT(*) as c FROM audiencias'),
        audienciasAnio: count('SELECT COUNT(*) as c FROM audiencias WHERE anio = ?', [currentYear]),
        cierresVigentes: count("SELECT COUNT(*) as c FROM cierres_investigacion WHERE estatus = 'VIGENTE'"),
        prisionVigente: count("SELECT COUNT(*) as c FROM prision_preventiva WHERE estatus = 'VIGENTE'"),
        scpVigente: count("SELECT COUNT(*) as c FROM suspension_condicional WHERE situacion = 'VIGENTE'"),
        totalSentencias: count('SELECT COUNT(*) as c FROM sentencias'),
        totalPromociones: count('SELECT COUNT(*) as c FROM promociones'),
        apelacionesActivas: count("SELECT COUNT(*) as c FROM apelaciones WHERE estatus = 'EN TRÁMITE'"),
        totalImputados: count("SELECT COUNT(*) as c FROM partes WHERE rol = 'IMPUTADO'"),
      },
      alertas,
      ultimasAudiencias,
    };
  });

  // === GLOBAL SEARCH ===
  ipcMain.handle('search:global', (_evt, query: string) => {
    const q = (query || '').trim();
    if (!q) return { causas: [], audiencias: [] };
    const like = `%${q}%`;
    const causas = localDb.queryAll<Record<string, unknown>>(
      `SELECT c.id, c.numero_causa, c.carpeta_investigacion, c.delito, c.municipio, c.estado, c.juez_turno,
              COALESCE((SELECT GROUP_CONCAT(p.nombre_completo, ', ') FROM partes p WHERE p.causa_id = c.id AND p.rol = 'IMPUTADO'), '') AS imputados
       FROM causas c
       WHERE c.numero_causa LIKE ? OR c.carpeta_investigacion LIKE ? OR c.delito LIKE ? OR c.juez_turno LIKE ?
          OR EXISTS (SELECT 1 FROM partes p WHERE p.causa_id = c.id AND p.nombre_completo LIKE ?)
       ORDER BY c.anio DESC, c.id DESC LIMIT 12`,
      [like, like, like, like, like]
    );
    const audiencias = localDb.queryAll<Record<string, unknown>>(
      `SELECT id, causa_id, numero_causa, fecha, tipo_audiencia, juez, imputado_nombre
       FROM audiencias
       WHERE numero_causa LIKE ? OR tipo_audiencia LIKE ? OR imputado_nombre LIKE ? OR delito LIKE ? OR juez LIKE ?
       ORDER BY fecha DESC LIMIT 10`,
      [like, like, like, like, like]
    );
    return { causas, audiencias };
  });

  // === CATALOGOS ===
  ipcMain.handle('catalogos:list', (_evt, tipo?: string) =>
    tipo
      ? localDb.queryAll('SELECT * FROM catalogos WHERE tipo = ? AND activo = 1 ORDER BY valor ASC', [tipo])
      : localDb.queryAll('SELECT * FROM catalogos WHERE activo = 1 ORDER BY tipo ASC, valor ASC')
  );

  ipcMain.handle('catalogos:listWithStats', (_evt, { tipo, search }: { tipo: string; search?: string }) => {
    const q = (search || '').trim();
    const like = `%${q}%`;
    const items = localDb.queryAll<{ id: number; tipo: string; valor: string; activo: number }>(
      `SELECT * FROM catalogos WHERE tipo = ? AND activo = 1 ${q ? 'AND valor LIKE ?' : ''} ORDER BY valor ASC`,
      q ? [tipo, like] : [tipo]
    );

    // Conteos reales por tipo para mostrar tarjetas resumen
    const totalsRows = localDb.queryAll<{ tipo: string; c: number }>(
      'SELECT tipo, COUNT(*) as c FROM catalogos WHERE activo = 1 GROUP BY tipo'
    );
    const totals: Record<string, number> = {};
    for (const r of totalsRows) totals[r.tipo] = r.c;

    // Conteo de uso por cada elemento del catálogo seleccionado
    const usageMap = new Map<string, number>();
    let usageQuery = '';
    if (tipo === 'juez') {
      usageQuery = `
        SELECT UPPER(TRIM(juez)) AS k, COUNT(*) AS c FROM (
          SELECT juez_turno AS juez FROM causas WHERE juez_turno != ''
          UNION ALL
          SELECT juez FROM audiencias WHERE juez != ''
        ) GROUP BY UPPER(TRIM(juez))`;
    } else if (tipo === 'mp') {
      usageQuery = `SELECT UPPER(TRIM(agente_mp)) AS k, COUNT(*) AS c FROM audiencias WHERE agente_mp != '' GROUP BY UPPER(TRIM(agente_mp))`;
    } else if (tipo === 'municipio') {
      usageQuery = `SELECT UPPER(TRIM(municipio)) AS k, COUNT(*) AS c FROM causas WHERE municipio != '' GROUP BY UPPER(TRIM(municipio))`;
    } else if (tipo === 'delito') {
      usageQuery = `SELECT UPPER(TRIM(delito)) AS k, COUNT(*) AS c FROM causas WHERE delito != '' GROUP BY UPPER(TRIM(delito))`;
    } else if (tipo === 'tipo_audiencia') {
      usageQuery = `SELECT UPPER(TRIM(tipo_audiencia)) AS k, COUNT(*) AS c FROM audiencias WHERE tipo_audiencia != '' GROUP BY UPPER(TRIM(tipo_audiencia))`;
    }

    if (usageQuery) {
      for (const row of localDb.queryAll<{ k: string; c: number }>(usageQuery)) {
        usageMap.set(row.k, row.c);
      }
    }

    return {
      totals,
      items: items.map((it) => ({
        ...it,
        uso: usageMap.get(it.valor.trim().toUpperCase()) ?? 0,
      })),
    };
  });

  ipcMain.handle('catalogos:add', (_evt, { tipo, valor }: { tipo: string; valor: string }) => {
    const clean = valor.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!clean) return { ok: false, error: 'El valor no puede estar vacío.' };
    const key = normalizeTextKey(clean);
    const existing = localDb.queryAll<{ id: number; valor: string; activo: number }>(
      'SELECT id, valor, activo FROM catalogos WHERE tipo = ?',
      [tipo]
    );
    const dup = existing.find((row) => normalizeTextKey(row.valor) === key);
    if (dup) {
      if (dup.activo === 1) {
        return { ok: false, error: `Ya existe "${dup.valor}" en este catálogo (no se permiten duplicados).` };
      }
      localDb.run('UPDATE catalogos SET activo = 1, valor = ? WHERE id = ?', [clean, dup.id]);
      return { ok: true, reactivated: true };
    }
    localDb.run('INSERT INTO catalogos (tipo, valor, activo) VALUES (?, ?, 1)', [tipo, clean]);
    return { ok: true };
  });

  ipcMain.handle('catalogos:update', (_evt, { id, valor }: { id: number; valor: string }) => {
    const clean = valor.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!clean) return { ok: false, error: 'El valor no puede estar vacío.' };
    const current = localDb.queryOne<{ tipo: string }>('SELECT tipo FROM catalogos WHERE id = ?', [id]);
    if (!current) return { ok: false, error: 'Elemento no encontrado.' };
    const key = normalizeTextKey(clean);
    const siblings = localDb.queryAll<{ id: number; valor: string }>(
      'SELECT id, valor FROM catalogos WHERE tipo = ? AND activo = 1 AND id != ?',
      [current.tipo, id]
    );
    const dup = siblings.find((row) => normalizeTextKey(row.valor) === key);
    if (dup) {
      return { ok: false, error: `Ya existe "${dup.valor}" en este catálogo.` };
    }
    try {
      localDb.run('UPDATE catalogos SET valor = ? WHERE id = ?', [clean, id]);
      return { ok: true };
    } catch (err) {
      if (String(err).includes('UNIQUE')) {
        return { ok: false, error: 'Ya existe un elemento con ese mismo nombre en este catálogo.' };
      }
      return { ok: false, error: String(err) };
    }
  });

  ipcMain.handle('catalogos:remove', (_evt, id: number) => {
    localDb.run('UPDATE catalogos SET activo = 0 WHERE id = ?', [id]);
    return { ok: true };
  });

  ipcMain.handle(
    'catalogos:merge',
    (_evt, { tipo, sourceIds, targetValue }: { tipo: string; sourceIds: number[]; targetValue: string }) => {
      const cleanTarget = String(targetValue || '').trim().replace(/\s+/g, ' ').toUpperCase();
      if (!cleanTarget) return { ok: false, error: 'El nombre definitivo no puede estar vacío.' };
      if (!Array.isArray(sourceIds) || sourceIds.length < 1) {
        return { ok: false, error: 'Selecciona al menos un elemento para unificar.' };
      }

      const selectedRows = sourceIds
        .map((id) => localDb.queryOne<{ id: number; valor: string }>('SELECT id, valor FROM catalogos WHERE id = ? AND tipo = ?', [id, tipo]))
        .filter((r): r is { id: number; valor: string } => Boolean(r));

      if (selectedRows.length === 0) {
        return { ok: false, error: 'No se encontraron los elementos seleccionados.' };
      }

      localDb.createAutoBackup(`antes_unificar_${tipo}`);

      const tableTargets: Record<string, Array<{ table: string; col: string }>> = {
        juez: [
          { table: 'causas', col: 'juez_turno' },
          { table: 'causas', col: 'juez_vinculacion' },
          { table: 'audiencias', col: 'juez' },
          { table: 'apelaciones', col: 'juez' },
          { table: 'medidas_proteccion_cateos', col: 'juez' },
          { table: 'amparos', col: 'juez' },
          { table: 'medidas_cautelares', col: 'juez' },
          { table: 'ordenes', col: 'juez' },
          { table: 'sobreseimientos', col: 'juez' },
          { table: 'sentencias', col: 'juez' },
        ],
        mp: [{ table: 'audiencias', col: 'agente_mp' }],
        municipio: [
          { table: 'causas', col: 'municipio' },
          { table: 'audiencias', col: 'municipio' },
        ],
        delito: [
          { table: 'causas', col: 'delito' },
          { table: 'audiencias', col: 'delito' },
          { table: 'prision_preventiva', col: 'delito' },
          { table: 'ordenes', col: 'delito' },
          { table: 'sentencias', col: 'delito' },
        ],
        tipo_audiencia: [{ table: 'audiencias', col: 'tipo_audiencia' }],
      };

      const targets = tableTargets[tipo] || [];
      let updatedRows = 0;

      localDb.runTransaction(() => {
        for (const src of selectedRows) {
          const oldVal = src.valor.trim();
          const oldUpper = oldVal.toUpperCase();
          for (const t of targets) {
            const countRow = localDb.queryOne<{ c: number }>(
              `SELECT COUNT(*) as c FROM ${t.table} WHERE UPPER(TRIM(${t.col})) = ?`,
              [oldUpper]
            );
            if (countRow && countRow.c > 0) {
              localDb.rawRun(`UPDATE ${t.table} SET ${t.col} = ? WHERE UPPER(TRIM(${t.col})) = ?`, [cleanTarget, oldUpper]);
              updatedRows += countRow.c;
            }
          }
          // Desactivar el registro antiguo si su valor es distinto al definitivo
          if (src.valor.trim().toUpperCase() !== cleanTarget) {
            localDb.rawRun('UPDATE catalogos SET activo = 0 WHERE id = ?', [src.id]);
          }
        }

        // Asegurar que el nombre definitivo quede activo y único en catalogos
        const existingTarget = localDb.queryOne<{ id: number }>(
          'SELECT id FROM catalogos WHERE tipo = ? AND UPPER(TRIM(valor)) = ?',
          [tipo, cleanTarget]
        );
        if (existingTarget) {
          localDb.rawRun('UPDATE catalogos SET valor = ?, activo = 1 WHERE id = ?', [cleanTarget, existingTarget.id]);
        } else {
          localDb.rawRun('INSERT INTO catalogos (tipo, valor, activo) VALUES (?, ?, 1)', [tipo, cleanTarget]);
        }
      });

      return { ok: true, updatedRows, mergedCount: selectedRows.length, targetValue: cleanTarget };
    }
  );

  // === CAUSAS ===
  ipcMain.handle('causas:list', (_evt, filters) => getCausaListQuery(filters || {}));

  ipcMain.handle('causas:delitosOptions', () => {
    const rows = localDb.queryAll<{ d: string }>(
      `SELECT DISTINCT UPPER(TRIM(delito)) AS d FROM (
         SELECT valor AS delito FROM catalogos WHERE tipo = 'delito' AND activo = 1
         UNION
         SELECT delito FROM causas WHERE delito IS NOT NULL AND TRIM(delito) != ''
       ) ORDER BY d ASC`
    );
    return rows.map((r) => r.d).filter(Boolean);
  });

  ipcMain.handle('causas:checkDuplicate', (_evt, { numeroCausa, excludeId }: { numeroCausa: string; excludeId?: number }) => {
    const dup = findDuplicateCausa(numeroCausa, Number(excludeId || 0));
    return dup ? { exists: true, causa: dup } : { exists: false };
  });

  ipcMain.handle('causas:get', (_evt, id: number) => {
    const causa = localDb.queryOne('SELECT * FROM causas WHERE id = ?', [id]);
    if (!causa) return null;
    const partes = localDb.queryAll('SELECT * FROM partes WHERE causa_id = ? ORDER BY rol ASC, id ASC', [id]);
    return { causa, partes };
  });

  ipcMain.handle('causas:expediente', (_evt, id: number) => {
    const causa = localDb.queryOne<Record<string, unknown>>('SELECT * FROM causas WHERE id = ?', [id]);
    if (!causa) return null;
    const num = String(causa.numero_causa || '');
    const byCausa = (table: string) =>
      localDb.queryAll(`SELECT * FROM ${table} WHERE causa_id = ? OR numero_causa = ? ORDER BY fecha DESC, id DESC`, [id, num]);
    return {
      causa,
      partes: localDb.queryAll('SELECT * FROM partes WHERE causa_id = ? ORDER BY rol ASC, id ASC', [id]),
      audiencias: byCausa('audiencias'),
      cierres: byCausa('cierres_investigacion'),
      apelaciones: byCausa('apelaciones'),
      proteccion: byCausa('medidas_proteccion_cateos'),
      amparos: byCausa('amparos'),
      medidas: byCausa('medidas_cautelares'),
      prision: byCausa('prision_preventiva'),
      suspension: byCausa('suspension_condicional'),
      ordenes: byCausa('ordenes'),
      sobreseimientos: byCausa('sobreseimientos'),
      sentencias: byCausa('sentencias'),
      promociones: localDb.queryAll(
        'SELECT * FROM promociones WHERE causa_id = ? OR numero_expediente = ? ORDER BY fecha DESC, id DESC',
        [id, num]
      ),
    };
  });

  ipcMain.handle('causas:save', (_evt, payload: { causa: Record<string, unknown>; partes: Record<string, unknown>[] }) => {
    const c = payload.causa;
    const numCausa = String(c.numero_causa || '').trim().replace(/\s*\/\s*/g, '/');
    if (!numCausa) return { ok: false, error: 'El número de Causa Penal es obligatorio (ej. 03/2026).' };
    const currentId = Number(c.id || 0);

    // Validar causa duplicada (incluyendo equivalentes como 3/2026 vs 03/2026)
    const dupCausa = findDuplicateCausa(numCausa, currentId);
    if (dupCausa) {
      return {
        ok: false,
        error: `La Causa Penal "${dupCausa.numero_causa}" ya existe (Delito: ${dupCausa.delito || 'Sin delito'}, Ingreso: ${dupCausa.fecha_ingreso || '—'}). Búscala para editarla en lugar de crearla de nuevo.`,
      };
    }

    // Validar fechas coherentes
    const errFechaConc = validateDateOrder(c.fecha_ingreso, c.fecha_conclusion, 'fecha de ingreso', 'fecha de conclusión');
    if (errFechaConc) return { ok: false, error: errFechaConc };

    // Validar partes duplicadas dentro de la misma causa
    const seenPartes = new Set<string>();
    for (const p of payload.partes || []) {
      const nombreCompleto = String(
        p.nombre_completo || [p.nombre, p.apellido_paterno, p.apellido_materno].filter(Boolean).join(' ')
      ).trim();
      if (!nombreCompleto) continue;
      const rol = p.rol === 'VICTIMA' ? 'VICTIMA' : 'IMPUTADO';
      const pKey = `${rol}:${normalizeTextKey(nombreCompleto)}`;
      if (seenPartes.has(pKey)) {
        return {
          ok: false,
          error: `La persona "${nombreCompleto}" está repetida como ${rol} dentro de esta misma causa.`,
        };
      }
      seenPartes.add(pKey);
    }

    const anioMatch = numCausa.match(/\/(\d{4})$/);
    const anio = Number(c.anio) || (anioMatch ? parseInt(anioMatch[1], 10) : new Date().getFullYear());

    try {
      const savedId = localDb.runTransaction(() => {
        let causaId = Number(c.id || 0);
        if (causaId > 0) {
          localDb.rawRun(
            `UPDATE causas SET
              numero_causa=?, anio=?, carpeta_investigacion=?, fecha_ingreso=?, fecha_turno=?,
              municipio=?, juez_turno=?, delito=?, fuero=?, fundamento_legal=?, num_delitos=?,
              forma_inicio=?, control_detencion_legal=?, vinculado_proceso=?, fecha_vinculacion=?,
              juez_vinculacion=?, estado=?, forma_conclusion=?, fecha_conclusion=?, observaciones=?,
              updated_at=datetime('now','localtime')
             WHERE id=?`,
            [
              numCausa, anio, c.carpeta_investigacion || '', c.fecha_ingreso || '', c.fecha_turno || '',
              c.municipio || '', c.juez_turno || '', c.delito || '', c.fuero || 'COMÚN', c.fundamento_legal || '',
              Number(c.num_delitos || 1), c.forma_inicio || 'SIN DETENIDO', c.control_detencion_legal || '',
              c.vinculado_proceso || '', c.fecha_vinculacion || '', c.juez_vinculacion || '',
              c.estado || 'EN TRÁMITE', c.forma_conclusion || '', c.fecha_conclusion || '', c.observaciones || '',
              causaId,
            ]
          );
          localDb.rawRun('DELETE FROM partes WHERE causa_id = ?', [causaId]);
        } else {
          causaId = localDb.rawRun(
            `INSERT INTO causas (
              numero_causa, anio, carpeta_investigacion, fecha_ingreso, fecha_turno,
              municipio, juez_turno, delito, fuero, fundamento_legal, num_delitos,
              forma_inicio, control_detencion_legal, vinculado_proceso, fecha_vinculacion,
              juez_vinculacion, estado, forma_conclusion, fecha_conclusion, observaciones
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
              numCausa, anio, c.carpeta_investigacion || '', c.fecha_ingreso || '', c.fecha_turno || '',
              c.municipio || '', c.juez_turno || '', c.delito || '', c.fuero || 'COMÚN', c.fundamento_legal || '',
              Number(c.num_delitos || 1), c.forma_inicio || 'SIN DETENIDO', c.control_detencion_legal || '',
              c.vinculado_proceso || '', c.fecha_vinculacion || '', c.juez_vinculacion || '',
              c.estado || 'EN TRÁMITE', c.forma_conclusion || '', c.fecha_conclusion || '', c.observaciones || '',
            ]
          );
        }

        for (const p of payload.partes || []) {
          const nombreCompleto = String(
            p.nombre_completo || [p.nombre, p.apellido_paterno, p.apellido_materno].filter(Boolean).join(' ')
          ).trim();
          if (!nombreCompleto) continue;
          localDb.rawRun(
            `INSERT INTO partes (
              causa_id, rol, nombre, apellido_paterno, apellido_materno, nombre_completo,
              apodos, sexo, grupo_indigena, edad, menor_edad, fecha_nacimiento,
              lugar_nacimiento, estado_civil, ocupacion, escolaridad, nacionalidad, telefono, observaciones
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
              causaId, p.rol === 'VICTIMA' ? 'VICTIMA' : 'IMPUTADO',
              p.nombre || '', p.apellido_paterno || '', p.apellido_materno || '', nombreCompleto.toUpperCase(),
              p.apodos || '', p.sexo || '', p.grupo_indigena || '', p.edad || '', p.menor_edad || 'NO',
              p.fecha_nacimiento || '', p.lugar_nacimiento || '', p.estado_civil || '', p.ocupacion || '',
              p.escolaridad || '', p.nacionalidad || 'MEXICANA', p.telefono || '', p.observaciones || '',
            ]
          );
        }
        return causaId;
      });
      return { ok: true, id: savedId };
    } catch (err) {
      const msg = String(err);
      if (msg.includes('UNIQUE constraint failed: causas.numero_causa')) {
        return { ok: false, error: `Ya existe una causa registrada con el número ${numCausa}.` };
      }
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle('causas:remove', (_evt, id: number) => {
    localDb.run('DELETE FROM causas WHERE id = ?', [id]);
    return { ok: true };
  });

  // === AUDIENCIAS ===
  ipcMain.handle('audiencias:list', (_evt, filters) => getAudienciasQuery(filters || {}));

  ipcMain.handle('audiencias:save', (_evt, a: Record<string, unknown>) => {
    const numCausa = String(a.numero_causa || '').trim().replace(/\s*\/\s*/g, '/');
    const fecha = String(a.fecha || '').trim();
    const tipoAud = String(a.tipo_audiencia || '').trim();
    if (!numCausa || !fecha || !tipoAud) {
      return { ok: false, error: 'Causa, Fecha y Tipo de Audiencia son obligatorios.' };
    }
    const timeErr = validateTimeOrder(a.hora_inicio, a.hora_fin, 'hora de inicio real', 'hora final real');
    if (timeErr) return { ok: false, error: timeErr };

    const curId = Number(a.id || 0);
    const causaKey = normalizeCausaKey(numCausa);
    const tipoKey = normalizeTextKey(tipoAud);
    const horaProg = String(a.hora_programada || '').trim();
    const sameDay = localDb.queryAll<{ id: number; numero_causa: string; tipo_audiencia: string; hora_programada: string }>(
      'SELECT id, numero_causa, tipo_audiencia, hora_programada FROM audiencias WHERE fecha = ? AND id != ?',
      [fecha, curId]
    );
    const dupAud = sameDay.find(
      (r) =>
        normalizeCausaKey(r.numero_causa) === causaKey &&
        normalizeTextKey(r.tipo_audiencia) === tipoKey &&
        String(r.hora_programada || '').trim() === horaProg
    );
    if (dupAud) {
      return {
        ok: false,
        error: `Ya existe una audiencia de "${tipoAud}" registrada para la Causa ${dupAud.numero_causa} el ${fecha}${horaProg ? ` a las ${horaProg}` : ''}.`,
      };
    }

    const anio = parseInt(fecha.slice(0, 4), 10) || new Date().getFullYear();
    const causaId = resolveCausaByNumber(numCausa, a.causa_id);
    const params = [
      causaId, numCausa, a.carpeta_investigacion || '', anio, fecha, a.hora_programada || '',
      tipoAud, a.delito || '', a.fundamento_legal || '', a.juez || '', a.situacion || '',
      a.hora_inicio || '', a.hora_fin || '', a.imputado_nombre || '', a.imputado_sexo || '',
      a.victima_nombre || '', a.victima_sexo || '', a.asesor_juridico || '', a.defensor_privado || '',
      a.defensor_publico || '', a.agente_mp || '', a.municipio || '',
      a.es_en_linea ? 1 : 0, a.es_diferida ? 1 : 0, a.es_indigena ? 1 : 0, a.observaciones || '',
    ];

    if (Number(a.id || 0) > 0) {
      localDb.run(
        `UPDATE audiencias SET
          causa_id=?, numero_causa=?, carpeta_investigacion=?, anio=?, fecha=?, hora_programada=?,
          tipo_audiencia=?, delito=?, fundamento_legal=?, juez=?, situacion=?, hora_inicio=?, hora_fin=?,
          imputado_nombre=?, imputado_sexo=?, victima_nombre=?, victima_sexo=?, asesor_juridico=?,
          defensor_privado=?, defensor_publico=?, agente_mp=?, municipio=?,
          es_en_linea=?, es_diferida=?, es_indigena=?, observaciones=?, updated_at=datetime('now','localtime')
         WHERE id=?`,
        [...params, Number(a.id)]
      );
      return { ok: true, id: Number(a.id) };
    }
    const res = localDb.run(
      `INSERT INTO audiencias (
        causa_id, numero_causa, carpeta_investigacion, anio, fecha, hora_programada,
        tipo_audiencia, delito, fundamento_legal, juez, situacion, hora_inicio, hora_fin,
        imputado_nombre, imputado_sexo, victima_nombre, victima_sexo, asesor_juridico,
        defensor_privado, defensor_publico, agente_mp, municipio,
        es_en_linea, es_diferida, es_indigena, observaciones
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      params
    );
    return { ok: true, id: res.lastInsertRowid };
  });

  ipcMain.handle('audiencias:remove', (_evt, id: number) => {
    localDb.run('DELETE FROM audiencias WHERE id = ?', [id]);
    return { ok: true };
  });

  ipcMain.handle('audiencias:resumenPorJuez', (_evt, anio: number) =>
    localDb.queryAll(
      `SELECT COALESCE(NULLIF(TRIM(juez), ''), 'SIN ASIGNAR') AS juez,
              COUNT(*) AS total,
              SUM(CASE WHEN es_diferida = 1 THEN 1 ELSE 0 END) AS diferidas,
              SUM(CASE WHEN es_en_linea = 1 THEN 1 ELSE 0 END) AS en_linea
       FROM audiencias WHERE anio = ?
       GROUP BY COALESCE(NULLIF(TRIM(juez), ''), 'SIN ASIGNAR') ORDER BY total DESC`,
      [anio]
    )
  );

  // === SEGUIMIENTO ===
  ipcMain.handle(
    'seguimiento:list',
    (_evt, { tipo, filters }: { tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos'; filters: { search?: string } }) => {
      const q = (filters?.search || '').trim();
      const like = `%${q}%`;
      if (tipo === 'cierres') {
        return localDb.queryAll(
          `SELECT *, CAST(julianday(fecha_fenece) - julianday(date('now','localtime')) AS INTEGER) AS dias_restantes
           FROM cierres_investigacion ${q ? 'WHERE numero_causa LIKE ? OR observaciones LIKE ?' : ''}
           ORDER BY CASE WHEN estatus = 'VIGENTE' THEN 0 ELSE 1 END, fecha_fenece ASC`,
          q ? [like, like] : []
        );
      }
      if (tipo === 'apelaciones') {
        return localDb.queryAll(
          `SELECT * FROM apelaciones ${q ? 'WHERE numero_causa LIKE ? OR solicita LIKE ? OR juez LIKE ? OR motivo LIKE ?' : ''} ORDER BY fecha DESC, id DESC`,
          q ? [like, like, like, like] : []
        );
      }
      if (tipo === 'proteccion') {
        return localDb.queryAll(
          `SELECT * FROM medidas_proteccion_cateos ${q ? 'WHERE numero_causa LIKE ? OR imputado LIKE ? OR victima LIKE ? OR juez LIKE ?' : ''} ORDER BY fecha DESC, id DESC`,
          q ? [like, like, like, like] : []
        );
      }
      return localDb.queryAll(
        `SELECT * FROM amparos ${q ? 'WHERE numero_causa LIKE ? OR numero_expediente LIKE ? OR juez LIKE ? OR motivo LIKE ?' : ''} ORDER BY fecha DESC, id DESC`,
        q ? [like, like, like, like] : []
      );
    }
  );

  ipcMain.handle(
    'seguimiento:save',
    (_evt, { tipo, payload }: { tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos'; payload: Record<string, unknown> }) => {
      const numCausa = String(payload.numero_causa || '').trim().replace(/\s*\/\s*/g, '/');
      const causaId = resolveCausaByNumber(numCausa, payload.causa_id);
      const id = Number(payload.id || 0);
      const causaKey = normalizeCausaKey(numCausa);

      if (tipo === 'cierres') {
        if (!numCausa || !payload.fecha_inicio || !payload.fecha_fenece) {
          return { ok: false, error: 'Causa, Fecha de Inicio y Fenece son obligatorias.' };
        }
        const dErr = validateDateOrder(payload.fecha_inicio, payload.fecha_fenece, 'fecha de inicio', 'fecha que fenece');
        if (dErr) return { ok: false, error: dErr };
        const existing = localDb.queryAll<{ id: number; numero_causa: string; fecha_inicio: string; fecha_fenece: string }>(
          'SELECT id, numero_causa, fecha_inicio, fecha_fenece FROM cierres_investigacion WHERE id != ?',
          [id]
        );
        if (
          existing.some(
            (r) =>
              normalizeCausaKey(r.numero_causa) === causaKey &&
              r.fecha_inicio === String(payload.fecha_inicio) &&
              r.fecha_fenece === String(payload.fecha_fenece)
          )
        ) {
          return { ok: false, error: `Ya existe un Cierre de Investigación para la Causa ${numCausa} con las mismas fechas.` };
        }
        const vals = [
          causaId, numCausa, payload.fecha || payload.fecha_inicio, Number(payload.plazo_meses || 0),
          payload.plazo_texto || '', payload.fecha_inicio, payload.fecha_fenece, payload.estatus || 'VIGENTE',
          payload.observaciones || '',
        ];
        if (id > 0) {
          localDb.run(`UPDATE cierres_investigacion SET causa_id=?, numero_causa=?, fecha=?, plazo_meses=?, plazo_texto=?, fecha_inicio=?, fecha_fenece=?, estatus=?, observaciones=? WHERE id=?`, [...vals, id]);
        } else {
          localDb.run(`INSERT INTO cierres_investigacion (causa_id, numero_causa, fecha, plazo_meses, plazo_texto, fecha_inicio, fecha_fenece, estatus, observaciones) VALUES (?,?,?,?,?,?,?,?,?)`, vals);
        }
        return { ok: true };
      }
      if (tipo === 'apelaciones') {
        if (!numCausa || !payload.fecha) return { ok: false, error: 'Causa y Fecha son obligatorias.' };
        const existing = localDb.queryAll<{ id: number; numero_causa: string; fecha: string; solicita: string; motivo: string }>(
          'SELECT id, numero_causa, fecha, solicita, motivo FROM apelaciones WHERE fecha = ? AND id != ?',
          [payload.fecha, id]
        );
        if (
          existing.some(
            (r) =>
              normalizeCausaKey(r.numero_causa) === causaKey &&
              normalizeTextKey(r.solicita) === normalizeTextKey(payload.solicita) &&
              normalizeTextKey(r.motivo) === normalizeTextKey(payload.motivo)
          )
        ) {
          return { ok: false, error: `Ya existe esa apelación registrada para la Causa ${numCausa} en esa fecha.` };
        }
        const vals = [causaId, numCausa, payload.fecha, payload.solicita || '', payload.juez || '', payload.motivo || '', payload.estatus || 'EN TRÁMITE', payload.observaciones || ''];
        if (id > 0) {
          localDb.run(`UPDATE apelaciones SET causa_id=?, numero_causa=?, fecha=?, solicita=?, juez=?, motivo=?, estatus=?, observaciones=? WHERE id=?`, [...vals, id]);
        } else {
          localDb.run(`INSERT INTO apelaciones (causa_id, numero_causa, fecha, solicita, juez, motivo, estatus, observaciones) VALUES (?,?,?,?,?,?,?,?)`, vals);
        }
        return { ok: true };
      }
      if (tipo === 'proteccion') {
        if (!numCausa || !payload.fecha) return { ok: false, error: 'Causa y Fecha son obligatorias.' };
        const subtipo = String(payload.subtipo || 'MEDIDA_PROTECCION');
        const existing = localDb.queryAll<{ id: number; numero_causa: string; subtipo: string; imputado: string }>(
          'SELECT id, numero_causa, subtipo, imputado FROM medidas_proteccion_cateos WHERE fecha = ? AND id != ?',
          [payload.fecha, id]
        );
        if (
          existing.some(
            (r) =>
              normalizeCausaKey(r.numero_causa) === causaKey &&
              r.subtipo === subtipo &&
              normalizeTextKey(r.imputado) === normalizeTextKey(payload.imputado)
          )
        ) {
          return { ok: false, error: `Ya existe un registro idéntico para la Causa ${numCausa} en la fecha ${payload.fecha}.` };
        }
        const vals = [
          causaId, numCausa, subtipo, payload.fecha, payload.articulo || '',
          payload.imputado || '', payload.victima || '', payload.juez || '', payload.situacion || 'OTORGADA',
          payload.tipo_medida || '', payload.duracion || '', payload.protocolo || '', payload.observaciones || '',
        ];
        if (id > 0) {
          localDb.run(`UPDATE medidas_proteccion_cateos SET causa_id=?, numero_causa=?, subtipo=?, fecha=?, articulo=?, imputado=?, victima=?, juez=?, situacion=?, tipo_medida=?, duracion=?, protocolo=?, observaciones=? WHERE id=?`, [...vals, id]);
        } else {
          localDb.run(`INSERT INTO medidas_proteccion_cateos (causa_id, numero_causa, subtipo, fecha, articulo, imputado, victima, juez, situacion, tipo_medida, duracion, protocolo, observaciones) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, vals);
        }
        return { ok: true };
      }
      const fechaStr = String(payload.fecha || '');
      if (!fechaStr) return { ok: false, error: 'La fecha es obligatoria.' };
      const numExp = String(payload.numero_expediente || '').trim();
      if (numExp) {
        const existing = localDb.queryAll<{ id: number; tipo: string; numero_expediente: string; fecha: string }>(
          'SELECT id, tipo, numero_expediente, fecha FROM amparos WHERE id != ?',
          [id]
        );
        if (
          existing.some(
            (r) =>
              normalizeTextKey(r.tipo) === normalizeTextKey(payload.tipo || 'AMPARO') &&
              normalizeCausaKey(r.numero_expediente) === normalizeCausaKey(numExp) &&
              r.fecha === fechaStr
          )
        ) {
          return { ok: false, error: `Ya existe el expediente ${numExp} registrado en la fecha ${fechaStr}.` };
        }
      }
      const anio = parseInt(fechaStr.slice(0, 4), 10) || new Date().getFullYear();
      const meses = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
      const mes = meses[parseInt(fechaStr.slice(5, 7), 10) - 1] || '';
      const vals = [causaId, numCausa, fechaStr, anio, mes, payload.tipo || 'AMPARO', numExp, payload.juez || '', payload.motivo || '', payload.estatus || 'EN TRÁMITE', payload.observaciones || ''];
      if (id > 0) {
        localDb.run(`UPDATE amparos SET causa_id=?, numero_causa=?, fecha=?, anio=?, mes=?, tipo=?, numero_expediente=?, juez=?, motivo=?, estatus=?, observaciones=? WHERE id=?`, [...vals, id]);
      } else {
        localDb.run(`INSERT INTO amparos (causa_id, numero_causa, fecha, anio, mes, tipo, numero_expediente, juez, motivo, estatus, observaciones) VALUES (?,?,?,?,?,?,?,?,?,?,?)`, vals);
      }
      return { ok: true };
    }
  );

  ipcMain.handle('seguimiento:remove', (_evt, { tipo, id }: { tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos'; id: number }) => {
    const map = { cierres: 'cierres_investigacion', apelaciones: 'apelaciones', proteccion: 'medidas_proteccion_cateos', amparos: 'amparos' };
    localDb.run(`DELETE FROM ${map[tipo]} WHERE id = ?`, [id]);
    return { ok: true };
  });

  // === MÓDULOS FASE 2 Y 3 ===
  ipcMain.handle('modulos:list', (_evt, { modulo, filters }) => getModuloRows(modulo, filters || {}));

  ipcMain.handle('modulos:save', (_evt, { modulo, payload }: { modulo: string; payload: Record<string, unknown> }) => {
    const id = Number(payload.id || 0);
    const numCausa = String(payload.numero_causa || payload.numero_expediente || '').trim().replace(/\s*\/\s*/g, '/');
    const causaId = resolveCausaByNumber(numCausa, payload.causa_id);
    const causaKey = normalizeCausaKey(numCausa);

    if (modulo === 'medidas_cautelares') {
      if (!numCausa) return { ok: false, error: 'La Causa Penal es obligatoria.' };
      const dErr = validateDateOrder(payload.fecha_inicio, payload.fecha_fenece, 'fecha de inicio', 'fecha en que fenecen');
      if (dErr) return { ok: false, error: dErr };
      const existing = localDb.queryAll<{ id: number; numero_causa: string; imputado: string; fecha: string }>(
        'SELECT id, numero_causa, imputado, fecha FROM medidas_cautelares WHERE fecha = ? AND id != ?',
        [payload.fecha || '', id]
      );
      if (existing.some((r) => normalizeCausaKey(r.numero_causa) === causaKey && normalizeTextKey(r.imputado) === normalizeTextKey(payload.imputado))) {
        return { ok: false, error: `Ya existen Medidas Cautelares registradas para la Causa ${numCausa} y ese imputado en la misma fecha.` };
      }
      const fracs = Array.isArray(payload.fracciones) ? JSON.stringify(payload.fracciones) : String(payload.fracciones_json || '[]');
      const vals = [causaId, numCausa, payload.carpeta_investigacion || '', payload.fecha || '', payload.imputado || '', payload.juez || '', fracs, payload.tiempo || '', payload.fecha_inicio || '', payload.fecha_fenece || '', payload.situacion_actual || 'VIGENTE', payload.observaciones || ''];
      if (id > 0) localDb.run(`UPDATE medidas_cautelares SET causa_id=?, numero_causa=?, carpeta_investigacion=?, fecha=?, imputado=?, juez=?, fracciones_json=?, tiempo=?, fecha_inicio=?, fecha_fenece=?, situacion_actual=?, observaciones=? WHERE id=?`, [...vals, id]);
      else localDb.run(`INSERT INTO medidas_cautelares (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, juez, fracciones_json, tiempo, fecha_inicio, fecha_fenece, situacion_actual, observaciones) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, vals);
      return { ok: true };
    }

    if (modulo === 'prision_preventiva') {
      if (!numCausa) return { ok: false, error: 'La Causa Penal es obligatoria.' };
      const dErr = validateDateOrder(payload.fecha_inicio, payload.fecha_fenece, 'fecha de inicio', 'fecha que fenece');
      if (dErr) return { ok: false, error: dErr };
      const existing = localDb.queryAll<{ id: number; numero_causa: string; imputado: string; fecha_inicio: string }>(
        'SELECT id, numero_causa, imputado, fecha_inicio FROM prision_preventiva WHERE fecha_inicio = ? AND id != ?',
        [payload.fecha_inicio || '', id]
      );
      if (existing.some((r) => normalizeCausaKey(r.numero_causa) === causaKey && normalizeTextKey(r.imputado) === normalizeTextKey(payload.imputado))) {
        return { ok: false, error: `Ya existe un registro de Prisión Preventiva para la Causa ${numCausa} y ese imputado con la misma fecha de inicio.` };
      }
      const vals = [causaId, numCausa, payload.carpeta_investigacion || '', payload.fecha || payload.fecha_inicio || '', payload.imputado || '', payload.delito || '', payload.tipo_prision || 'OFICIOSA', payload.tiempo || '', payload.fecha_inicio || '', payload.fecha_fenece || '', payload.estatus || 'VIGENTE', payload.observaciones || ''];
      if (id > 0) localDb.run(`UPDATE prision_preventiva SET causa_id=?, numero_causa=?, carpeta_investigacion=?, fecha=?, imputado=?, delito=?, tipo_prision=?, tiempo=?, fecha_inicio=?, fecha_fenece=?, estatus=?, observaciones=? WHERE id=?`, [...vals, id]);
      else localDb.run(`INSERT INTO prision_preventiva (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, delito, tipo_prision, tiempo, fecha_inicio, fecha_fenece, estatus, observaciones) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, vals);
      return { ok: true };
    }

    if (modulo === 'suspension_condicional') {
      if (!numCausa) return { ok: false, error: 'La Causa Penal es obligatoria.' };
      const dErr = validateDateOrder(payload.fecha_inicio, payload.fecha_fenece, 'fecha de inicio', 'fecha que fenece');
      if (dErr) return { ok: false, error: dErr };
      const existing = localDb.queryAll<{ id: number; numero_causa: string; imputado: string; fecha: string }>(
        'SELECT id, numero_causa, imputado, fecha FROM suspension_condicional WHERE fecha = ? AND id != ?',
        [payload.fecha || '', id]
      );
      if (existing.some((r) => normalizeCausaKey(r.numero_causa) === causaKey && normalizeTextKey(r.imputado) === normalizeTextKey(payload.imputado))) {
        return { ok: false, error: `Ya existe una Suspensión Condicional registrada para la Causa ${numCausa} y ese imputado en la misma fecha.` };
      }
      const conds = Array.isArray(payload.condiciones) ? JSON.stringify(payload.condiciones) : String(payload.condiciones_json || '[]');
      const vals = [causaId, numCausa, payload.carpeta_investigacion || '', payload.fecha || '', payload.imputado || '', conds, payload.tiempo || '', payload.fecha_inicio || '', payload.fecha_fenece || '', payload.situacion || 'VIGENTE', payload.observaciones || ''];
      if (id > 0) localDb.run(`UPDATE suspension_condicional SET causa_id=?, numero_causa=?, carpeta_investigacion=?, fecha=?, imputado=?, condiciones_json=?, tiempo=?, fecha_inicio=?, fecha_fenece=?, situacion=?, observaciones=? WHERE id=?`, [...vals, id]);
      else localDb.run(`INSERT INTO suspension_condicional (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, condiciones_json, tiempo, fecha_inicio, fecha_fenece, situacion, observaciones) VALUES (?,?,?,?,?,?,?,?,?,?,?)`, vals);
      return { ok: true };
    }

    if (modulo === 'ordenes_aprehension' || modulo === 'ordenes_comparecencia') {
      if (!numCausa) return { ok: false, error: 'La Causa Penal es obligatoria.' };
      const dErr = validateDateOrder(payload.fecha_recepcion, payload.fecha_resolucion, 'fecha de recepción', 'fecha de resolución');
      if (dErr) return { ok: false, error: dErr };
      const tipoOrden = modulo === 'ordenes_aprehension' ? 'APREHENSION' : 'COMPARECENCIA';
      const fRef = String(payload.fecha_recepcion || payload.fecha || '');
      const existing = localDb.queryAll<{ id: number; numero_causa: string; nombre: string; fecha_recepcion: string; fecha: string }>(
        'SELECT id, numero_causa, nombre, fecha_recepcion, fecha FROM ordenes WHERE tipo_orden = ? AND id != ?',
        [tipoOrden, id]
      );
      if (
        existing.some(
          (r) =>
            normalizeCausaKey(r.numero_causa) === causaKey &&
            normalizeTextKey(r.nombre) === normalizeTextKey(payload.nombre) &&
            (r.fecha_recepcion || r.fecha) === fRef
        )
      ) {
        return { ok: false, error: `Ya existe una orden de ${tipoOrden.toLowerCase()} registrada para la Causa ${numCausa} y esa persona en la fecha ${fRef}.` };
      }
      const vals = [
        causaId, numCausa, tipoOrden, payload.fecha || payload.fecha_recepcion || '', payload.nombre || '', payload.delito || '',
        payload.fecha_recepcion || '', payload.hora_recepcion || '', payload.fecha_resolucion || '', payload.hora_resolucion || '',
        payload.fuera_termino || '0', payload.juez || '', payload.sentido || '', payload.fecha_audiencia || '', payload.hora_audiencia || '', payload.resolucion_cumplimiento || '',
      ];
      if (id > 0) localDb.run(`UPDATE ordenes SET causa_id=?, numero_causa=?, tipo_orden=?, fecha=?, nombre=?, delito=?, fecha_recepcion=?, hora_recepcion=?, fecha_resolucion=?, hora_resolucion=?, fuera_termino=?, juez=?, sentido=?, fecha_audiencia=?, hora_audiencia=?, resolucion_cumplimiento=? WHERE id=?`, [...vals, id]);
      else localDb.run(`INSERT INTO ordenes (causa_id, numero_causa, tipo_orden, fecha, nombre, delito, fecha_recepcion, hora_recepcion, fecha_resolucion, hora_resolucion, fuera_termino, juez, sentido, fecha_audiencia, hora_audiencia, resolucion_cumplimiento) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, vals);
      return { ok: true };
    }

    if (modulo === 'sobreseimientos') {
      if (!numCausa || !payload.fecha) return { ok: false, error: 'Causa y Fecha son obligatorias.' };
      const existing = localDb.queryAll<{ id: number; numero_causa: string; fecha: string; tipo: string }>(
        'SELECT id, numero_causa, fecha, tipo FROM sobreseimientos WHERE id != ?',
        [id]
      );
      const dupTotal = existing.find((r) => normalizeCausaKey(r.numero_causa) === causaKey && r.tipo === 'TOTAL' && String(payload.tipo || 'TOTAL') === 'TOTAL');
      if (dupTotal) {
        return { ok: false, error: `La Causa ${numCausa} ya tiene un Sobreseimiento TOTAL registrado (fecha ${dupTotal.fecha}).` };
      }
      if (existing.some((r) => normalizeCausaKey(r.numero_causa) === causaKey && r.fecha === String(payload.fecha))) {
        return { ok: false, error: `Ya existe un sobreseimiento para la Causa ${numCausa} en esa misma fecha.` };
      }
      const vals = [causaId, numCausa, payload.fecha, payload.via || 'EN AUDIENCIA', payload.tipo || 'TOTAL', payload.juez || '', payload.motivo || '', payload.observaciones || ''];
      if (id > 0) localDb.run(`UPDATE sobreseimientos SET causa_id=?, numero_causa=?, fecha=?, via=?, tipo=?, juez=?, motivo=?, observaciones=? WHERE id=?`, [...vals, id]);
      else {
        localDb.run(`INSERT INTO sobreseimientos (causa_id, numero_causa, fecha, via, tipo, juez, motivo, observaciones) VALUES (?,?,?,?,?,?,?,?)`, vals);
        if (causaId && payload.actualizar_causa) {
          localDb.run(`UPDATE causas SET estado = 'SOBRESEÍDA', forma_conclusion = 'SOBRESEIMIENTO', fecha_conclusion = ? WHERE id = ?`, [payload.fecha, causaId]);
        }
      }
      return { ok: true };
    }

    if (modulo === 'sentencias') {
      if (!numCausa || !payload.fecha) return { ok: false, error: 'Causa y Fecha son obligatorias.' };
      const existing = localDb.queryAll<{ id: number; numero_causa: string; fecha: string; imputado: string; tipo_procedimiento: string }>(
        'SELECT id, numero_causa, fecha, imputado, tipo_procedimiento FROM sentencias WHERE fecha = ? AND id != ?',
        [payload.fecha, id]
      );
      if (
        existing.some(
          (r) =>
            normalizeCausaKey(r.numero_causa) === causaKey &&
            normalizeTextKey(r.imputado) === normalizeTextKey(payload.imputado) &&
            normalizeTextKey(r.tipo_procedimiento) === normalizeTextKey(payload.tipo_procedimiento || 'PROCEDIMIENTO ABREVIADO')
        )
      ) {
        return { ok: false, error: `Ya existe una Sentencia registrada para la Causa ${numCausa} y ese imputado en la misma fecha.` };
      }
      const vals = [
        causaId, numCausa, payload.carpeta_investigacion || '', payload.fecha, payload.delito || '', payload.fundamento_legal || '',
        payload.tipo_procedimiento || 'PROCEDIMIENTO ABREVIADO', payload.juez || '', payload.imputado || '', payload.victima || '',
        payload.resolucion || '', payload.sentido || 'CONDENATORIA', payload.protocolo || '', payload.version_publica_elida || 'NO',
        payload.lectura_facil || 'NO', payload.observaciones || '',
      ];
      if (id > 0) localDb.run(`UPDATE sentencias SET causa_id=?, numero_causa=?, carpeta_investigacion=?, fecha=?, delito=?, fundamento_legal=?, tipo_procedimiento=?, juez=?, imputado=?, victima=?, resolucion=?, sentido=?, protocolo=?, version_publica_elida=?, lectura_facil=?, observaciones=? WHERE id=?`, [...vals, id]);
      else {
        localDb.run(`INSERT INTO sentencias (causa_id, numero_causa, carpeta_investigacion, fecha, delito, fundamento_legal, tipo_procedimiento, juez, imputado, victima, resolucion, sentido, protocolo, version_publica_elida, lectura_facil, observaciones) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, vals);
        if (causaId && payload.actualizar_causa) {
          localDb.run(`UPDATE causas SET estado = 'SENTENCIADA', forma_conclusion = ?, fecha_conclusion = ? WHERE id = ?`, [payload.tipo_procedimiento || 'SENTENCIA', payload.fecha, causaId]);
        }
      }
      return { ok: true };
    }

    if (modulo === 'promociones') {
      if (!payload.numero_expediente || !payload.fecha) return { ok: false, error: 'Número de expediente y Fecha son obligatorios.' };
      const existing = localDb.queryAll<{ id: number; tipo_expediente: string; numero_expediente: string; hora_recepcion: string; promovente: string }>(
        'SELECT id, tipo_expediente, numero_expediente, hora_recepcion, promovente FROM promociones WHERE fecha = ? AND id != ?',
        [payload.fecha, id]
      );
      if (
        existing.some(
          (r) =>
            normalizeTextKey(r.tipo_expediente) === normalizeTextKey(payload.tipo_expediente || 'CAUSA') &&
            normalizeCausaKey(r.numero_expediente) === normalizeCausaKey(payload.numero_expediente) &&
            String(r.hora_recepcion || '').trim() === String(payload.hora_recepcion || '').trim() &&
            normalizeTextKey(r.promovente) === normalizeTextKey(payload.promovente)
        )
      ) {
        return { ok: false, error: `Ya existe esa promoción registrada para el expediente ${payload.numero_expediente} en esa misma fecha y hora.` };
      }
      const vals = [causaId, payload.tipo_expediente || 'CAUSA', payload.numero_expediente, payload.fecha, payload.hora_recepcion || '', payload.promovente || '', payload.observaciones || ''];
      if (id > 0) localDb.run(`UPDATE promociones SET causa_id=?, tipo_expediente=?, numero_expediente=?, fecha=?, hora_recepcion=?, promovente=?, observaciones=? WHERE id=?`, [...vals, id]);
      else localDb.run(`INSERT INTO promociones (causa_id, tipo_expediente, numero_expediente, fecha, hora_recepcion, promovente, observaciones) VALUES (?,?,?,?,?,?,?)`, vals);
      return { ok: true };
    }

    // inventario
    if (!payload.descripcion) return { ok: false, error: 'La descripción del bien es obligatoria.' };
    const cod = String(payload.codigo || '').trim();
    const serie = String(payload.num_serie || '').trim();
    if (cod || serie) {
      const allInv = localDb.queryAll<{ id: number; descripcion: string; codigo: string; num_serie: string }>(
        'SELECT id, descripcion, codigo, num_serie FROM inventario WHERE id != ?',
        [id]
      );
      if (cod) {
        const dupCod = allInv.find((r) => normalizeTextKey(r.codigo) === normalizeTextKey(cod));
        if (dupCod) return { ok: false, error: `El código "${cod}" ya pertenece a otro bien: "${dupCod.descripcion}".` };
      }
      if (serie) {
        const dupSer = allInv.find((r) => normalizeTextKey(r.num_serie) === normalizeTextKey(serie));
        if (dupSer) return { ok: false, error: `El número de serie "${serie}" ya pertenece a otro bien: "${dupSer.descripcion}".` };
      }
    }
    const vals = [
      Number(payload.num || 0), payload.descripcion, cod, serie, payload.marca || '',
      payload.modelo || '', payload.estado_actual || 'BUENO', payload.ubicacion || '', payload.resguardo_actual || '',
      payload.consignado_a || '', payload.responsable || '',
    ];
    if (id > 0) localDb.run(`UPDATE inventario SET num=?, descripcion=?, codigo=?, num_serie=?, marca=?, modelo=?, estado_actual=?, ubicacion=?, resguardo_actual=?, consignado_a=?, responsable=? WHERE id=?`, [...vals, id]);
    else localDb.run(`INSERT INTO inventario (num, descripcion, codigo, num_serie, marca, modelo, estado_actual, ubicacion, resguardo_actual, consignado_a, responsable) VALUES (?,?,?,?,?,?,?,?,?,?,?)`, vals);
    return { ok: true };
  });

  ipcMain.handle('modulos:remove', (_evt, { modulo, id }: { modulo: string; id: number }) => {
    const tableMap: Record<string, string> = {
      medidas_cautelares: 'medidas_cautelares',
      prision_preventiva: 'prision_preventiva',
      suspension_condicional: 'suspension_condicional',
      ordenes_aprehension: 'ordenes',
      ordenes_comparecencia: 'ordenes',
      sobreseimientos: 'sobreseimientos',
      sentencias: 'sentencias',
      promociones: 'promociones',
      inventario: 'inventario',
    };
    const tbl = tableMap[modulo];
    if (!tbl) return { ok: false };
    localDb.run(`DELETE FROM ${tbl} WHERE id = ?`, [id]);
    return { ok: true };
  });

  // === ESTADÍSTICA ===
  ipcMain.handle('estadistica:get', (_evt, { anio, mesCorte }: { anio: number; mesCorte?: string }) =>
    calculateEstadisticaMensual(anio, mesCorte || 'ANUAL')
  );

  ipcMain.handle('export:penalesOrales', async (_evt, { anio, mesCorte }: { anio: number; mesCorte?: string }) => {
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Guardar Estadística Oficial (6.- PENALES ORALES)',
      defaultPath: path.join(app.getPath('desktop'), `6.-_PENALES_ORALES_${anio}.xlsx`),
      filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const data = calculateEstadisticaMensual(anio, mesCorte || 'ANUAL');
    await exportPenalesOralesExcel(data, res.filePath);
    return { ok: true, filePath: res.filePath };
  });

  // === PLANTILLA OFICIAL DE ESTADÍSTICA (6.- PENALES ORALES) ===
  ipcMain.handle('plantilla:chooseFile', async () => {
    const res = await dialog.showOpenDialog(mainWindow!, {
      title: 'Seleccionar plantilla oficial de Excel (ej. 6.- PENALES ORALES.xlsx)',
      filters: [{ name: 'Archivo de Excel', extensions: ['xlsx', 'xlsm'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };
    return { ok: true, filePath: res.filePaths[0] };
  });

  ipcMain.handle(
    'plantilla:preview',
    async (_evt, { filePath, sheetName, password }: { filePath: string; sheetName?: string; password?: string }) => {
      return previewPlantillaExcel(filePath, sheetName, password || '');
    }
  );

  ipcMain.handle('plantilla:save', async (_evt, payload: SavePlantillaPayload) => {
    return savePlantillaToDb(payload);
  });

  ipcMain.handle('plantilla:list', () => getPlantillasList());

  ipcMain.handle('plantilla:getByYear', (_evt, anio: number) => getPlantillaByYear(anio));

  ipcMain.handle(
    'plantilla:updateCell',
    (_evt, { filaId, monthIndex, value }: { filaId: number; monthIndex: number; value: number }) =>
      updatePlantillaCell(filaId, monthIndex, value)
  );

  ipcMain.handle(
    'plantilla:updateRowMeta',
    (_evt, { filaId, updates }: { filaId: number; updates: { concepto?: string; modo_total?: 'SUM' | 'LAST' } }) =>
      updatePlantillaRowMeta(filaId, updates)
  );

  ipcMain.handle(
    'plantilla:addRow',
    (_evt, { plantillaId, apartadoId, concepto, numeroItem }: { plantillaId: number; apartadoId: number; concepto: string; numeroItem?: string }) =>
      addRowToApartado(plantillaId, apartadoId, concepto, numeroItem || '')
  );

  ipcMain.handle('plantilla:deleteRow', (_evt, filaId: number) => deletePlantillaRow(filaId));

  ipcMain.handle('plantilla:renameApartado', (_evt, { apartadoId, nombre }: { apartadoId: number; nombre: string }) =>
    renameApartado(apartadoId, nombre)
  );

  ipcMain.handle('plantilla:updateMesCorte', (_evt, { plantillaId, mesCorte }: { plantillaId: number; mesCorte: string }) =>
    updatePlantillaMesCorte(plantillaId, mesCorte)
  );

  ipcMain.handle(
    'plantilla:cloneToYear',
    (_evt, { sourceAnio, targetAnio, resetValues }: { sourceAnio: number; targetAnio: number; resetValues?: boolean }) =>
      clonePlantillaToYear(sourceAnio, targetAnio, resetValues !== false)
  );

  ipcMain.handle('plantilla:delete', (_evt, plantillaId: number) => deletePlantilla(plantillaId));

  ipcMain.handle('plantilla:exportExcel', async (_evt, { anio, mesCorte }: { anio: number; mesCorte: string }) => {
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Guardar Plantilla Oficial Llena en Excel',
      defaultPath: path.join(app.getPath('desktop'), `6.-_PENALES_ORALES_${mesCorte}_${anio}.xlsx`),
      filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const out = await exportPlantillaFilledExcel(anio, mesCorte, res.filePath);
    if (!out.ok) return out;
    return { ok: true, filePath: res.filePath };
  });

  // === EXPORTACIONES A EXCEL ===
  ipcMain.handle('export:libroGobierno', async (_evt, filters) => {
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Guardar Libro de Gobierno en Excel',
      defaultPath: path.join(app.getPath('desktop'), `LIBRO_DE_GOBIERNO_${filters?.anio || 'TODOS'}.xlsx`),
      filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const rows = getCausaListQuery(filters || {});
    await exportLibroGobiernoExcel(rows, filters?.anio ? `AÑO ${filters.anio}` : 'HISTÓRICO COMPLETO', res.filePath);
    return { ok: true, filePath: res.filePath, count: rows.length };
  });

  ipcMain.handle('export:carpetasCasa', async (_evt, filters) => {
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Guardar Sábana Consolidada (Carpetas Casa)',
      defaultPath: path.join(app.getPath('desktop'), `CARPETAS_CASA_${filters?.anio || 'TODAS'}.xlsx`),
      filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const base = getCausaListQuery(filters || {});
    const enriched = base.map((c) => {
      const id = Number(c.id);
      const num = String(c.numero_causa || '');
      const qVal = (sql: string) => localDb.queryOne<{ v: string }>(sql, [id, num])?.v || '';
      return {
        ...c,
        medidas_resumen: qVal("SELECT GROUP_CONCAT(tiempo || ' (' || situacion_actual || ')', '; ') as v FROM medidas_cautelares WHERE causa_id=? OR numero_causa=?"),
        prision_resumen: qVal("SELECT GROUP_CONCAT(tipo_prision || ' hasta ' || fecha_fenece, '; ') as v FROM prision_preventiva WHERE causa_id=? OR numero_causa=?"),
        cierre_resumen: qVal("SELECT GROUP_CONCAT(plazo_texto || ' (fenece ' || fecha_fenece || ')', '; ') as v FROM cierres_investigacion WHERE causa_id=? OR numero_causa=?"),
        scp_resumen: qVal("SELECT GROUP_CONCAT(tiempo || ' (fenece ' || fecha_fenece || ')', '; ') as v FROM suspension_condicional WHERE causa_id=? OR numero_causa=?"),
        ordenes_resumen: qVal("SELECT GROUP_CONCAT(tipo_orden || ': ' || sentido, '; ') as v FROM ordenes WHERE causa_id=? OR numero_causa=?"),
        sobreseimiento_resumen: qVal("SELECT GROUP_CONCAT(fecha || ' ' || motivo, '; ') as v FROM sobreseimientos WHERE causa_id=? OR numero_causa=?"),
        sentencia_resumen: qVal("SELECT GROUP_CONCAT(tipo_procedimiento || ' ' || sentido, '; ') as v FROM sentencias WHERE causa_id=? OR numero_causa=?"),
      };
    });
    await exportCarpetasCasaExcel(enriched, filters?.anio ? `AÑO ${filters.anio}` : 'HISTÓRICO COMPLETO', res.filePath);
    return { ok: true, filePath: res.filePath, count: enriched.length };
  });

  ipcMain.handle('export:audiencias', async (_evt, filters) => {
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Guardar Registro de Audiencias en Excel',
      defaultPath: path.join(app.getPath('desktop'), `AUDIENCIAS_${filters?.anio || 'TODAS'}.xlsx`),
      filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const rows = getAudienciasQuery(filters || {});
    await exportAudienciasExcel(rows, filters?.anio ? `AÑO ${filters.anio}` : 'HISTÓRICO COMPLETO', res.filePath);
    return { ok: true, filePath: res.filePath, count: rows.length };
  });

  ipcMain.handle('export:seguimiento', async (_evt, tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos') => {
    const names = {
      cierres: 'CIERRE_DE_INVESTIGACION.xlsx',
      apelaciones: 'APELACIONES.xlsx',
      proteccion: 'MEDIDAS_PROTECCION_Y_CATEOS.xlsx',
      amparos: 'AMPAROS_Y_EXHORTOS.xlsx',
    };
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Guardar reporte en Excel',
      defaultPath: path.join(app.getPath('desktop'), names[tipo]),
      filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const tableMap = { cierres: 'cierres_investigacion', apelaciones: 'apelaciones', proteccion: 'medidas_proteccion_cateos', amparos: 'amparos' };
    const rows = localDb.queryAll<Record<string, unknown>>(`SELECT * FROM ${tableMap[tipo]} ORDER BY fecha DESC`);
    await exportGenericModuleExcel(tipo, rows, `Exportado ${new Date().toLocaleDateString('es-MX')}`, res.filePath);
    return { ok: true, filePath: res.filePath, count: rows.length };
  });

  ipcMain.handle('export:modulo', async (_evt, { modulo, filters }: { modulo: string; filters?: { search?: string; anio?: number | null } }) => {
    const defaultName = `${modulo.toUpperCase()}_${filters?.anio || 'TODOS'}.xlsx`;
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Guardar Excel para compartir',
      defaultPath: path.join(app.getPath('desktop'), defaultName),
      filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const rows = getModuloRows(modulo, filters || {});
    await exportGenericModuleExcel(modulo, rows, filters?.anio ? `AÑO ${filters.anio}` : 'HISTÓRICO', res.filePath);
    return { ok: true, filePath: res.filePath, count: rows.length };
  });

  ipcMain.handle('export:expediente', async (_evt, causaId: number) => {
    const causa = localDb.queryOne<Record<string, unknown>>('SELECT * FROM causas WHERE id = ?', [causaId]);
    if (!causa) return { ok: false, error: 'Causa no encontrada' };
    const safeNum = String(causa.numero_causa || 'CAUSA').replace(/[/\\]/g, '-');
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Guardar Expediente Completo en Excel',
      defaultPath: path.join(app.getPath('desktop'), `EXPEDIENTE_${safeNum}.xlsx`),
      filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const num = String(causa.numero_causa || '');
    const byCausa = (table: string) =>
      localDb.queryAll<Record<string, unknown>>(`SELECT * FROM ${table} WHERE causa_id = ? OR numero_causa = ? ORDER BY fecha DESC`, [causaId, num]);
    await exportExpedienteExcel(
      {
        causa,
        partes: localDb.queryAll<Record<string, unknown>>('SELECT * FROM partes WHERE causa_id = ?', [causaId]),
        audiencias: byCausa('audiencias'),
        medidas: byCausa('medidas_cautelares'),
        prision: byCausa('prision_preventiva'),
        suspension: byCausa('suspension_condicional'),
        ordenes: byCausa('ordenes'),
        sentencias: byCausa('sentencias'),
      },
      res.filePath
    );
    return { ok: true, filePath: res.filePath };
  });

  // === IMPORTADOR DE EXCELS HISTÓRICOS ===
  ipcMain.handle('importer:chooseFolder', async () => {
    const res = await dialog.showOpenDialog(mainWindow!, {
      title: 'Seleccionar carpeta con los archivos de Excel actuales',
      properties: ['openDirectory'],
    });
    if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };
    return { ok: true, folderPath: res.filePaths[0] };
  });

  ipcMain.handle('importer:run', async (_evt, { folderPath, password }: { folderPath: string; password: string }) => {
    return importExcelsFromFolder(folderPath, password || '');
  });

  // === IMPORTADOR INDIVIDUAL POR MÓDULO (CON VISTA PREVIA EDITABLE Y CELDAS COMBINADAS) ===
  ipcMain.handle('moduleImport:chooseFile', async () => {
    const res = await dialog.showOpenDialog(mainWindow!, {
      title: 'Seleccionar archivo Excel para importar en este módulo',
      filters: [{ name: 'Archivo de Excel', extensions: ['xlsx', 'xlsm'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };
    return { ok: true, filePath: res.filePaths[0] };
  });

  ipcMain.handle(
    'moduleImport:preview',
    async (
      _evt,
      {
        modulo,
        filePath,
        sheetName,
        password,
        headerRow,
      }: { modulo: ImportableModulo; filePath: string; sheetName?: string; password?: string; headerRow?: number }
    ) => {
      return previewModuleExcel(modulo, filePath, sheetName, password || '', headerRow);
    }
  );

  ipcMain.handle(
    'moduleImport:commit',
    (_evt, { modulo, rows }: { modulo: ImportableModulo; rows: Array<Record<string, string>> }) => {
      return commitModuleExcelImport(modulo, rows);
    }
  );

  // === ADMINISTRACIÓN / LIMPIEZA DE REGISTROS POR MÓDULO (CON RESPALDO AUTOMÁTICO) ===
  ipcMain.handle('admin:moduleCounts', () => {
    const cnt = (sql: string) => localDb.queryOne<{ c: number }>(sql)?.c ?? 0;
    return {
      causas: cnt('SELECT COUNT(*) as c FROM causas'),
      partes: cnt('SELECT COUNT(*) as c FROM partes'),
      audiencias: cnt('SELECT COUNT(*) as c FROM audiencias'),
      medidas_cautelares: cnt('SELECT COUNT(*) as c FROM medidas_cautelares'),
      prision_preventiva: cnt('SELECT COUNT(*) as c FROM prision_preventiva'),
      suspension_condicional: cnt('SELECT COUNT(*) as c FROM suspension_condicional'),
      ordenes: cnt('SELECT COUNT(*) as c FROM ordenes'),
      sobreseimientos: cnt('SELECT COUNT(*) as c FROM sobreseimientos'),
      sentencias: cnt('SELECT COUNT(*) as c FROM sentencias'),
      cierres: cnt('SELECT COUNT(*) as c FROM cierres_investigacion'),
      apelaciones: cnt('SELECT COUNT(*) as c FROM apelaciones'),
      proteccion: cnt('SELECT COUNT(*) as c FROM medidas_proteccion_cateos'),
      amparos: cnt('SELECT COUNT(*) as c FROM amparos'),
      promociones: cnt('SELECT COUNT(*) as c FROM promociones'),
      inventario: cnt('SELECT COUNT(*) as c FROM inventario'),
      estadistica: cnt('SELECT COUNT(*) as c FROM estadistica_plantillas'),
      catalogos: cnt('SELECT COUNT(*) as c FROM catalogos WHERE activo = 1'),
    };
  });

  ipcMain.handle('admin:clearData', (_evt, { scope }: { scope: string }) => {
    const validScopes: Record<string, string[]> = {
      causas: ['partes', 'causas'],
      audiencias: ['audiencias'],
      medidas_cautelares: ['medidas_cautelares'],
      prision_preventiva: ['prision_preventiva'],
      suspension_condicional: ['suspension_condicional'],
      ordenes: ['ordenes'],
      sobreseimientos: ['sobreseimientos'],
      sentencias: ['sentencias'],
      cierres: ['cierres_investigacion'],
      apelaciones: ['apelaciones'],
      proteccion: ['medidas_proteccion_cateos'],
      amparos: ['amparos'],
      promociones: ['promociones'],
      inventario: ['inventario'],
      estadistica: ['estadistica_filas', 'estadistica_apartados', 'estadistica_plantillas'],
      catalogos: ['catalogos'],
      ALL: [
        'partes',
        'audiencias',
        'cierres_investigacion',
        'apelaciones',
        'medidas_proteccion_cateos',
        'amparos',
        'medidas_cautelares',
        'prision_preventiva',
        'suspension_condicional',
        'ordenes',
        'sobreseimientos',
        'sentencias',
        'promociones',
        'inventario',
        'estadistica_filas',
        'estadistica_apartados',
        'estadistica_plantillas',
        'causas',
      ],
    };
    const tables = validScopes[scope];
    if (!tables) return { ok: false, error: 'Módulo de limpieza no válido.' };

    // Respaldo automático obligatorio antes de eliminar
    localDb.createAutoBackup(`antes_eliminar_${scope.toLowerCase()}`);

    let deletedTotal = 0;
    localDb.runTransaction(() => {
      for (const tbl of tables) {
        const c = localDb.queryOne<{ c: number }>(`SELECT COUNT(*) as c FROM ${tbl}`)?.c ?? 0;
        deletedTotal += c;
        localDb.rawRun(`DELETE FROM ${tbl}`);
      }
    });

    return { ok: true, deletedTotal, scope };
  });

  // === RESPALDOS ===
  ipcMain.handle('backup:info', () => ({
    dbPath: localDb.getDbPath(),
    backupDir: localDb.getBackupDir(),
    backups: localDb.listBackups(),
  }));

  ipcMain.handle('backup:export', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Exportar respaldo de base de datos (para llevar a casa / USB)',
      defaultPath: path.join(app.getPath('desktop'), `RESPALDO_JUZGADO_${today}.db`),
      filters: [{ name: 'Base de Datos Juzgado (.db)', extensions: ['db'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    localDb.exportBackupTo(res.filePath);
    return { ok: true, filePath: res.filePath };
  });

  ipcMain.handle('backup:import', async () => {
    const res = await dialog.showOpenDialog(mainWindow!, {
      title: 'Seleccionar respaldo de base de datos (.db)',
      filters: [{ name: 'Base de Datos Juzgado (.db)', extensions: ['db'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };
    try {
      localDb.importBackupFrom(res.filePaths[0]);
      return { ok: true, filePath: res.filePaths[0] };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('backup:chooseLocation', async () => {
    const res = await dialog.showSaveDialog(mainWindow!, {
      title: 'Elegir ubicación de la base de datos (ej. memoria USB)',
      defaultPath: path.join(path.dirname(localDb.getDbPath()), 'juzgado.db'),
      filters: [{ name: 'Base de Datos Juzgado (.db)', extensions: ['db'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    localDb.setCustomDbPath(res.filePath, true);
    return { ok: true, dbPath: localDb.getDbPath() };
  });

  ipcMain.handle('backup:openFolder', async () => {
    await shell.openPath(localDb.getBackupDir());
    return { ok: true };
  });

  // === ACTUALIZACIONES (OFFLINE-FIRST VIA GITHUB) ===
  ipcMain.handle('updates:getVersion', () => getAppVersion());

  ipcMain.handle('updates:check', async (_evt, overrideUrl?: string) => {
    return checkForUpdates(overrideUrl);
  });

  ipcMain.handle(
    'updates:downloadAndInstall',
    async (_evt, { downloadUrl, version }: { downloadUrl: string; version: string }) => {
      return downloadAndInstallUpdate(downloadUrl, version, (percent, downloadedMb, totalMb) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('updates:progress', { percent, downloadedMb, totalMb });
        }
      });
    }
  );

  ipcMain.handle('updates:openExternalUrl', async (_evt, url: string) => {
    if (url && /^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return { ok: true };
    }
    return { ok: false };
  });
}

app.whenReady().then(async () => {
  await localDb.init();
  registerHandlers();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  try {
    localDb.save();
  } catch {
    // ignore
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
