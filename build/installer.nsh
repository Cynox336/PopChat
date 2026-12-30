; Page texts. Defined here because this is the first thing the installer reads.
!macro customWelcomePage
  !define MUI_DIRECTORYPAGE_TEXT_TOP "$(folderText)"
  !define MUI_FINISHPAGE_TITLE "$(finishTitle)"
  !define MUI_FINISHPAGE_TEXT_LARGE
  !define MUI_FINISHPAGE_TEXT "$(finishText)"

  ; Disables the Next button for folders that cannot be written to.
  Function .onVerifyInstDir
    Push $0
    Push $1
    StrLen $1 $PROGRAMFILES32
    StrCpy $0 $INSTDIR $1
    StrCmp $0 $PROGRAMFILES32 blocked
    StrLen $1 $PROGRAMFILES64
    StrCpy $0 $INSTDIR $1
    StrCmp $0 $PROGRAMFILES64 blocked
    StrLen $1 $WINDIR
    StrCpy $0 $INSTDIR $1
    StrCmp $0 $WINDIR blocked
    Pop $1
    Pop $0
    Return
  blocked:
    Pop $1
    Pop $0
    Abort
  FunctionEnd
!macroend

; Installs for this user only, so it never asks for administrator rights, not even to update.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; Uninstalling deletes the whole program folder. If the chosen one already has
; other files, a subfolder is used instead so they are never deleted.
!macro customPageAfterChangeDir
  Page custom ownFolder

  Function ownFolder
  check:
    ${If} ${FileExists} "$INSTDIR\*.*"
    ${AndIfNot} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      StrCpy $2 ""
      FindFirst $0 $1 "$INSTDIR\*.*"
      ${DoWhile} $1 != ""
        ${If} $1 != "."
        ${AndIf} $1 != ".."
          StrCpy $2 "ocupada"
          ${ExitDo}
        ${EndIf}
        FindNext $0 $1
      ${Loop}
      FindClose $0
      ${If} $2 != ""
        StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
        Goto check
      ${EndIf}
    ${EndIf}
    Abort ; shows no page
  FunctionEnd

  ; Lets the user choose the shortcuts. When reinstalling, offers the ones they have now.
  Var desktopBox
  Var menuBox
  Var wantDesktop
  Var wantMenu
  Page custom shortcutsPage shortcutsLeave

  Function shortcutsPage
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    ${If} $wantDesktop == ""
      StrCpy $wantDesktop ${BST_CHECKED}
      StrCpy $wantMenu ${BST_CHECKED}
      ${If} $perUserInstallationFolder != ""
        ${IfNot} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
          StrCpy $wantDesktop ${BST_UNCHECKED}
        ${EndIf}
        ${IfNot} ${FileExists} "$SMPROGRAMS\${SHORTCUT_NAME}.lnk"
          StrCpy $wantMenu ${BST_UNCHECKED}
        ${EndIf}
      ${EndIf}
    ${EndIf}
    !insertmacro MUI_HEADER_TEXT "$(shortcutsTitle)" "$(shortcutsSubtitle)"
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateCheckbox} 0 0 100% 12u "$(shortcutsDesktop)"
    Pop $desktopBox
    ${NSD_SetState} $desktopBox $wantDesktop
    ${NSD_CreateCheckbox} 0 18u 100% 12u "$(shortcutsMenu)"
    Pop $menuBox
    ${NSD_SetState} $menuBox $wantMenu
    ${NSD_CreateLabel} 0 42u 100% 30u "$(shortcutsNote)"
    Pop $0
    nsDialogs::Show
  FunctionEnd

  Function shortcutsLeave
    ${NSD_GetState} $desktopBox $wantDesktop
    ${NSD_GetState} $menuBox $wantMenu
  FunctionEnd
!macroend

; On uninstall (not on update), removes the start with Windows entry.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "PopChat Overlay"
  ${endIf}
!macroend

