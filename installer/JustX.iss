#ifndef AppVersion
  #define AppVersion "1.0.19"
#endif

#define AppName "JustX"
#define AppPublisher "JustX contributors"
#define PublishDir "..\release\JustX-" + AppVersion

[Setup]
AppId={{B9757B4B-3863-4E2E-BB19-6AC521F1A61A}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL=https://github.com/luffy-ay/JustX
AppSupportURL=https://github.com/luffy-ay/JustX/issues
AppUpdatesURL=https://github.com/luffy-ay/JustX/releases
DefaultDirName={autopf}\JustX
DefaultGroupName=JustX
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\release
OutputBaseFilename=JustX-{#AppVersion}-Setup
SetupIconFile=..\XangetsuDesktop\Assets\justx.ico
UninstallDisplayIcon={app}\JustX.exe
CloseApplications=yes
RestartApplications=no
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: unchecked

[Files]
Source: "{#PublishDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\JustX"; Filename: "{app}\JustX.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\JustX"; Filename: "{app}\JustX.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\JustX.exe"; Description: "Launch JustX"; Flags: nowait postinstall skipifsilent
