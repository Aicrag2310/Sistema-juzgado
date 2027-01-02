export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  activo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS configuracion (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS catalogos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL,
  valor TEXT NOT NULL,
  activo INTEGER NOT NULL DEFAULT 1,
  UNIQUE(tipo, valor)
);

CREATE TABLE IF NOT EXISTS causas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero_causa TEXT NOT NULL UNIQUE,
  anio INTEGER NOT NULL,
  carpeta_investigacion TEXT DEFAULT '',
  fecha_ingreso TEXT DEFAULT '',
  fecha_turno TEXT DEFAULT '',
  municipio TEXT DEFAULT '',
  juez_turno TEXT DEFAULT '',
  delito TEXT DEFAULT '',
  fuero TEXT DEFAULT 'COMÚN',
  fundamento_legal TEXT DEFAULT '',
  num_delitos INTEGER DEFAULT 1,
  forma_inicio TEXT DEFAULT 'SIN DETENIDO',
  control_detencion_legal TEXT DEFAULT '',
  vinculado_proceso TEXT DEFAULT '',
  fecha_vinculacion TEXT DEFAULT '',
  juez_vinculacion TEXT DEFAULT '',
  estado TEXT DEFAULT 'EN TRÁMITE',
  forma_conclusion TEXT DEFAULT '',
  fecha_conclusion TEXT DEFAULT '',
  observaciones TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS partes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER NOT NULL,
  rol TEXT NOT NULL CHECK(rol IN ('IMPUTADO', 'VICTIMA')),
  nombre TEXT DEFAULT '',
  apellido_paterno TEXT DEFAULT '',
  apellido_materno TEXT DEFAULT '',
  nombre_completo TEXT NOT NULL,
  apodos TEXT DEFAULT '',
  sexo TEXT DEFAULT '',
  grupo_indigena TEXT DEFAULT '',
  edad TEXT DEFAULT '',
  menor_edad TEXT DEFAULT 'NO',
  fecha_nacimiento TEXT DEFAULT '',
  lugar_nacimiento TEXT DEFAULT '',
  estado_civil TEXT DEFAULT '',
  ocupacion TEXT DEFAULT '',
  escolaridad TEXT DEFAULT '',
  nacionalidad TEXT DEFAULT 'MEXICANA',
  telefono TEXT DEFAULT '',
  observaciones TEXT DEFAULT '',
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS audiencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  carpeta_investigacion TEXT DEFAULT '',
  anio INTEGER NOT NULL,
  num_audiencia INTEGER DEFAULT 0,
  fecha TEXT NOT NULL,
  hora_programada TEXT DEFAULT '',
  tipo_audiencia TEXT NOT NULL,
  delito TEXT DEFAULT '',
  fundamento_legal TEXT DEFAULT '',
  juez TEXT DEFAULT '',
  situacion TEXT DEFAULT '',
  hora_inicio TEXT DEFAULT '',
  hora_fin TEXT DEFAULT '',
  imputado_nombre TEXT DEFAULT '',
  imputado_sexo TEXT DEFAULT '',
  victima_nombre TEXT DEFAULT '',
  victima_sexo TEXT DEFAULT '',
  asesor_juridico TEXT DEFAULT '',
  defensor_privado TEXT DEFAULT '',
  defensor_publico TEXT DEFAULT '',
  agente_mp TEXT DEFAULT '',
  municipio TEXT DEFAULT '',
  es_en_linea INTEGER DEFAULT 0,
  es_diferida INTEGER DEFAULT 0,
  es_indigena INTEGER DEFAULT 0,
  observaciones TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS cierres_investigacion (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  fecha TEXT NOT NULL,
  plazo_meses INTEGER DEFAULT 0,
  plazo_texto TEXT DEFAULT '',
  fecha_inicio TEXT NOT NULL,
  fecha_fenece TEXT NOT NULL,
  estatus TEXT DEFAULT 'VIGENTE',
  observaciones TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS apelaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  fecha TEXT NOT NULL,
  solicita TEXT DEFAULT '',
  juez TEXT DEFAULT '',
  motivo TEXT DEFAULT '',
  estatus TEXT DEFAULT 'EN TRÁMITE',
  observaciones TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS medidas_proteccion_cateos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  subtipo TEXT NOT NULL DEFAULT 'MEDIDA_PROTECCION',
  fecha TEXT NOT NULL,
  articulo TEXT DEFAULT '',
  imputado TEXT DEFAULT '',
  victima TEXT DEFAULT '',
  juez TEXT DEFAULT '',
  situacion TEXT DEFAULT 'OTORGADA',
  tipo_medida TEXT DEFAULT '',
  duracion TEXT DEFAULT '',
  protocolo TEXT DEFAULT '',
  observaciones TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS amparos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT DEFAULT '',
  fecha TEXT NOT NULL,
  anio INTEGER NOT NULL,
  mes TEXT DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'AMPARO',
  numero_expediente TEXT DEFAULT '',
  juez TEXT DEFAULT '',
  motivo TEXT DEFAULT '',
  estatus TEXT DEFAULT 'EN TRÁMITE',
  observaciones TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

-- Tablas listas desde Fase 1 para Fase 2 y Fase 3
CREATE TABLE IF NOT EXISTS medidas_cautelares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  carpeta_investigacion TEXT DEFAULT '',
  fecha TEXT NOT NULL,
  imputado TEXT DEFAULT '',
  juez TEXT DEFAULT '',
  fracciones_json TEXT DEFAULT '[]',
  tiempo TEXT DEFAULT '',
  fecha_inicio TEXT DEFAULT '',
  fecha_fenece TEXT DEFAULT '',
  situacion_actual TEXT DEFAULT 'VIGENTE',
  observaciones TEXT DEFAULT '',
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS prision_preventiva (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  carpeta_investigacion TEXT DEFAULT '',
  fecha TEXT NOT NULL,
  imputado TEXT DEFAULT '',
  delito TEXT DEFAULT '',
  tipo_prision TEXT DEFAULT 'OFICIOSA',
  tiempo TEXT DEFAULT '',
  fecha_inicio TEXT DEFAULT '',
  fecha_fenece TEXT DEFAULT '',
  estatus TEXT DEFAULT 'VIGENTE',
  observaciones TEXT DEFAULT '',
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS suspension_condicional (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  carpeta_investigacion TEXT DEFAULT '',
  fecha TEXT NOT NULL,
  imputado TEXT DEFAULT '',
  condiciones_json TEXT DEFAULT '[]',
  tiempo TEXT DEFAULT '',
  fecha_inicio TEXT DEFAULT '',
  fecha_fenece TEXT DEFAULT '',
  situacion TEXT DEFAULT 'VIGENTE',
  observaciones TEXT DEFAULT '',
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ordenes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  tipo_orden TEXT NOT NULL CHECK(tipo_orden IN ('APREHENSION', 'COMPARECENCIA')),
  fecha TEXT NOT NULL,
  nombre TEXT DEFAULT '',
  delito TEXT DEFAULT '',
  fecha_recepcion TEXT DEFAULT '',
  hora_recepcion TEXT DEFAULT '',
  fecha_resolucion TEXT DEFAULT '',
  hora_resolucion TEXT DEFAULT '',
  fuera_termino TEXT DEFAULT '0',
  juez TEXT DEFAULT '',
  sentido TEXT DEFAULT '',
  fecha_audiencia TEXT DEFAULT '',
  hora_audiencia TEXT DEFAULT '',
  resolucion_cumplimiento TEXT DEFAULT '',
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sobreseimientos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  fecha TEXT NOT NULL,
  via TEXT DEFAULT 'EN AUDIENCIA',
  tipo TEXT DEFAULT 'TOTAL',
  juez TEXT DEFAULT '',
  motivo TEXT DEFAULT '',
  observaciones TEXT DEFAULT '',
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sentencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  numero_causa TEXT NOT NULL,
  carpeta_investigacion TEXT DEFAULT '',
  fecha TEXT NOT NULL,
  delito TEXT DEFAULT '',
  fundamento_legal TEXT DEFAULT '',
  tipo_procedimiento TEXT DEFAULT 'PROCEDIMIENTO ABREVIADO',
  juez TEXT DEFAULT '',
  imputado TEXT DEFAULT '',
  victima TEXT DEFAULT '',
  resolucion TEXT DEFAULT '',
  sentido TEXT DEFAULT 'CONDENATORIA',
  protocolo TEXT DEFAULT '',
  version_publica_elida TEXT DEFAULT 'NO',
  lectura_facil TEXT DEFAULT 'NO',
  observaciones TEXT DEFAULT '',
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS promociones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  causa_id INTEGER,
  tipo_expediente TEXT DEFAULT 'CAUSA',
  numero_expediente TEXT NOT NULL,
  fecha TEXT NOT NULL,
  hora_recepcion TEXT DEFAULT '',
  promovente TEXT DEFAULT '',
  observaciones TEXT DEFAULT '',
  FOREIGN KEY (causa_id) REFERENCES causas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS inventario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  num INTEGER DEFAULT 0,
  descripcion TEXT NOT NULL,
  codigo TEXT DEFAULT '',
  num_serie TEXT DEFAULT '',
  marca TEXT DEFAULT '',
  modelo TEXT DEFAULT '',
  estado_actual TEXT DEFAULT '',
  ubicacion TEXT DEFAULT '',
  resguardo_actual TEXT DEFAULT '',
  consignado_a TEXT DEFAULT '',
  responsable TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS estadistica_plantillas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  anio INTEGER NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  archivo_nombre TEXT DEFAULT '',
  hoja_nombre TEXT NOT NULL,
  fila_inicio INTEGER NOT NULL DEFAULT 8,
  col_num INTEGER NOT NULL DEFAULT 2,
  col_concepto INTEGER NOT NULL DEFAULT 3,
  col_enero INTEGER NOT NULL DEFAULT 4,
  col_total INTEGER NOT NULL DEFAULT 16,
  celda_mes TEXT DEFAULT 'O3',
  mes_corte TEXT DEFAULT 'ENERO',
  archivo_base64 TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS estadistica_apartados (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plantilla_id INTEGER NOT NULL,
  orden INTEGER NOT NULL DEFAULT 0,
  nombre TEXT NOT NULL,
  fila_excel_titulo INTEGER DEFAULT 0,
  fila_excel_total INTEGER DEFAULT 0,
  FOREIGN KEY (plantilla_id) REFERENCES estadistica_plantillas(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS estadistica_filas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plantilla_id INTEGER NOT NULL,
  apartado_id INTEGER NOT NULL,
  orden INTEGER NOT NULL DEFAULT 0,
  fila_excel INTEGER DEFAULT 0,
  numero_item TEXT DEFAULT '',
  concepto TEXT NOT NULL,
  modo_total TEXT NOT NULL DEFAULT 'SUM',
  m1 INTEGER NOT NULL DEFAULT 0,
  m2 INTEGER NOT NULL DEFAULT 0,
  m3 INTEGER NOT NULL DEFAULT 0,
  m4 INTEGER NOT NULL DEFAULT 0,
  m5 INTEGER NOT NULL DEFAULT 0,
  m6 INTEGER NOT NULL DEFAULT 0,
  m7 INTEGER NOT NULL DEFAULT 0,
  m8 INTEGER NOT NULL DEFAULT 0,
  m9 INTEGER NOT NULL DEFAULT 0,
  m10 INTEGER NOT NULL DEFAULT 0,
  m11 INTEGER NOT NULL DEFAULT 0,
  m12 INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (plantilla_id) REFERENCES estadistica_plantillas(id) ON DELETE CASCADE,
  FOREIGN KEY (apartado_id) REFERENCES estadistica_apartados(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_est_apartados_plantilla ON estadistica_apartados(plantilla_id);
CREATE INDEX IF NOT EXISTS idx_est_filas_plantilla ON estadistica_filas(plantilla_id);
CREATE INDEX IF NOT EXISTS idx_est_filas_apartado ON estadistica_filas(apartado_id);

CREATE INDEX IF NOT EXISTS idx_causas_numero ON causas(numero_causa);
CREATE INDEX IF NOT EXISTS idx_causas_anio ON causas(anio);
CREATE INDEX IF NOT EXISTS idx_partes_causa ON partes(causa_id);
CREATE INDEX IF NOT EXISTS idx_partes_nombre ON partes(nombre_completo);
CREATE INDEX IF NOT EXISTS idx_audiencias_causa ON audiencias(causa_id);
CREATE INDEX IF NOT EXISTS idx_audiencias_anio ON audiencias(anio);
CREATE INDEX IF NOT EXISTS idx_audiencias_fecha ON audiencias(fecha);
CREATE INDEX IF NOT EXISTS idx_cierres_fenece ON cierres_investigacion(fecha_fenece);
CREATE INDEX IF NOT EXISTS idx_prision_fenece ON prision_preventiva(fecha_fenece);
CREATE INDEX IF NOT EXISTS idx_medidas_fenece ON medidas_cautelares(fecha_fenece);
CREATE INDEX IF NOT EXISTS idx_scp_fenece ON suspension_condicional(fecha_fenece);
`;
