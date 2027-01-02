export interface UserSession {
  id: number;
  username: string;
  nombre: string;
}

export interface AuthInfo {
  isDefaultPassword: boolean;
  juzgado: string;
  distrito: string;
  compania: string;
  tema_color: string;
  tema_modo: string;
}

export interface CatalogItem {
  id: number;
  tipo: string;
  valor: string;
  activo: number;
  uso?: number;
}

export interface Parte {
  id?: number;
  causa_id?: number;
  rol: 'IMPUTADO' | 'VICTIMA';
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string;
  nombre_completo: string;
  apodos: string;
  sexo: string;
  grupo_indigena: string;
  edad: string;
  menor_edad: string;
  fecha_nacimiento: string;
  lugar_nacimiento: string;
  estado_civil: string;
  ocupacion: string;
  escolaridad: string;
  nacionalidad: string;
  telefono: string;
  observaciones: string;
}

export interface Causa {
  id?: number;
  numero_causa: string;
  anio: number;
  carpeta_investigacion: string;
  fecha_ingreso: string;
  fecha_turno: string;
  municipio: string;
  juez_turno: string;
  delito: string;
  fuero: string;
  fundamento_legal: string;
  num_delitos: number;
  forma_inicio: string;
  control_detencion_legal: string;
  vinculado_proceso: string;
  fecha_vinculacion: string;
  juez_vinculacion: string;
  estado: string;
  forma_conclusion: string;
  fecha_conclusion: string;
  observaciones: string;
  imputados?: string;
  num_imputados?: number;
  victimas?: string;
  total_audiencias?: number;
}

export interface Audiencia {
  id?: number;
  causa_id?: number | null;
  numero_causa: string;
  carpeta_investigacion: string;
  anio: number;
  fecha: string;
  hora_programada: string;
  tipo_audiencia: string;
  delito: string;
  fundamento_legal: string;
  juez: string;
  situacion: string;
  hora_inicio: string;
  hora_fin: string;
  imputado_nombre: string;
  imputado_sexo: string;
  victima_nombre: string;
  victima_sexo: string;
  asesor_juridico: string;
  defensor_privado: string;
  defensor_publico: string;
  agente_mp: string;
  municipio: string;
  es_en_linea: number | boolean;
  es_diferida: number | boolean;
  es_indigena: number | boolean;
  observaciones: string;
}

export interface CierreInvestigacion {
  id?: number;
  causa_id?: number | null;
  numero_causa: string;
  fecha: string;
  plazo_meses: number;
  plazo_texto: string;
  fecha_inicio: string;
  fecha_fenece: string;
  estatus: string;
  observaciones: string;
  dias_restantes?: number;
}

export interface Apelacion {
  id?: number;
  causa_id?: number | null;
  numero_causa: string;
  fecha: string;
  solicita: string;
  juez: string;
  motivo: string;
  estatus: string;
  observaciones: string;
}

export interface MedidaProteccionCateo {
  id?: number;
  causa_id?: number | null;
  numero_causa: string;
  subtipo: 'MEDIDA_PROTECCION' | 'ORDEN_CATEO';
  fecha: string;
  articulo: string;
  imputado: string;
  victima: string;
  juez: string;
  situacion: string;
  tipo_medida: string;
  duracion: string;
  protocolo: string;
  observaciones: string;
}

export interface Amparo {
  id?: number;
  causa_id?: number | null;
  numero_causa: string;
  fecha: string;
  anio?: number;
  mes?: string;
  tipo: string;
  numero_expediente: string;
  juez: string;
  motivo: string;
  estatus: string;
  observaciones: string;
}

export interface EstadisticaMensual {
  anio: number;
  mesCorte: string;
  indicadoresGenerales: Array<{ num: string; concepto: string; meses: number[]; total: number }>;
  delitosPorMes: Array<{ delito: string; meses: number[]; total: number }>;
  audienciasPorTipo: Array<{ tipo: string; meses: number[]; total: number }>;
  audienciasPorJuez: Array<{ juez: string; meses: number[]; total: number }>;
  medidasProteccion: Record<string, unknown>[];
  detenidosVinculaciones: Record<string, unknown>[];
  sentenciados: Record<string, unknown>[];
}

export interface PlantillaPreviewRow {
  rowNumber: number;
  numCol: string;
  concepto: string;
  meses: number[];
  hasFormulaInMonths: boolean;
  suggestedType: 'data' | 'section' | 'total' | 'skip';
  suggestedSectionName: string;
  modoTotal: 'SUM' | 'LAST';
}

