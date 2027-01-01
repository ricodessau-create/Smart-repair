; Setup im Look der RicoDessau-Familie. Aufruf mit -DPLUGINS, -DVERSION, -DGROESSE (KB).
!define N "RicoDessau Smart Repair"
!define KURZ "Smart Repair"
!define DATEI "RicoDessau-Smart-Repair-Windows-Setup.exe"
!define U "Software\Microsoft\Windows\CurrentVersion\Uninstall\RicoDessauSmartRepair"

Unicode true
ManifestDPIAware true
!addplugindir /x86-unicode "${PLUGINS}"
!include FileFunc.nsh
!include LogicLib.nsh
!include nsDialogs.nsh
!include WinMessages.nsh
Name "${N}"
Caption "${N}"
UninstallCaption "${N} entfernen"
OutFile "${DATEI}"
Icon "app.ico"
UninstallIcon "app.ico"
InstallDir "$LOCALAPPDATA\Programs\${N}"
RequestExecutionLevel user
SetCompressor lzma
XPStyle on
ShowInstDetails nevershow
ShowUninstDetails nevershow
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${N}"
VIAddVersionKey "CompanyName" "RicoDessau"
VIAddVersionKey "FileDescription" "${N} Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "RicoDessau"

!define BREITE 720
!define HOEHE 440
!define KARTE 0x0D122E
!define TEXT 0xB0BADE

Var Update ; gestartet vom Programm selbst
Var Still  ; ohne Fenster und ohne Neustart der App
Var Dpi
Var Bild
Var Knopf
Var Schrift
Var Seite
Var Grund

Page custom Start
Page instfiles "" Ablauf
Page custom Ende
UninstPage custom un.Start
UninstPage instfiles "" un.Ablauf

!macro PX aus wert
  System::Call 'kernel32::MulDiv(i ${wert}, i $Dpi, i 96) i .s'
  Pop ${aus}
!macroend
!define PX "!insertmacro PX"

!macro Weg id
  GetDlgItem $0 $HWNDPARENT ${id}
  System::Call 'user32::SetWindowPos(p r0, p 0, i -9000, i 0, i 0, i 0, i 4)'
!macroend

!macro Gemeinsam un
; $R0 Datei, $R1 Breite, $R2 Höhe -> $R3 Bitmap, sauber skaliert
Function ${un}Laden
  System::Call '*(i 1, p 0, i 0, i 0) p .r1'
  System::Call 'gdiplus::GdiplusStartup(*p .r0, p r1, p 0)'
  System::Free $1
  System::Call 'gdiplus::GdipCreateBitmapFromFile(w R0, *p .r2)'
  System::Call 'gdiplus::GdipCreateBitmapFromScan0(i R1, i R2, i 0, i 2498570, p 0, *p .r3)'
  System::Call 'gdiplus::GdipGetImageGraphicsContext(p r3, *p .r4)'
  System::Call 'gdiplus::GdipSetInterpolationMode(p r4, i 7)'
  System::Call 'gdiplus::GdipSetPixelOffsetMode(p r4, i 2)'
  System::Call 'gdiplus::GdipDrawImageRectI(p r4, p r2, i 0, i 0, i R1, i R2)'
  System::Call 'gdiplus::GdipCreateHBITMAPFromBitmap(p r3, *p .R3, i 0xFF000000)'
  System::Call 'gdiplus::GdipDeleteGraphics(p r4)'
  System::Call 'gdiplus::GdipDisposeImage(p r3)'
  System::Call 'gdiplus::GdipDisposeImage(p r2)'
  System::Call 'gdiplus::GdiplusShutdown(p r0)'
FunctionEnd

