# Tiny static web server for Starbloom (no install needed).
# Usage:  powershell -ExecutionPolicy Bypass -File serve.ps1 [-Port 8080]
param([int]$Port = 8080)
$root = $PSScriptRoot
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
$listener.Start()
# Find this PC's current address on the home network. Called on every request, so changing Wi-Fi just works.
function Get-LanIps {
  $out = @()
  foreach ($n in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ($n.OperationalStatus -ne 'Up' -or $n.NetworkInterfaceType -eq 'Loopback') { continue }
    $p = $n.GetIPProperties()
    $gw = @($p.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and $_.Address.ToString() -ne '0.0.0.0' })
    if (-not $gw.Count) { continue }
    foreach ($u in $p.UnicastAddresses) {
      $a = $u.Address
      if ($a.AddressFamily -eq 'InterNetwork' -and -not $a.ToString().StartsWith('169.254.')) { $out += $a.ToString() }
    }
  }
  return $out
}
function Get-LanJson { '{"port":' + $Port + ',"ips":[' + ((@(Get-LanIps) | ForEach-Object { '"' + $_ + '"' }) -join ',') + ']}' }
$lanIps = @(Get-LanIps)
Write-Host "Starbloom running at http://localhost:$Port/  (Ctrl+C to stop)"
foreach ($ip in $lanIps) { Write-Host "On your home Wi-Fi:   http://${ip}:$Port/" }
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.svg'='image/svg+xml'; '.json'='application/json'; '.ico'='image/x-icon'; '.mp3'='audio/mpeg' }
while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $client.ReceiveTimeout = 1500; $client.SendTimeout = 5000
    $stream = $client.GetStream()
    $reader = [System.IO.StreamReader]::new($stream)
    $line = $reader.ReadLine()
    while (($h = $reader.ReadLine()) -ne $null -and $h -ne '') { }
    $path = '/'
    if ($line -match '^[A-Z]+ ([^ ]+)') { $path = $matches[1] }
    $path = [Uri]::UnescapeDataString(($path -split '\?')[0])
    if ($path -eq '/') { $path = '/index.html' }
    if ($path -eq '/lan.json') {
      $bytes = [System.Text.Encoding]::UTF8.GetBytes((Get-LanJson))
      $hb = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 200 OK`r`nContent-Type: application/json`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n")
      $stream.Write($hb, 0, $hb.Length); $stream.Write($bytes, 0, $bytes.Length); $stream.Flush()
      continue
    }
    $file =[System.IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
    if ($file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
      $bytes = [System.IO.File]::ReadAllBytes($file)
      $ct = $types[[System.IO.Path]::GetExtension($file).ToLower()]; if (-not $ct) { $ct = 'application/octet-stream' }
      $hdr = "HTTP/1.1 200 OK`r`nContent-Type: $ct`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
    } else {
      $bytes = [System.Text.Encoding]::UTF8.GetBytes('Not found')
      $hdr = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`n`r`n"
    }
    $hb = [System.Text.Encoding]::ASCII.GetBytes($hdr)
    $stream.Write($hb, 0, $hb.Length); $stream.Write($bytes, 0, $bytes.Length); $stream.Flush()
  } catch { } finally { $client.Close() }
}
