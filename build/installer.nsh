; Script personalizado NSIS para evitar falsos positivos de "la aplicación está abierta"
; en Windows 11 en español (cuando tasklist/USERNAME o el nombre largo fallan).

!macro customCheckAppRunning
  DetailPrint "Cerrando cualquier instancia previa de ${PRODUCT_NAME}..."
  nsExec::ExecToLog `"$SYSDIR\taskkill.exe" /F /IM "${APP_EXECUTABLE_FILENAME}" /T`
  Pop $0
  Sleep 800
!macroend