; Ein Fenster ohne die alten Knöpfe, Linien und Ränder von NSIS.
Function ${un}Fenster
  System::Call 'user32::GetDC(p 0) p .r0'
  System::Call 'gdi32::GetDeviceCaps(p r0, i 88) i .r1'
  System::Call 'user32::ReleaseDC(p 0, p r0)'
  StrCpy $Dpi $1
  ${PX} $R1 ${BREITE}
  ${PX} $R2 ${HOEHE}
  System::Call 'user32::GetWindowLong(p $HWNDPARENT, i -16) i .r2'
  System::Call '*(i 0, i 0, i R1, i R2) p .r3'
  System::Call 'user32::AdjustWindowRect(p r3, i r2, i 0)'
  System::Call '*$3(i .r4, i .r5, i .r6, i .r7)'
  System::Free $3
  IntOp $6 $6 - $4
  IntOp $7 $7 - $5
  System::Call 'user32::GetSystemMetrics(i 0) i .r4'
  System::Call 'user32::GetSystemMetrics(i 1) i .r5'
  IntOp $4 $4 - $6
  IntOp $4 $4 / 2
  IntOp $5 $5 - $7
  IntOp $5 $5 / 2
  System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i r4, i r5, i r6, i r7, i 4)'
  ; dunkle Titelleiste ab Windows 10 2004
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 20, *i 1, i 4)'
  !insertmacro Weg 1
  !insertmacro Weg 2
  !insertmacro Weg 3
  !insertmacro Weg 1028
  !insertmacro Weg 1034
  !insertmacro Weg 1035
  !insertmacro Weg 1036
  !insertmacro Weg 1037
  !insertmacro Weg 1038
  !insertmacro Weg 1039
  !insertmacro Weg 1045
  !insertmacro Weg 1046
  !insertmacro Weg 1256
  GetDlgItem $0 $HWNDPARENT 1018
  System::Call 'user32::SetWindowPos(p r0, p 0, i 0, i 0, i R1, i R2, i 4)'
  InitPluginsDir
  File "/oname=$PLUGINSDIR\setup.jpg" "setup.jpg"
  StrCpy $R0 "$PLUGINSDIR\setup.jpg"
  Call ${un}Laden
  StrCpy $Bild $R3
  CreateFont $Schrift "Segoe UI" 10 400
FunctionEnd

; $Seite bekommt das Hintergrundbild hinter alle anderen Teile.
Function ${un}Hintergrund
  ${PX} $R1 ${BREITE}
  ${PX} $R2 ${HOEHE}
  System::Call 'user32::SetWindowPos(p $Seite, p 0, i 0, i 0, i R1, i R2, i 4)'
  System::Call 'user32::CreateWindowEx(i 0, w "STATIC", w "", i 0x5400000E, i 0, i 0, i R1, i R2, p $Seite, p 0, p 0, p 0) p .r0'
  SendMessage $0 ${STM_SETIMAGE} 0 $Bild
  StrCpy $Grund $0
FunctionEnd

; $R0 Bild des Knopfes, $9 Zeile darunter
Function ${un}Auswahl
  nsDialogs::Create 1018
  Pop $Seite
  Push $R0
  Call ${un}Hintergrund
  Pop $R0
  ${PX} $R1 280
  ${PX} $R2 46
  Call ${un}Laden
  ${PX} $4 384
  ${PX} $5 284
  nsDialogs::CreateControl STATIC 0x5400010E 0 $4 $5 $R1 $R2 ""
  Pop $Knopf
  SendMessage $Knopf ${STM_SETIMAGE} 0 $R3
  ${PX} $5 346
  ${PX} $R2 44
  nsDialogs::CreateControl STATIC 0x54000000 0 $4 $5 $R1 $R2 "$9"
  Pop $6
  SendMessage $6 ${WM_SETFONT} $Schrift 1
  SetCtlColors $6 ${TEXT} ${KARTE}
  System::Call 'user32::SetWindowPos(p $Grund, p 1, i 0, i 0, i 0, i 0, i 3)'
FunctionEnd

Function ${un}Ablauf
  FindWindow $Seite "#32770" "" $HWNDPARENT
  Call ${un}Hintergrund
  ; alles ausblenden, was NSIS sonst noch mitbringt
  System::Call 'user32::GetWindow(p $Seite, i 5) p .r0'
  ${DoWhile} $0 P<> 0
    ${If} $0 P<> $Grund
      ShowWindow $0 0
    ${EndIf}
    System::Call 'user32::GetWindow(p r0, i 2) p .r0'
  ${Loop}
  ${PX} $4 384
  ${PX} $5 284
  ${PX} $6 280
  ${PX} $7 24
  GetDlgItem $0 $Seite 1006
  SendMessage $0 ${WM_SETFONT} $Schrift 1
  SetCtlColors $0 ${TEXT} ${KARTE}
  System::Call 'user32::SetWindowPos(p r0, p 0, i r4, i r5, i r6, i r7, i 0x44)'
  ${PX} $5 318
  ${PX} $7 8
  GetDlgItem $0 $Seite 1004
  System::Call 'uxtheme::SetWindowTheme(p r0, w " ", w " ")'
  System::Call 'user32::SetWindowLong(p r0, i -20, i 0)'
  System::Call 'user32::SetWindowLong(p r0, i -16, i 0x54000001)'
  SendMessage $0 0x409 0 0xFFAA1E
  SendMessage $0 0x2001 0 0x5A2D26
  System::Call 'user32::SetWindowPos(p r0, p 0, i r4, i r5, i r6, i r7, i 0x64)'
  System::Call 'user32::SetWindowPos(p $Grund, p 1, i 0, i 0, i 0, i 0, i 3)'
