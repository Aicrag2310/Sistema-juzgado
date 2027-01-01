import fs from 'fs';
import path from 'path';
import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import { app } from 'electron';
import { SCHEMA_SQL } from './schema';
import { INITIAL_CATALOGS } from './seed';
import { hashPassword } from './auth';

export interface AppConfig {
  dbPath: string;
}

class LocalDatabase {
  private SQL: SqlJsStatic | null = null;
  private db: Database | null = null;
  private dbPath = '';
  private configPath = '';
  private backupDir = '';

  async init(): Promise<void> {
    const userData = app.getPath('userData');
    this.configPath = path.join(userData, 'config.json');
    this.backupDir = path.join(userData, 'backups');
    fs.mkdirSync(this.backupDir, { recursive: true });

    const defaultDbPath = path.join(userData, 'juzgado.db');
    let chosenPath = defaultDbPath;

    if (fs.existsSync(this.configPath)) {
      try {
        const cfg = JSON.parse(fs.readFileSync(this.configPath, 'utf8')) as Partial<AppConfig>;
        if (cfg.dbPath && fs.existsSync(path.dirname(cfg.dbPath))) {
          chosenPath = cfg.dbPath;
        }
      } catch {
        // fallback to default
      }
    }

    this.dbPath = chosenPath;

    const wasmPaths = [
      path.join(process.resourcesPath || '', 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
      path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
      path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    ];
    const wasmFile = wasmPaths.find((p) => fs.existsSync(p));

    this.SQL = await initSqlJs(wasmFile ? { locateFile: () => wasmFile } : undefined);
    this.loadFromDisk();
    this.ensureSchemaAndSeed();
    this.createAutoBackup('inicio');
  }

  private loadFromDisk(): void {
    if (!this.SQL) throw new Error('SQL.js no inicializado');
    if (fs.existsSync(this.dbPath)) {
      const buf = fs.readFileSync(this.dbPath);
      this.db = new this.SQL.Database(buf);
    } else {
      this.db = new this.SQL.Database();
    }
  }

  private ensureSchemaAndSeed(): void {
    if (!this.db) throw new Error('Base de datos no cargada');
    this.db.run(SCHEMA_SQL);

    // Seed configuración institucional
    this.db.run(
      `INSERT OR IGNORE INTO configuracion (clave, valor) VALUES
        ('juzgado', 'JUZGADO DE CONTROL, ENJUICIAMIENTO, JUSTICIA INTEGRAL PARA ADOLESCENTES Y EJECUCIÓN PENAL'),
        ('distrito', 'DÉCIMO PRIMERO — COLOTLÁN, JALISCO'),
        ('compania', 'aicrag'),
        ('tema_color', 'blue'),
        ('tema_modo', 'light'),
        ('update_url', 'https://raw.githubusercontent.com/Aicrag2310/Sistema-juzgado/dev/update-manifest.json'),
        ('clave_default_cambiada', '0')`
    );

    // Seed usuario inicial si no existe ninguno
    const userCount = this.queryOne<{ c: number }>('SELECT COUNT(*) as c FROM usuarios');
    if (!userCount || userCount.c === 0) {
      const { hash, salt } = hashPassword('admin123');
      this.db.run(
        `INSERT INTO usuarios (username, nombre, password_hash, salt) VALUES (?, ?, ?, ?)`,
        ['admin', 'Administrador del Juzgado', hash, salt]
      );
    }

    // Seed catálogos iniciales si están vacíos
    const catCount = this.queryOne<{ c: number }>('SELECT COUNT(*) as c FROM catalogos');
    if (!catCount || catCount.c === 0) {
      const stmt = this.db.prepare('INSERT OR IGNORE INTO catalogos (tipo, valor) VALUES (?, ?)');
      for (const [tipo, valores] of Object.entries(INITIAL_CATALOGS)) {
        for (const v of valores) {
          stmt.run([tipo, v]);
        }
      }
      stmt.free();
    }

    this.save();
  }

  save(): void {
    if (!this.db) return;
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    const data = Buffer.from(this.db.export());
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, data);
    fs.renameSync(tmpPath, this.dbPath);
  }

