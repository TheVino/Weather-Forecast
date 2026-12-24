; Tauri's uninstaller already removes HKCU\...\Run\Weather Forecast (autostart). Windows also keeps
; an enabled/disabled flag for it under StartupApproved; drop that too, except during an update.
; Without this, updates skip the language dialog: 1.0.x already saved "Installer Language".
!define MUI_LANGDLL_ALWAYSSHOW

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "${PRODUCTNAME}"
  ${EndIf}
!macroend
