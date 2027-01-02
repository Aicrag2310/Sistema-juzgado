import { contextBridge, ipcRenderer } from 'electron';

const api = {
  auth: {
    login: (username: string, password: string) => ipcRenderer.invoke('auth:login', { username, password }),
    changePassword: (username: string, currentPassword: string, newPassword: string) =>
      ipcRenderer.invoke('auth:changePassword', { username, currentPassword, newPassword }),
    updateProfile: (payload: { id: number; username: string; nombre: string; currentPassword: string; newPassword?: string }) =>
      ipcRenderer.invoke('auth:updateProfile', payload),
    info: () => ipcRenderer.invoke('auth:info'),
  },
  config: {
    getAll: () => ipcRenderer.invoke('config:getAll'),
    save: (entries: Record<string, string>) => ipcRenderer.invoke('config:save', entries),
  },
  dashboard: {
    summary: () => ipcRenderer.invoke('dashboard:summary'),
  },
  search: {
    global: (query: string) => ipcRenderer.invoke('search:global', query),
  },
  catalogos: {
    list: (tipo?: string) => ipcRenderer.invoke('catalogos:list', tipo),
    listWithStats: (tipo: string, search?: string) => ipcRenderer.invoke('catalogos:listWithStats', { tipo, search }),
    add: (tipo: string, valor: string) => ipcRenderer.invoke('catalogos:add', { tipo, valor }),
    update: (id: number, valor: string) => ipcRenderer.invoke('catalogos:update', { id, valor }),
    merge: (tipo: string, sourceIds: number[], targetValue: string) =>
      ipcRenderer.invoke('catalogos:merge', { tipo, sourceIds, targetValue }),
    remove: (id: number) => ipcRenderer.invoke('catalogos:remove', id),
  },
  causas: {
    list: (filters?: { anio?: number | null; search?: string; estado?: string; delito?: string }) =>
      ipcRenderer.invoke('causas:list', filters || {}),
    delitosOptions: () => ipcRenderer.invoke('causas:delitosOptions'),
    checkDuplicate: (numeroCausa: string, excludeId?: number) =>
      ipcRenderer.invoke('causas:checkDuplicate', { numeroCausa, excludeId }),
    get: (id: number) => ipcRenderer.invoke('causas:get', id),
    expediente: (id: number) => ipcRenderer.invoke('causas:expediente', id),
    save: (payload: unknown) => ipcRenderer.invoke('causas:save', payload),
    remove: (id: number) => ipcRenderer.invoke('causas:remove', id),
  },
  audiencias: {
    list: (filters?: { anio?: number | null; search?: string; juez?: string }) =>
      ipcRenderer.invoke('audiencias:list', filters || {}),
    save: (payload: unknown) => ipcRenderer.invoke('audiencias:save', payload),
    remove: (id: number) => ipcRenderer.invoke('audiencias:remove', id),
    resumenPorJuez: (anio: number) => ipcRenderer.invoke('audiencias:resumenPorJuez', anio),
  },
  seguimiento: {
    list: (tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos', filters?: { search?: string }) =>
      ipcRenderer.invoke('seguimiento:list', { tipo, filters: filters || {} }),
    save: (tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos', payload: unknown) =>
      ipcRenderer.invoke('seguimiento:save', { tipo, payload }),
    remove: (tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos', id: number) =>
      ipcRenderer.invoke('seguimiento:remove', { tipo, id }),
  },
  modulos: {
    list: (
      modulo:
        | 'medidas_cautelares'
        | 'prision_preventiva'
        | 'suspension_condicional'
        | 'ordenes_aprehension'
        | 'ordenes_comparecencia'
        | 'sobreseimientos'
        | 'sentencias'
        | 'promociones'
        | 'inventario',
      filters?: { search?: string; anio?: number | null }
    ) => ipcRenderer.invoke('modulos:list', { modulo, filters: filters || {} }),
    save: (modulo: string, payload: unknown) => ipcRenderer.invoke('modulos:save', { modulo, payload }),
    remove: (modulo: string, id: number) => ipcRenderer.invoke('modulos:remove', { modulo, id }),
  },
  estadistica: {
    get: (anio: number, mesCorte?: string) => ipcRenderer.invoke('estadistica:get', { anio, mesCorte }),
    exportPenalesOrales: (anio: number, mesCorte?: string) =>
      ipcRenderer.invoke('export:penalesOrales', { anio, mesCorte }),
  },
  plantilla: {
    chooseFile: () => ipcRenderer.invoke('plantilla:chooseFile'),
    preview: (filePath: string, sheetName?: string, password?: string) =>
      ipcRenderer.invoke('plantilla:preview', { filePath, sheetName, password }),
    save: (payload: unknown) => ipcRenderer.invoke('plantilla:save', payload),
    list: () => ipcRenderer.invoke('plantilla:list'),
    getByYear: (anio: number) => ipcRenderer.invoke('plantilla:getByYear', anio),
    updateCell: (filaId: number, monthIndex: number, value: number) =>
      ipcRenderer.invoke('plantilla:updateCell', { filaId, monthIndex, value }),
    updateRowMeta: (filaId: number, updates: { concepto?: string; modo_total?: 'SUM' | 'LAST' }) =>
      ipcRenderer.invoke('plantilla:updateRowMeta', { filaId, updates }),
    addRow: (plantillaId: number, apartadoId: number, concepto: string, numeroItem?: string) =>
      ipcRenderer.invoke('plantilla:addRow', { plantillaId, apartadoId, concepto, numeroItem }),
    deleteRow: (filaId: number) => ipcRenderer.invoke('plantilla:deleteRow', filaId),
    renameApartado: (apartadoId: number, nombre: string) =>
      ipcRenderer.invoke('plantilla:renameApartado', { apartadoId, nombre }),
    updateMesCorte: (plantillaId: number, mesCorte: string) =>
      ipcRenderer.invoke('plantilla:updateMesCorte', { plantillaId, mesCorte }),
    cloneToYear: (sourceAnio: number, targetAnio: number, resetValues = true) =>
      ipcRenderer.invoke('plantilla:cloneToYear', { sourceAnio, targetAnio, resetValues }),
    delete: (plantillaId: number) => ipcRenderer.invoke('plantilla:delete', plantillaId),
    exportExcel: (anio: number, mesCorte: string) =>
      ipcRenderer.invoke('plantilla:exportExcel', { anio, mesCorte }),
  },
  exportExcel: {
    libroGobierno: (filters?: { anio?: number | null; search?: string; estado?: string }) =>
      ipcRenderer.invoke('export:libroGobierno', filters || {}),
    carpetasCasa: (filters?: { anio?: number | null; search?: string; estado?: string }) =>
      ipcRenderer.invoke('export:carpetasCasa', filters || {}),
    audiencias: (filters?: { anio?: number | null; search?: string; juez?: string }) =>
      ipcRenderer.invoke('export:audiencias', filters || {}),
    seguimiento: (tipo: 'cierres' | 'apelaciones' | 'proteccion' | 'amparos') =>
      ipcRenderer.invoke('export:seguimiento', tipo),
    modulo: (modulo: string, filters?: { search?: string; anio?: number | null }) =>
      ipcRenderer.invoke('export:modulo', { modulo, filters: filters || {} }),
    expediente: (causaId: number) => ipcRenderer.invoke('export:expediente', causaId),
  },
  importer: {
    chooseFolder: () => ipcRenderer.invoke('importer:chooseFolder'),
    run: (folderPath: string, password: string) => ipcRenderer.invoke('importer:run', { folderPath, password }),
  },
  moduleImport: {
    chooseFile: () => ipcRenderer.invoke('moduleImport:chooseFile'),
    preview: (modulo: string, filePath: string, sheetName?: string, password?: string, headerRow?: number) =>
      ipcRenderer.invoke('moduleImport:preview', { modulo, filePath, sheetName, password, headerRow }),
    commit: (modulo: string, rows: Array<Record<string, string>>) =>
      ipcRenderer.invoke('moduleImport:commit', { modulo, rows }),
  },
  admin: {
    moduleCounts: () => ipcRenderer.invoke('admin:moduleCounts'),
    clearData: (scope: string) => ipcRenderer.invoke('admin:clearData', { scope }),
  },
  backup: {
    info: () => ipcRenderer.invoke('backup:info'),
    exportDb: () => ipcRenderer.invoke('backup:export'),
    importDb: () => ipcRenderer.invoke('backup:import'),
    chooseDbLocation: () => ipcRenderer.invoke('backup:chooseLocation'),
    openBackupFolder: () => ipcRenderer.invoke('backup:openFolder'),
  },
  updates: {
    getVersion: () => ipcRenderer.invoke('updates:getVersion'),
    check: (overrideUrl?: string) => ipcRenderer.invoke('updates:check', overrideUrl),
    downloadAndInstall: (downloadUrl: string, version: string) =>
      ipcRenderer.invoke('updates:downloadAndInstall', { downloadUrl, version }),
    openExternalUrl: (url: string) => ipcRenderer.invoke('updates:openExternalUrl', url),
    onProgress: (cb: (data: { percent: number; downloadedMb: string; totalMb: string }) => void) => {
      const listener = (_evt: unknown, data: { percent: number; downloadedMb: string; totalMb: string }) => cb(data);
      ipcRenderer.on('updates:progress', listener);
      return () => ipcRenderer.removeListener('updates:progress', listener);
    },
  },
};

contextBridge.exposeInMainWorld('api', api);

export type ElectronApi = typeof api;