  getDbPath(): string {
    return this.dbPath;
  }

  getBackupDir(): string {
    return this.backupDir;
  }

  listBackups(): Array<{ name: string; path: string; sizeKb: number; date: string }> {
    if (!fs.existsSync(this.backupDir)) return [];
    return fs
      .readdirSync(this.backupDir)
      .filter((f) => f.endsWith('.db'))
      .map((f) => {
        const full = path.join(this.backupDir, f);
        const st = fs.statSync(full);
        return {
          name: f,
          path: full,
          sizeKb: Math.max(1, Math.round(st.size / 1024)),
          date: st.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  createAutoBackup(tag = 'auto'): string | null {
    if (!fs.existsSync(this.dbPath)) return null;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
    const dest = path.join(this.backupDir, `juzgado_${stamp}_${tag}.db`);
    fs.copyFileSync(this.dbPath, dest);

    // Conservar solo los últimos 20 respaldos automáticos
    const backups = this.listBackups();
    if (backups.length > 20) {
      for (const old of backups.slice(20)) {
        try {
          fs.unlinkSync(old.path);
        } catch {
          // ignore
        }
      }
    }
    return dest;
  }

  exportBackupTo(destPath: string): void {
    this.save();
    fs.copyFileSync(this.dbPath, destPath);
  }

  importBackupFrom(sourcePath: string): void {
    if (!this.SQL) throw new Error('SQL.js no inicializado');
    const buf = fs.readFileSync(sourcePath);
    // Validar que sea una base de datos SQLite válida con la tabla causas
    const testDb = new this.SQL.Database(buf);
    try {
      const check = testDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='causas'");
      if (!check.length || !check[0].values.length) {
        throw new Error('El archivo seleccionado no es un respaldo válido del Sistema del Juzgado.');
      }
    } finally {
      testDb.close();
    }

    // Respaldar la actual antes de reemplazar
    this.createAutoBackup('antes_importar');
    if (this.db) this.db.close();
    fs.copyFileSync(sourcePath, this.dbPath);
    this.loadFromDisk();
    this.ensureSchemaAndSeed();
  }

  setCustomDbPath(newDbPath: string, copyCurrent: boolean): void {
    this.save();
    if (copyCurrent && !fs.existsSync(newDbPath)) {
      fs.mkdirSync(path.dirname(newDbPath), { recursive: true });
      fs.copyFileSync(this.dbPath, newDbPath);
    }
    if (this.db) this.db.close();
    this.dbPath = newDbPath;
    fs.writeFileSync(this.configPath, JSON.stringify({ dbPath: newDbPath }, null, 2));
    this.loadFromDisk();
    this.ensureSchemaAndSeed();
  }

  queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
    if (!this.db) throw new Error('DB no inicializada');
    const stmt = this.db.prepare(sql);
    stmt.bind(params as never);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    stmt.free();
    return rows;
  }

  queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | null {
    const rows = this.queryAll<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  run(sql: string, params: unknown[] = []): { lastInsertRowid: number; changes: number } {
    if (!this.db) throw new Error('DB no inicializada');
    this.db.run(sql, params as never);
    const idRow = this.queryOne<{ id: number }>('SELECT last_insert_rowid() as id');
    const chRow = this.queryOne<{ c: number }>('SELECT changes() as c');
    this.save();
    return {
      lastInsertRowid: idRow?.id ?? 0,
      changes: chRow?.c ?? 0,
    };
  }

  runTransaction<T>(fn: () => T): T {
    if (!this.db) throw new Error('DB no inicializada');
    this.db.run('BEGIN TRANSACTION');
    try {
      const result = fn();
      this.db.run('COMMIT');
      this.save();
      return result;
    } catch (err) {
      this.db.run('ROLLBACK');
      throw err;
    }
  }

  rawRun(sql: string, params: unknown[] = []): number {
    if (!this.db) throw new Error('DB no inicializada');
    this.db.run(sql, params as never);
    const idRow = this.queryOne<{ id: number }>('SELECT last_insert_rowid() as id');
    return idRow?.id ?? 0;
  }
}

export const localDb = new LocalDatabase();