FunctionEnd
!macroend

!insertmacro Gemeinsam ""
!insertmacro Gemeinsam "un."

Function .onInit
  ; Fester Ort: Der alte Stand wird beim Update komplett ersetzt.
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\${N}"
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  ${IfNot} ${Errors}
    StrCpy $Update 1
  ${EndIf}
  ${If} ${Silent}
    StrCpy $Still 1
  ${EndIf}
FunctionEnd

Function .onGUIInit
  Call Fenster
FunctionEnd
Function un.onGUIInit
  Call un.Fenster
FunctionEnd

Function Weiter
  Pop $0
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd
Function un.Weiter
  Pop $0
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd
Function Starten
  Pop $0
  Exec '"$INSTDIR\${N}.exe"'
  SendMessage $HWNDPARENT 0x408 1 0
FunctionEnd

Function Start
  ${If} $Update == 1
    Abort
  ${EndIf}
  File "/oname=$PLUGINSDIR\knopf.jpg" "knopf-installieren.jpg"
  StrCpy $R0 "$PLUGINSDIR\knopf.jpg"
  StrCpy $9 "Version ${VERSION}$\r$\nNur für dich, ohne Administratorrechte."
  Call Auswahl
  GetFunctionAddress $0 Weiter
  nsDialogs::OnClick $Knopf $0
  nsDialogs::Show
FunctionEnd

Function Ende
  ${If} $Update == 1
    Abort
  ${EndIf}
  File "/oname=$PLUGINSDIR\knopf2.jpg" "knopf-starten.jpg"
  StrCpy $R0 "$PLUGINSDIR\knopf2.jpg"
  StrCpy $9 "Fertig. ${KURZ} ist installiert und$\r$\nhält sich ab jetzt selbst aktuell."
  Call Auswahl
  GetFunctionAddress $0 Starten
  nsDialogs::OnClick $Knopf $0
  nsDialogs::Show
FunctionEnd

Function un.Start
  File "/oname=$PLUGINSDIR\knopf.jpg" "knopf-entfernen.jpg"
  StrCpy $R0 "$PLUGINSDIR\knopf.jpg"
  StrCpy $9 "${KURZ} von diesem Computer entfernen.$\r$\nDeine eigenen Dateien bleiben erhalten."
  Call un.Auswahl
  GetFunctionAddress $0 un.Weiter
  nsDialogs::OnClick $Knopf $0
  nsDialogs::Show
FunctionEnd

; Zieht den Inhalt von $1 nach $2 um; $3 zählt, was liegen blieb.
Function Umziehen
  StrCpy $3 0
  CreateDirectory $2
  FindFirst $4 $5 "$1\*.*"
  ${DoWhile} $5 != ""
    ${If} $5 != "."
    ${AndIf} $5 != ".."
      ClearErrors
      Rename "$1\$5" "$2\$5"
      ${If} ${Errors}
        IntOp $3 $3 + 1
      ${EndIf}
    ${EndIf}
    FindNext $4 $5
  ${Loop}
  FindClose $4
FunctionEnd

