; The default uninstaller removes only the folders named after the bundle identifier, but Reelcrest keeps
; its data in folders named "Reelcrest". With "Delete the application data" ticked, remove those too.
; $LOCALAPPDATA\Reelcrest is also the installation folder: only the data folders inside it are listed.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    SetShellVarContext current
    RMDir /r "$APPDATA\Reelcrest"
    RMDir /r "$LOCALAPPDATA\Reelcrest\bin"
    RMDir /r "$LOCALAPPDATA\Reelcrest\logs"
    RMDir /r "$LOCALAPPDATA\Reelcrest\temp"
    RMDir /r "$LOCALAPPDATA\Reelcrest\webview-auth"
    RMDir /r "$LOCALAPPDATA\Reelcrest\webview-capture"
    ; The browser processes of the app's windows can hold their profile for a moment after it closes.
    ${If} ${FileExists} "$LOCALAPPDATA\Reelcrest\webview-auth\*.*"
    ${OrIf} ${FileExists} "$LOCALAPPDATA\Reelcrest\webview-capture\*.*"
      Sleep 2000
      RMDir /r "$LOCALAPPDATA\Reelcrest\webview-auth"
      RMDir /r "$LOCALAPPDATA\Reelcrest\webview-capture"
    ${EndIf}
    RMDir "$LOCALAPPDATA\Reelcrest"
  ${EndIf}
!macroend