export interface PlantillaPreviewResult {
  ok: boolean;
  error?: string;
  filePath?: string;
  fileName?: string;
  sheets?: string[];
  selectedSheet?: string;
  detectedStartRow?: number;
  colNum?: number;
  colConcepto?: number;
  colEnero?: number;
  colTotal?: number;
  celdaMes?: string;
  rows?: PlantillaPreviewRow[];
}

export interface PlantillaSummary {
  id: number;
  anio: number;
  nombre: string;
  archivo_nombre: string;
  mes_corte: string;
}

export interface PlantillaApartado {
  id: number;
  plantilla_id: number;
  orden: number;
  nombre: string;
  fila_excel_titulo: number;
  fila_excel_total: number;
}

export interface PlantillaFila {
  id: number;
  plantilla_id: number;
  apartado_id: number;
  orden: number;
  fila_excel: number;
  numero_item: string;
  concepto: string;
  modo_total: 'SUM' | 'LAST';
  m1: number;
  m2: number;
  m3: number;
  m4: number;
  m5: number;
  m6: number;
  m7: number;
  m8: number;
  m9: number;
  m10: number;
  m11: number;
  m12: number;
}

export interface PlantillaDetail {
  plantilla: {
    id: number;
    anio: number;
    nombre: string;
    archivo_nombre: string;
    hoja_nombre: string;
    fila_inicio: number;
    col_num: number;
    col_concepto: number;
    col_enero: number;
    col_total: number;
    celda_mes: string;
    mes_corte: string;
    updated_at: string;
  };
  apartados: PlantillaApartado[];
  filas: PlantillaFila[];
}

export interface DashboardSummary {
  currentYear: number;
  stats: {
    totalCausas: number;
    causasAnio: number;
    totalAudiencias: number;
    audienciasAnio: number;
    cierresVigentes: number;
    prisionVigente: number;
    scpVigente: number;
    totalSentencias: number;
    totalPromociones: number;
    apelacionesActivas: number;
    totalImputados: number;
  };
  alertas: Array<{
    id: number;
    causa_id: number | null;
    numero_causa: string;
    fecha_inicio: string;
    fecha_fenece: string;
    detalle: string;
    estatus: string;
    dias_restantes: number;
    modulo: string;
  }>;
  ultimasAudiencias: Array<{
    id: number;
    causa_id: number | null;
    numero_causa: string;
    fecha: string;
    hora_programada: string;
    tipo_audiencia: string;
    juez: string;
    imputado_nombre: string;
  }>;
}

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

export type PageRoute =
  | 'dashboard'
  | 'causas'
  | 'expediente'
  | 'audiencias'
  | 'medidas'
  | 'resoluciones'
  | 'seguimiento'
  | 'promociones'
  | 'estadistica'
  | 'inventario'
  | 'catalogos'
  | 'respaldos'
  | 'configuracion'
  | 'tutorial';

export type ImportableModulo =
  | 'causas'
  | 'audiencias'
  | 'medidas_cautelares'
  | 'prision_preventiva'
  | 'suspension_condicional'
  | 'ordenes_aprehension'
  | 'ordenes_comparecencia'
  | 'sobreseimientos'
  | 'sentencias'
  | 'cierres'
  | 'apelaciones'
  | 'proteccion'
  | 'amparos'
  | 'promociones'
  | 'inventario';

export interface ModuleExcelPreviewResult {
  ok: boolean;
  error?: string;
  filePath?: string;
  fileName?: string;
  sheets?: string[];
  selectedSheet?: string;
  headerRowNumber?: number;
  verticalMergeCount?: number;
  sheetStats?: Array<{ name: string; count: number; newCount: number }>;
  columns?: Array<{ key: string; label: string }>;
  rows?: Array<{
    tempId: string;
    sheetName?: string;
    rowNumber: number;
    fromMergedCell: boolean;
    isDuplicate: boolean;
    selected: boolean;
    data: Record<string, string>;
  }>;
}

export type ModuloKey =
  | 'medidas_cautelares'
  | 'prision_preventiva'
  | 'suspension_condicional'
  | 'ordenes_aprehension'
  | 'ordenes_comparecencia'
  | 'sobreseimientos'
  | 'sentencias'
  | 'promociones'
  | 'inventario';

