# Sistema de Gestión Judicial Offline — Distrito XI, Colotlán, Jalisco

Aplicación de escritorio **100% offline** para Windows 11 diseñada para centralizar el trabajo diario del juzgado y reemplazar los 18 libros de Excel manuales por una base de datos SQLite en un solo archivo (`.db`), con descarga de archivos `.xlsx` listos para compartir.

## Acceso inicial
* **Usuario:** `admin`
* **Contraseña inicial:** `admin123`
* *(Recomendación: cambiar la contraseña al iniciar por primera vez en **Respaldos e Importar Excel → Cambiar Contraseña**).*

## Cómo instalar o usar en Windows 11
Dentro de la carpeta `release/` se generan dos archivos `.exe` para Windows 11 (`x64`):
1. **`Sistema Juzgado Penal Distrito XI Setup 1.0.0.exe`**: Instalador tradicional (crea acceso directo en Escritorio y Menú Inicio).
2. **`Sistema Juzgado Penal Distrito XI-1.0.0-Portable-Win11.exe`**: Versión portable que se puede ejecutar directamente desde una memoria USB sin instalar nada.

## Primer paso recomendado: Importar tus Excels actuales
1. Abre la app e inicia sesión.
2. Entra a **Respaldos e Importar Excel** en el menú izquierdo.
3. En la sección **Importar Datos Históricos desde Carpeta de Excels**, elige la carpeta donde están tus Excels actuales e ingresa su contraseña de apertura (solo se usa en memoria, nunca se guarda).
4. Haz clic en **Iniciar Migración de Excels**. En ~5 segundos se importan Causas, Imputados/Víctimas, Audiencias, Cierres, Apelaciones, Medidas Cautelares, Prisión Preventiva, Suspensión Condicional, Órdenes, Sobreseimientos, Sentencias, Promociones e Inventario (sin duplicar si se vuelve a ejecutar).

## Flujo de trabajo Oficina ↔ Casa (sin internet)
Toda la información vive en un solo archivo `juzgado.db` (~2.5 MB).
* **Al terminar en la oficina:** entra a **Respaldos e Importar Excel** → **1. Guardar respaldo para llevar** y guárdalo en tu memoria USB.
* **Al llegar a casa:** abre la app → **2. Cargar respaldo recibido** y selecciona el archivo `.db` de tu USB *(el sistema guarda automáticamente una copia de seguridad antes de reemplazar)*.
* **Opcional (directo en USB):** usa **3. Trabajar directo en USB** para que la app guarde siempre en tu memoria USB.

## Descargar archivos Excel para compartir
Cada módulo tiene un botón verde **Descargar Excel** que abre la ventana *Guardar como...* de Windows para que pongas el nombre y elijas la carpeta.
* En **Estadística (Penales Orales)** puedes descargar automáticamente **`6.- PENALES ORALES.xlsx`** con sus 5 pestañas calculadas.
* En **Libro de Gobierno** puedes descargar tanto el **Libro de Gobierno** como la sábana consolidada de **Carpetas Casa**.
* En el **Expediente** de cualquier causa puedes descargar un Excel multipestaña con todo el historial de esa causa.

## Comandos de desarrollo (Mac / Windows)
```bash
pnpm install
pnpm run dev          # Probar en modo desarrollo
pnpm run build        # Compilar TypeScript + React + Electron
pnpm run package:win  # Generar instalador y portable .exe para Windows 11 (x64)
```

## Cómo publicar actualizaciones para tu papá (vía GitHub)
La app funciona **100% offline** siempre; cuando la laptop de tu papá tenga internet, al abrir la app revisará tu archivo `update-manifest.json` en GitHub.

### Configuración una sola vez
Ya viene preconfigurada por defecto la URL de este repositorio:
`https://raw.githubusercontent.com/Aicrag2310/Sistema-juzgado/dev/update-manifest.json`
*(Si algún día cambias de rama o repositorio, puedes editarla en **Configuración → Actualizaciones del Sistema**).*

### Cada vez que corrijas un bug o agregues mejoras
1. Sube el número de `"version"` en `package.json` (ej. de `"1.0.0"` a `"1.0.1"`).
2. Corre `pnpm run package:win` para generar el nuevo `Setup 1.0.1.exe`.
3. En GitHub, crea un **Release** (`v1.0.1`) y sube el archivo `Sistema Juzgado Penal Distrito XI Setup 1.0.1.exe`.
4. Edita `update-manifest.json` en tu repo:
   * `"version"`: `"1.0.1"`
   * `"mandatory"`: `true` si quieres **forzar la actualización** (no podrá cerrarla hasta actualizar) o `false` si quieres permitir **"Omitir por ahora"** con recordatorio persistente.
   * `"minSupportedVersion"`: versión mínima permitida (cualquier versión inferior será forzada automáticamente).
   * `"downloadUrl"`: el link de descarga del `.exe` del Release en GitHub.
   * `"changelog"`: lista de cambios/correcciones que verá tu papá en pantalla.
5. Haz `git push`. En cuanto tu papá abra la app con internet, le aparecerá el aviso con los cambios y el botón para descargar e instalar (con respaldo automático previo de `juzgado.db`).