; Language question. The answer is remembered, so updates and the uninstaller use it too.
!macro customHeader
  !define MUI_LANGDLL_WINDOWTITLE "PopChat Overlay"
  !define MUI_LANGDLL_INFO "Choose a language / Elige un idioma"
  !define MUI_LANGDLL_ALWAYSSHOW
  !define /redef MUI_LANGDLL_LANGUAGES_CP `"Español" "${LANG_SPANISHINTERNATIONAL}" "${LANG_SPANISHINTERNATIONAL_CP}" "English" "${LANG_ENGLISH}" "${LANG_ENGLISH_CP}"`
  !define MUI_LANGDLL_REGISTRY_ROOT "HKCU"
  !define MUI_LANGDLL_REGISTRY_KEY "${INSTALL_REGISTRY_KEY}"
  !define MUI_LANGDLL_REGISTRY_VALUENAME "Language"

  !ifndef BUILD_UNINSTALLER
    LangString folderText ${LANG_ENGLISH} "Choose where to install PopChat Overlay, or keep the folder shown. If the one you choose already has files, a folder for the program will be created inside it.$\r$\n“Program Files” and the Windows folder cannot be used: they need administrator rights."
    LangString folderText ${LANG_SPANISHINTERNATIONAL} "Elige dónde instalar PopChat Overlay o deja la carpeta que aparece. Si la que eliges ya tiene archivos, se creará dentro una carpeta para el programa.$\r$\nNo sirven «Archivos de programa» ni la carpeta de Windows: piden administrador."
    LangString finishTitle ${LANG_ENGLISH} "PopChat Overlay is installed"
    LangString finishTitle ${LANG_SPANISHINTERNATIONAL} "PopChat Overlay está instalado"
    LangString finishText ${LANG_ENGLISH} "It was installed in this folder:$\r$\n$INSTDIR$\r$\n$\r$\nYou can always open it with “${APP_EXECUTABLE_FILENAME}”, in that folder."
    LangString finishText ${LANG_SPANISHINTERNATIONAL} "Se instaló en esta carpeta:$\r$\n$INSTDIR$\r$\n$\r$\nSiempre puedes abrirlo con «${APP_EXECUTABLE_FILENAME}», en esa carpeta."
    LangString shortcutsTitle ${LANG_ENGLISH} "Shortcuts"
    LangString shortcutsTitle ${LANG_SPANISHINTERNATIONAL} "Accesos directos"
    LangString shortcutsSubtitle ${LANG_ENGLISH} "Choose where to add PopChat Overlay."
    LangString shortcutsSubtitle ${LANG_SPANISHINTERNATIONAL} "Elige dónde añadir PopChat Overlay."
    LangString shortcutsDesktop ${LANG_ENGLISH} "Add to the desktop"
    LangString shortcutsDesktop ${LANG_SPANISHINTERNATIONAL} "Añadir al escritorio"
    LangString shortcutsMenu ${LANG_ENGLISH} "Add to the Start menu"
    LangString shortcutsMenu ${LANG_SPANISHINTERNATIONAL} "Añadir al menú Inicio"
    LangString shortcutsNote ${LANG_ENGLISH} "You can also open the program from its folder, with “${APP_EXECUTABLE_FILENAME}”."
    LangString shortcutsNote ${LANG_SPANISHINTERNATIONAL} "También puedes abrir el programa desde su carpeta, con «${APP_EXECUTABLE_FILENAME}»."
  !endif
!macroend

; Leaves only the chosen shortcut: electron-builder may have created it or kept an old one.
!macro applyShortcut wanted link
  ${if} ${wanted} == ${BST_CHECKED}
    ${ifNot} ${FileExists} "${link}"
      CreateShortCut "${link}" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
      ClearErrors
      WinShell::SetLnkAUMI "${link}" "${APP_ID}"
    ${endIf}
  ${elseIf} ${FileExists} "${link}"
    WinShell::UninstShortcut "${link}"
    Delete "${link}"
  ${endIf}
!macroend

; Tells the program which language was chosen. Silent updates keep the one set in the program.
!macro customInstall
  WriteRegStr HKCU "${INSTALL_REGISTRY_KEY}" "Language" $LANGUAGE
  ; Empty when the page was not shown (updates): the shortcuts stay as they are.
  ${if} $wantDesktop != ""
    !insertmacro applyShortcut $wantDesktop "$newDesktopLink"
    !insertmacro applyShortcut $wantMenu "$newStartMenuLink"
    StrCpy $launchLink "$appExe"
  ${endIf}
  ${ifNot} ${Silent}
    StrCpy $1 "en"
    ${if} $LANGUAGE == ${LANG_SPANISHINTERNATIONAL}
      StrCpy $1 "es"
    ${endIf}
    CreateDirectory "$APPDATA\PopChat Overlay"
    FileOpen $0 "$APPDATA\PopChat Overlay\language.txt" w
    FileWrite $0 $1
    FileClose $0
  ${endIf}
!macroend

!macro customUnInit
  ReadRegStr $0 HKCU "${INSTALL_REGISTRY_KEY}" "Language"
  ${if} $0 != ""
    StrCpy $LANGUAGE $0
  ${endIf}
!macroend
