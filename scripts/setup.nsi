Unicode true
!addplugindir /x86-unicode "${PLUGINS}"
!include FileFunc.nsh
!define N "RicoDessau Smart Repair"
!define U "Software\Microsoft\Windows\CurrentVersion\Uninstall\RicoDessauSmartRepair"
Name "${N}"
OutFile "RicoDessau-Smart-Repair-Windows-Setup.exe"
Icon "app.ico"
UninstallIcon "app.ico"
InstallDir "$LOCALAPPDATA\Programs\${N}"
RequestExecutionLevel user
SetCompressor lzma
AutoCloseWindow true
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Var Update

Function .onInit
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  IfErrors +2
  StrCpy $Update 1
FunctionEnd

Section
  StrCmp $Update 1 0 +2
  Sleep 3000 ; wartet, bis die alte App beendet ist
  InitPluginsDir
  SetOutPath $PLUGINSDIR
  SetCompress off
  File "app.7z"
  SetCompress auto
  SetOutPath $INSTDIR
  Nsis7z::Extract "$PLUGINSDIR\app.7z"
  WriteUninstaller "$INSTDIR\Deinstallieren.exe"
  CreateShortcut "$SMPROGRAMS\${N}.lnk" "$INSTDIR\${N}.exe"
  CreateShortcut "$DESKTOP\${N}.lnk" "$INSTDIR\${N}.exe"
  WriteRegStr HKCU "${U}" "DisplayName" "${N}"
  WriteRegStr HKCU "${U}" "Publisher" "RicoDessau"
  WriteRegStr HKCU "${U}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
  Exec '"$INSTDIR\${N}.exe"'
SectionEnd

Section "Uninstall"
  Delete "$SMPROGRAMS\${N}.lnk"
  Delete "$DESKTOP\${N}.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${U}"
SectionEnd
