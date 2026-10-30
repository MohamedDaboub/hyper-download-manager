use std::path::Path;
use std::process::Command;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RcloneStatus {
    pub is_available: bool,
    pub version: String,
    pub remotes: Vec<String>,
}

/// Checks if rclone executable is accessible and returns its version
pub fn check_rclone_version(custom_path: Option<&str>) -> Result<String, String> {
    let bin = custom_path.unwrap_or("rclone");
    let output = Command::new(bin)
        .arg("version")
        .output()
        .map_err(|e| format!("rclone non trouvé ou impossible à exécuter ({})", e))?;

    if output.status.success() {
        let text = String::from_utf8_lossy(&output.stdout);
        let first_line = text.lines().next().unwrap_or("rclone").trim();
        Ok(first_line.to_string())
    } else {
        Err(format!("Code d'erreur rclone: {:?}", output.status.code()))
    }
}

/// Lists all configured remotes in rclone
pub fn list_rclone_remotes(custom_path: Option<&str>) -> Result<Vec<String>, String> {
    let bin = custom_path.unwrap_or("rclone");
    let output = Command::new(bin)
        .arg("listremotes")
        .output()
        .map_err(|e| format!("Impossible de lister les remotes rclone ({})", e))?;

    if output.status.success() {
        let text = String::from_utf8_lossy(&output.stdout);
        let remotes = text
            .lines()
            .map(|l| l.trim().to_string())
            .filter(|l| !l.is_empty())
            .collect();
        Ok(remotes)
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

/// Uploads a completed downloaded file to an rclone remote target
pub fn upload_file_to_rclone(
    file_path: &Path,
    remote_target: &str, // e.g. "gdrive:Backups/Downloads"
    delete_source: bool,
    custom_path: Option<&str>,
) -> Result<String, String> {
    if !file_path.exists() {
        return Err("Le fichier source local n'existe pas".to_string());
    }

    let bin = custom_path.unwrap_or("rclone");
    let subcmd = if delete_source { "moveto" } else { "copyto" };

    let file_name = file_path
        .file_name()
        .and_then(|f| f.to_str())
        .unwrap_or("fichier");

    let dest = if remote_target.ends_with(':') || remote_target.ends_with('/') {
        format!("{}{}", remote_target, file_name)
    } else {
        format!("{}/{}", remote_target, file_name)
    };

    let output = Command::new(bin)
        .args(&[subcmd, &file_path.to_string_lossy(), &dest, "--stats-one-line", "-v"])
        .output()
        .map_err(|e| format!("Échec d'exécution rclone ({})", e))?;

    if output.status.success() {
        Ok(format!("Fichier synchronisé vers {}", dest))
    } else {
        let err = String::from_utf8_lossy(&output.stderr);
        Err(format!("Erreur rclone: {}", err.trim()))
    }
}

/// Aggregated report of rclone setup on host system
pub fn get_rclone_status(custom_path: Option<&str>) -> RcloneStatus {
    match check_rclone_version(custom_path) {
        Ok(ver) => {
            let remotes = list_rclone_remotes(custom_path).unwrap_or_default();
            RcloneStatus {
                is_available: true,
                version: ver,
                remotes,
            }
        }
        Err(_) => RcloneStatus {
            is_available: false,
            version: String::new(),
            remotes: Vec::new(),
        },
    }
}

#[cfg(test)]
pub mod tests {
    use super::*;

    #[test]
    fn test_rclone_dest_formatting() {
        let p = Path::new("C:\\Users\\test\\archive.zip");
        let remote1 = "gdrive:Backups/";
        let dest1 = format!("{}{}", remote1, p.file_name().unwrap().to_str().unwrap());
        assert_eq!(dest1, "gdrive:Backups/archive.zip");
    }
}
