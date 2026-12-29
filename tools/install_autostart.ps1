# =========================================================
#  PCL-JE 文档同步：注册 / 卸载开机自启（任务计划程序）
#  用法：
#    powershell -ExecutionPolicy Bypass -File tools\install_autostart.ps1            # 注册并立即启动
#    powershell -ExecutionPolicy Bypass -File tools\install_autostart.ps1 -Uninstall # 卸载
#    powershell -ExecutionPolicy Bypass -File tools\install_autostart.ps1 -NoStart   # 只注册不启动
# =========================================================
param(
  [switch]$Uninstall,
  [switch]$NoStart
)

$ErrorActionPreference = 'Stop'
$TaskName = 'PCL-JE-Docs-Sync'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$WatchScript = Join-Path $ScriptDir 'watch_docs.py'
$LinkName = 'PCL-JE-Docs-Sync.lnk'

function Get-PythonwPath {
  $cmd = Get-Command pythonw.exe -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $py = Get-Command python.exe -ErrorAction SilentlyContinue
  if ($py) {
    $candidate = Join-Path (Split-Path -Parent $py.Source) 'pythonw.exe'
    if (Test-Path $candidate) { return $candidate }
    return $py.Source
  }
  throw '未找到 python / pythonw，请先安装 Python 并加入 PATH'
}

function Remove-StartupShortcut {
  $startup = [Environment]::GetFolderPath('Startup')
  $lnkPath = Join-Path $startup $LinkName
  if (Test-Path $lnkPath) {
    Remove-Item $lnkPath -Force
    Write-Host "已删除启动文件夹快捷方式：$lnkPath"
  }
}

if ($Uninstall) {
  try {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction Stop
    Write-Host "已卸载计划任务：$TaskName"
  } catch {
    Write-Host "未找到计划任务或卸载失败：$($_.Exception.Message)"
  }
  try { schtasks /Delete /TN $TaskName /F 2>$null | Out-Null } catch {}
  Remove-StartupShortcut
  Get-Process pythonw -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -and $_.CommandLine -like '*watch_docs.py*'
  } | ForEach-Object { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
  exit 0
}

if (-not (Test-Path $WatchScript)) { throw "找不到监视脚本：$WatchScript" }
$pythonw = Get-PythonwPath
Write-Host "使用解释器：$pythonw"
Write-Host "监视脚本：$WatchScript"

$registered = $false
try {
  $action = New-ScheduledTaskAction -Execute $pythonw -Argument ('"' + $WatchScript + '"') -WorkingDirectory $ScriptDir
  $trigger = New-ScheduledTaskTrigger -AtLogOn -User ($env:USERDOMAIN + '\' + $env:USERNAME)
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Description 'PCL-JE doc 目录变动时自动同步文档到网站并推送到 GitHub Pages' -Force | Out-Null
  $registered = $true
  Write-Host "已注册计划任务：$TaskName（登录时启动）"
} catch {
  Write-Host "计划任务注册失败：$($_.Exception.Message)" -ForegroundColor Yellow
}

if (-not $registered) {
  try {
    $tr = '"' + $pythonw + '" "' + $WatchScript + '"'
    schtasks /Create /TN $TaskName /SC ONLOGON /TR $tr /F | Out-Null
    if ($LASTEXITCODE -eq 0) {
      $registered = $true
      Write-Host "已通过 schtasks 注册计划任务：$TaskName"
    }
  } catch {
    Write-Host "schtasks 注册失败：$($_.Exception.Message)" -ForegroundColor Yellow
  }
}

if (-not $registered) {
  $startup = [Environment]::GetFolderPath('Startup')
  $ws = New-Object -ComObject WScript.Shell
  $lnk = $ws.CreateShortcut((Join-Path $startup $LinkName))
  $lnk.TargetPath = $pythonw
  $lnk.Arguments = '"' + $WatchScript + '"'
  $lnk.WorkingDirectory = $ScriptDir
  $lnk.WindowStyle = 7
  $lnk.Description = 'PCL-JE doc auto sync'
  $lnk.Save()
  Write-Host "已创建启动文件夹快捷方式：$(Join-Path $startup $LinkName)"
}

if (-not $NoStart) {
  Start-Process -FilePath $pythonw -ArgumentList ('"' + $WatchScript + '"') -WorkingDirectory $ScriptDir -WindowStyle Hidden
  Write-Host "已在后台启动监视器"
}