Section
  SetAutoClose true
  SetDetailsPrint textonly
  DetailPrint "Dateien werden vorbereitet"
  InitPluginsDir
  SetOutPath $PLUGINSDIR
  SetCompress off
  File "app.7z"
  SetCompress auto
  ; Erst daneben auspacken, dann tauschen: Ein Abbruch lässt die alte Fassung heil.
  RMDir /r "$INSTDIR.neu"
  SetOutPath "$INSTDIR.neu"
  DetailPrint "${KURZ} wird installiert"
  SetDetailsPrint none
  Nsis7z::Extract "$PLUGINSDIR\app.7z"
  SetOutPath $TEMP
  ${IfNot} ${FileExists} "$INSTDIR.neu\${N}.exe"
    RMDir /r "$INSTDIR.neu"
    MessageBox MB_ICONSTOP "${N} ließ sich nicht entpacken. Bitte prüfe, ob genug Platz frei ist." /SD IDOK
    SetErrorLevel 2
    Quit
  ${EndIf}
  WriteUninstaller "$INSTDIR.neu\Deinstallieren.exe"
  SetDetailsPrint textonly
  DetailPrint "Fast fertig"
  SetDetailsPrint none

  ; Läuft das Programm noch, lässt sich seine .exe nicht zum Schreiben öffnen.
  StrCpy $8 0
  warten:
  ${If} ${FileExists} "$INSTDIR\${N}.exe"
    ClearErrors
    FileOpen $0 "$INSTDIR\${N}.exe" a
    ${If} ${Errors}
      IntOp $8 $8 + 1
      ${If} $8 == 3
        SetDetailsPrint textonly
        DetailPrint "Warte, bis ${KURZ} beendet ist"
        SetDetailsPrint none
      ${EndIf}
      ${If} $8 < 30
        Sleep 1000
        Goto warten
      ${EndIf}
      StrCpy $8 0
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Bitte beende ${N}, damit ich es ersetzen kann." /SD IDCANCEL IDRETRY warten
      RMDir /r "$INSTDIR.neu"
      SetErrorLevel 3
      Quit
    ${EndIf}
    FileClose $0
  ${EndIf}

  ; Der Inhalt wird getauscht, nicht der Ordner: Ein offenes Explorer-Fenster stört so nicht.
  RMDir /r "$INSTDIR.alt"
  StrCpy $1 "$INSTDIR"
  StrCpy $2 "$INSTDIR.alt"
  Call Umziehen
  ${If} $3 == 0
    StrCpy $1 "$INSTDIR.neu"
    StrCpy $2 "$INSTDIR"
    Call Umziehen
    ${If} $3 != 0
      StrCpy $1 "$INSTDIR"
      StrCpy $2 "$INSTDIR.neu"
      Call Umziehen
      StrCpy $3 1
    ${EndIf}
  ${EndIf}
  ${If} $3 != 0
    StrCpy $1 "$INSTDIR.alt"
    StrCpy $2 "$INSTDIR"
    Call Umziehen
    RMDir /r "$INSTDIR.neu"
    MessageBox MB_ICONSTOP "${N} ließ sich nicht ersetzen, weil eine Datei gesperrt ist. Die bisherige Fassung bleibt. Nach einem Neustart des Computers klappt es." /SD IDOK
    SetErrorLevel 4
    Quit
  ${EndIf}
  RMDir "$INSTDIR.neu"
  RMDir /r "$INSTDIR.alt"

  SetOutPath $INSTDIR
  CreateShortcut "$SMPROGRAMS\${N}.lnk" "$INSTDIR\${N}.exe"
  ; Beim Update bleibt es dabei, wenn jemand die Verknüpfung gelöscht hat.
  ${If} $Update != 1
    CreateShortcut "$DESKTOP\${N}.lnk" "$INSTDIR\${N}.exe"
  ${EndIf}
  WriteRegStr HKCU "${U}" "DisplayName" "${N}"
  WriteRegStr HKCU "${U}" "DisplayIcon" "$INSTDIR\${N}.exe,0"
  WriteRegStr HKCU "${U}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${U}" "Publisher" "RicoDessau"
  WriteRegStr HKCU "${U}" "URLInfoAbout" "https://ricodessau.de"
  WriteRegStr HKCU "${U}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${U}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
  WriteRegStr HKCU "${U}" "QuietUninstallString" '"$INSTDIR\Deinstallieren.exe" /S'
  WriteRegDWORD HKCU "${U}" "EstimatedSize" ${GROESSE}
  WriteRegDWORD HKCU "${U}" "NoModify" 1
  WriteRegDWORD HKCU "${U}" "NoRepair" 1
  ${RefreshShellIcons}
  ${If} $Update == 1
  ${AndIf} $Still != 1
    Exec '"$INSTDIR\${N}.exe"'
  ${EndIf}
SectionEnd

Section "Uninstall"
  SetAutoClose true
  SetDetailsPrint textonly
  DetailPrint "${KURZ} wird entfernt"
  SetDetailsPrint none
  Delete "$SMPROGRAMS\${N}.lnk"
  Delete "$DESKTOP\${N}.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${U}"
SectionEnd