declare global {
  interface Window {
    api: {
      auth: {
        login: (username: string, password: string) => Promise<{ ok: boolean; user?: UserSession; error?: string }>;
        changePassword: (
          username: string,
          currentPassword: string,
          newPassword: string
        ) => Promise<{ ok: boolean; error?: string }>;
        updateProfile: (payload: {
          id: number;
          username: string;
          nombre: string;
          currentPassword: string;
          newPassword?: string;
        }) => Promise<{ ok: boolean; user?: UserSession; error?: string }>;
        info: () => Promise<AuthInfo>;
      };
      config: {
        getAll: () => Promise<Record<string, string>>;
        save: (entries: Record<string, string>) => Promise<{ ok: boolean }>;
      };
      dashboard: {
        summary: () => Promise<DashboardSummary>;
      };
      search: {
        global: (query: string) => Promise<{
          causas: Array<{
            id: number;
            numero_causa: string;
            carpeta_investigacion: string;
            delito: string;
            municipio: string;
            estado: string;
            imputados: string;
          }>;
          audiencias: Array<{
            id: number;
            causa_id: number | null;
            numero_causa: string;
            fecha: string;
            tipo_audiencia: string;
            juez: string;
            imputado_nombre: string;
          }>;
        }>;
      };
      catalogos: {
        list: (tipo?: string) => Promise<CatalogItem[]>;
        listWithStats: (
          tipo: string,
          search?: string
        ) => Promise<{ totals: Record<string, number>; items: CatalogItem[] }>;
        add: (tipo: string, valor: string) => Promise<{ ok: boolean; error?: string }>;
        update: (id: number, valor: string) => Promise<{ ok: boolean; error?: string }>;
        merge: (
          tipo: string,
          sourceIds: number[],
          targetValue: string
        ) => Promise<{ ok: boolean; updatedRows?: number; mergedCount?: number; targetValue?: string; error?: string }>;
        remove: (id: number) => Promise<{ ok: boolean }>;
      };
      causas: {
        list: (filters?: { anio?: number | null; search?: string; estado?: string; delito?: string }) => Promise<Causa[]>;
        delitosOptions: () => Promise<string[]>;
        checkDuplicate: (
          numeroCausa: string,
          excludeId?: number
        ) => Promise<{
          exists: boolean;
          causa?: { id: number; numero_causa: string; delito: string; fecha_ingreso: string };
        }>;
        get: (id: number) => Promise<{ causa: Causa; partes: Parte[] } | null>;
        expediente: (id: number) => Promise<{
          causa: Causa;
          partes: Parte[];
          audiencias: Audiencia[];
          cierres: CierreInvestigacion[];
          apelaciones: Apelacion[];
          proteccion: MedidaProteccionCateo[];
          amparos: Amparo[];
          medidas: Record<string, unknown>[];
          prision: Record<string, unknown>[];
          suspension: Record<string, unknown>[];
          ordenes: Record<string, unknown>[];
          sobreseimientos: Record<string, unknown>[];
          sentencias: Record<string, unknown>[];
          promociones: Record<string, unknown>[];
        } | null>;
        save: (payload: { causa: Causa; partes: Parte[] }) => Promise<{ ok: boolean; id?: number; error?: string }>;
        remove: (id: number) => Promise<{ ok: boolean }>;
      };
      audiencias: {
        list: (filters?: { anio?: number | null; search?: string; juez?: string }) => Promise<Audiencia[]>;
        save: (payload: Audiencia) => Promise<{ ok: boolean; id?: number; error?: string }>;
        remove: (id: number) => Promise<{ ok: boolean }>;
        resumenPorJuez: (anio: number) => Promise<Array<{ juez: string; total: number; diferidas: number; en_linea: number }>>;
      };
      seguimiento: {
        list: <T = Record<string, unknown>>(
          tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos',
          filters?: { search?: string }
        ) => Promise<T[]>;
        save: (
          tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos',
          payload: unknown
        ) => Promise<{ ok: boolean; error?: string }>;
        remove: (
          tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos',
          id: number
        ) => Promise<{ ok: boolean }>;
      };
      modulos: {
        list: (modulo: ModuloKey, filters?: { search?: string; anio?: number | null }) => Promise<Record<string, unknown>[]>;
        save: (modulo: ModuloKey, payload: unknown) => Promise<{ ok: boolean; error?: string }>;
        remove: (modulo: ModuloKey, id: number) => Promise<{ ok: boolean }>;
      };
      estadistica: {
        get: (anio: number, mesCorte?: string) => Promise<EstadisticaMensual>;
        exportPenalesOrales: (
          anio: number,
          mesCorte?: string
        ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
      };
      plantilla: {
        chooseFile: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
        preview: (filePath: string, sheetName?: string, password?: string) => Promise<PlantillaPreviewResult>;
        save: (payload: {
          anio: number;
          nombre: string;
          filePath: string;
          password?: string;
          hojaNombre: string;
          filaInicio: number;
          colNum: number;
          colConcepto: number;
          colEnero: number;
          colTotal: number;
          celdaMes: string;
          mesCorte: string;
          conservarValores: boolean;
          rows: Array<{
            rowNumber: number;
            numCol: string;
            concepto: string;
            type: 'data' | 'section' | 'total' | 'skip';
            sectionName?: string;
            modoTotal?: 'SUM' | 'LAST';
            meses: number[];
          }>;
        }) => Promise<{ ok: boolean; plantillaId?: number; apartadosCount?: number; filasCount?: number; error?: string }>;
        list: () => Promise<PlantillaSummary[]>;
        getByYear: (anio: number) => Promise<PlantillaDetail | null>;
        updateCell: (filaId: number, monthIndex: number, value: number) => Promise<{ ok: boolean }>;
        updateRowMeta: (
          filaId: number,
          updates: { concepto?: string; modo_total?: 'SUM' | 'LAST' }
        ) => Promise<{ ok: boolean }>;
        addRow: (
          plantillaId: number,
          apartadoId: number,
          concepto: string,
          numeroItem?: string
        ) => Promise<{ ok: boolean; id?: number }>;
        deleteRow: (filaId: number) => Promise<{ ok: boolean }>;
        renameApartado: (apartadoId: number, nombre: string) => Promise<{ ok: boolean }>;
        updateMesCorte: (plantillaId: number, mesCorte: string) => Promise<{ ok: boolean }>;
        cloneToYear: (
          sourceAnio: number,
          targetAnio: number,
          resetValues?: boolean
        ) => Promise<{ ok: boolean; error?: string }>;
        delete: (plantillaId: number) => Promise<{ ok: boolean }>;
        exportExcel: (
          anio: number,
          mesCorte: string
        ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      };
      exportExcel: {
        libroGobierno: (filters?: { anio?: number | null; search?: string; estado?: string; delito?: string }) => Promise<{
          ok: boolean;
          canceled?: boolean;
          filePath?: string;
          count?: number;
        }>;
        carpetasCasa: (filters?: { anio?: number | null; search?: string; estado?: string; delito?: string }) => Promise<{
          ok: boolean;
          canceled?: boolean;
          filePath?: string;
          count?: number;
        }>;
        audiencias: (filters?: { anio?: number | null; search?: string; juez?: string }) => Promise<{
          ok: boolean;
          canceled?: boolean;
          filePath?: string;
          count?: number;
        }>;
        seguimiento: (tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos') => Promise<{
          ok: boolean;
          canceled?: boolean;
          filePath?: string;
          count?: number;
        }>;
        modulo: (modulo: ModuloKey, filters?: { search?: string; anio?: number | null }) => Promise<{
          ok: boolean;
          canceled?: boolean;
          filePath?: string;
          count?: number;
        }>;
        expediente: (causaId: number) => Promise<{
          ok: boolean;
          canceled?: boolean;
          filePath?: string;
          error?: string;
        }>;
      };
      importer: {
        chooseFolder: () => Promise<{ ok: boolean; canceled?: boolean; folderPath?: string }>;
        run: (
          folderPath: string,
          password: string
        ) => Promise<{ ok: boolean; error?: string; counts: Record<string, number>; warnings: string[] }>;
      };
      moduleImport: {
        chooseFile: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
        preview: (
          modulo: ImportableModulo,
          filePath: string,
          sheetName?: string,
          password?: string,
          headerRow?: number
        ) => Promise<ModuleExcelPreviewResult>;
        commit: (
          modulo: ImportableModulo,
          rows: Array<Record<string, string>>
        ) => Promise<{ ok: boolean; inserted: number; updated: number; error?: string }>;
      };
      admin: {
        moduleCounts: () => Promise<Record<string, number>>;
        clearData: (scope: string) => Promise<{ ok: boolean; deletedTotal?: number; scope?: string; error?: string }>;
      };
      backup: {
        info: () => Promise<{
          dbPath: string;
          backupDir: string;
          backups: Array<{ name: string; path: string; sizeKb: number; date: string }>;
        }>;
        exportDb: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
        importDb: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
        chooseDbLocation: () => Promise<{ ok: boolean; canceled?: boolean; dbPath?: string }>;
        openBackupFolder: () => Promise<{ ok: boolean }>;
      };
      updates: {
        getVersion: () => Promise<string>;
        check: (overrideUrl?: string) => Promise<UpdateCheckResult>;
        downloadAndInstall: (
          downloadUrl: string,
          version: string
        ) => Promise<{ ok: boolean; filePath?: string; error?: string }>;
        openExternalUrl: (url: string) => Promise<{ ok: boolean }>;
        onProgress: (cb: (data: { percent: number; downloadedMb: string; totalMb: string }) => void) => () => void;
      };
    };
  }
}
