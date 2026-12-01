use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Instant;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "type", content = "details")]
pub enum AntivirusStatus {
    Pending,
    Scanning,
    Clean {
        scanner: String,
        scanned_at: String,
    },
    Infected {
        scanner: String,
        threat_name: String,
        scanned_at: String,
    },
    Error {
        message: String,
    },
    NotConfigured,
}

impl Default for AntivirusStatus {
    fn default() -> Self {
        AntivirusStatus::Pending
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AntivirusScannerInfo {
    pub name: String,
    pub path: PathBuf,
    pub version: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AntivirusScanResult {
    pub is_clean: bool,
    pub scanner_name: String,
    pub threat_name: Option<String>,
    pub message: String,
    pub duration_ms: u64,
}

/// Detects available local antivirus scanner (Windows Defender on Windows, ClamAV on Linux/macOS)
pub fn detect_available_scanner() -> Option<AntivirusScannerInfo> {
    #[cfg(target_os = "windows")]
    {
        // 1. Check Windows Defender platform directories
        let platform_dir = Path::new(r"C:\ProgramData\Microsoft\Windows Defender\Platform");
        if platform_dir.exists() {
            if let Ok(entries) = std::fs::read_dir(platform_dir) {
                let mut valid_exes = Vec::new();
                for entry in entries.flatten() {
                    let exe = entry.path().join("MpCmdRun.exe");
                    if exe.exists() {
                        valid_exes.push(exe);
                    }
                }
                // Sort descending to get the newest platform version
                valid_exes.sort();
                if let Some(latest) = valid_exes.pop() {
                    return Some(AntivirusScannerInfo {
                        name: "Windows Defender (MpCmdRun.exe)".to_string(),
                        path: latest,
                        version: Some("Antivirus Microsoft Defender".to_string()),
                    });
                }
            }
        }

        // 2. Check C:\Program Files\Windows Defender\MpCmdRun.exe
        let standard_dir = Path::new(r"C:\Program Files\Windows Defender\MpCmdRun.exe");
        if standard_dir.exists() {
            return Some(AntivirusScannerInfo {
                name: "Windows Defender (MpCmdRun.exe)".to_string(),
                path: standard_dir.to_path_buf(),
                version: Some("Antivirus Microsoft Defender".to_string()),
            });
        }

        // 3. Check system PATH
        let mut where_cmd = Command::new("where");
        where_cmd.arg("MpCmdRun.exe");
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            where_cmd.creation_flags(CREATE_NO_WINDOW);
        }
        if let Ok(output) = where_cmd.output() {
            if output.status.success() {
                if let Ok(paths_str) = String::from_utf8(output.stdout) {
                    if let Some(first_line) = paths_str.lines().next() {
                        let trimmed = first_line.trim();
                        if !trimmed.is_empty() {
                            return Some(AntivirusScannerInfo {
                                name: "Windows Defender (MpCmdRun.exe)".to_string(),
                                path: PathBuf::from(trimmed),
                                version: Some("Antivirus Microsoft Defender".to_string()),
                            });
                        }
                    }
                }
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(output) = Command::new("which").arg("clamscan").output() {
            if output.status.success() {
                if let Ok(path_str) = String::from_utf8(output.stdout) {
                    let trimmed = path_str.trim();
                    if !trimmed.is_empty() {
                        return Some(AntivirusScannerInfo {
                            name: "ClamAV (clamscan)".to_string(),
                            path: PathBuf::from(trimmed),
                            version: Some("ClamAV Open Source Antivirus".to_string()),
                        });
                    }
                }
            }
        }
    }

    None
}

/// Scans a single downloaded file using the local antivirus scanner
pub async fn scan_downloaded_file(file_path: &Path) -> Result<AntivirusScanResult, String> {
    if !file_path.exists() {
        return Err(format!("Le fichier à analyser n'existe pas : {}", file_path.display()));
    }

    let abs_path = file_path
        .canonicalize()
        .map_err(|e| format!("Impossible de résoudre le chemin absolu du fichier : {}", e))?;

    let scanner = detect_available_scanner()
        .ok_or_else(|| "Aucun scanner antivirus local disponible (Windows Defender introuvable)".to_string())?;

    let scanner_name = scanner.name.clone();
    let scanner_exe = scanner.path;
    let abs_path_str = abs_path.to_string_lossy().to_string();

    let start_time = Instant::now();

    // Run scanner in a background blocking task
    let scan_res = tokio::task::spawn_blocking(move || -> Result<AntivirusScanResult, String> {
        #[cfg(target_os = "windows")]
        {
            // Windows Defender syntax: MpCmdRun.exe -Scan -ScanType 3 -File "<path>"
            let mut defender_cmd = Command::new(&scanner_exe);
            defender_cmd.args(["-Scan", "-ScanType", "3", "-File", &abs_path_str]);
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x08000000;
                defender_cmd.creation_flags(CREATE_NO_WINDOW);
            }
            let output = defender_cmd
                .output()
                .map_err(|e| format!("Échec du lancement de Windows Defender ({}) : {}", scanner_exe.display(), e))?;

            let duration_ms = start_time.elapsed().as_millis() as u64;
            let stdout = String::from_utf8_lossy(&output.stdout);
            let stderr = String::from_utf8_lossy(&output.stderr);
            let combined = format!("{}\n{}", stdout, stderr);

            let exit_code = output.status.code().unwrap_or(-1);

            if exit_code == 0 {
                Ok(AntivirusScanResult {
                    is_clean: true,
                    scanner_name: scanner_name.clone(),
                    threat_name: None,
                    message: "Aucune menace détectée. Fichier certifié sain par Windows Defender.".to_string(),
                    duration_ms,
                })
            } else if exit_code == 2 {
                // Threat found by Windows Defender
                let mut threat_detected = "Menace détectée (Malware/Virus)".to_string();
                for line in combined.lines() {
                    if line.contains("Threat") || line.contains("threat") || line.contains("found") {
                        threat_detected = line.trim().to_string();
                        break;
                    }
                }
                Ok(AntivirusScanResult {
                    is_clean: false,
                    scanner_name: scanner_name.clone(),
                    threat_name: Some(threat_detected.clone()),
                    message: format!("Alerte sécurité : {}", threat_detected),
                    duration_ms,
                })
            } else {
                // Check if Defender completed clean without exit code 0
                if combined.contains("found no threats") || combined.contains("Scan finished") {
                    Ok(AntivirusScanResult {
                        is_clean: true,
                        scanner_name: scanner_name.clone(),
                        threat_name: None,
                        message: "Aucune menace détectée.".to_string(),
                        duration_ms,
                    })
                } else {
                    Err(format!("Erreur Windows Defender (Code {}) : {}", exit_code, combined.trim()))
                }
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            // ClamAV syntax: clamscan --no-summary "<path>"
            let output = Command::new(&scanner_exe)
                .arg(&abs_path_str)
                .output()
                .map_err(|e| format!("Échec du lancement de ClamAV : {}", e))?;

            let duration_ms = start_time.elapsed().as_millis() as u64;
            let stdout = String::from_utf8_lossy(&output.stdout);
            let exit_code = output.status.code().unwrap_or(-1);

            if exit_code == 0 {
                Ok(AntivirusScanResult {
                    is_clean: true,
                    scanner_name,
                    threat_name: None,
                    message: "Aucune menace détectée par ClamAV.".to_string(),
                    duration_ms,
                })
            } else if exit_code == 1 {
                Ok(AntivirusScanResult {
                    is_clean: false,
                    scanner_name,
                    threat_name: Some("Infection ClamAV détectée".to_string()),
                    message: format!("Menace détectée : {}", stdout.trim()),
                    duration_ms,
                })
            } else {
                Err(format!("Erreur scanner ClamAV (Code {}) : {}", exit_code, stdout.trim()))
            }
        }
    })
    .await
    .map_err(|e| format!("Erreur worker scan antivirus : {}", e))??;

    Ok(scan_res)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_scanner_detection() {
        let scanner = detect_available_scanner();
        #[cfg(target_os = "windows")]
        {
            assert!(scanner.is_some(), "Windows Defender devrait être détecté sur cet environnement Windows");
            let s = scanner.unwrap();
            assert!(s.path.exists());
            assert!(s.name.contains("Windows Defender"));
        }
    }

    #[tokio::test]
    async fn test_scan_existing_safe_file() {
        let cargo_toml = Path::new("Cargo.toml");
        if cargo_toml.exists() {
            let res = scan_downloaded_file(cargo_toml).await;
            if let Ok(scan) = res {
                assert!(scan.is_clean, "Cargo.toml ne devrait comporter aucune menace");
            }
        }
    }
}
