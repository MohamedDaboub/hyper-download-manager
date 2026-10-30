use serde::{Deserialize, Serialize};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum HdmCommand {
    Add {
        url: String,
        streams: Option<usize>,
        expected_sha256: Option<String>,
        file_name: Option<String>,
        dest_dir: Option<String>,
        auto_start: bool,
    },
    Resume {
        id: String,
    },
    Pause {
        id: String,
    },
    Unknown {
        raw: String,
    },
}

/// Parses a deep-link URL like:
/// hdm://add?url=https%3A%2F%2Fexample.com%2Fbig.iso&streams=16&sha256=abcdef...
pub fn parse_hdm_url(raw_url: &str) -> Result<HdmCommand, String> {
    let parsed = Url::parse(raw_url).map_err(|e| format!("URL hdm:// invalide: {}", e))?;
    if parsed.scheme().to_lowercase() != "hdm" {
        return Err("Protocole hdm:// requis".to_string());
    }

    let action = parsed.host_str().unwrap_or(parsed.path()).trim_start_matches('/');

    match action {
        "add" => {
            let mut target_url = None;
            let mut streams = None;
            let mut sha256 = None;
            let mut file_name = None;
            let mut dest_dir = None;
            let mut auto_start = true;

            for (k, v) in parsed.query_pairs() {
                match k.as_ref() {
                    "url" => target_url = Some(v.to_string()),
                    "streams" => streams = v.parse::<usize>().ok(),
                    "sha256" | "checksum" => sha256 = Some(v.to_string()),
                    "name" | "filename" => file_name = Some(v.to_string()),
                    "dest" | "dir" => dest_dir = Some(v.to_string()),
                    "autostart" => auto_start = v == "1" || v == "true",
                    _ => {}
                }
            }

            let url = target_url.ok_or("Paramètre 'url' manquant dans la commande hdm://add")?;

            Ok(HdmCommand::Add {
                url,
                streams,
                expected_sha256: sha256,
                file_name,
                dest_dir,
                auto_start,
            })
        }
        "resume" => {
            let mut id = None;
            for (k, v) in parsed.query_pairs() {
                if k == "id" {
                    id = Some(v.to_string());
                }
            }
            let id = id.ok_or("Paramètre 'id' manquant dans hdm://resume")?;
            Ok(HdmCommand::Resume { id })
        }
        "pause" => {
            let mut id = None;
            for (k, v) in parsed.query_pairs() {
                if k == "id" {
                    id = Some(v.to_string());
                }
            }
            let id = id.ok_or("Paramètre 'id' manquant dans hdm://pause")?;
            Ok(HdmCommand::Pause { id })
        }
        other => Ok(HdmCommand::Unknown {
            raw: other.to_string(),
        }),
    }
}

/// Registers the hdm:// custom URL protocol in the current user's Windows registry
#[cfg(target_os = "windows")]
pub fn register_hdm_windows_protocol(exe_path: Option<&std::path::Path>) -> Result<(), String> {
    use std::process::Command;

    let path = if let Some(p) = exe_path {
        p.to_path_buf()
    } else {
        std::env::current_exe().map_err(|e| format!("Impossible de déterminer l'exécutable: {}", e))?
    };

    let exe_str = path.to_string_lossy().to_string();
    let cmd_str = format!("\"{}\" \"%1\"", exe_str);

    // Write registry keys under HKCU\Software\Classes\hdm
    let reg_add_base = format!("reg add \"HKCU\\Software\\Classes\\hdm\" /ve /d \"URL:Hyper Download Manager Protocol\" /f");
    let reg_add_proto = format!("reg add \"HKCU\\Software\\Classes\\hdm\" /v \"URL Protocol\" /d \"\" /f");
    let reg_add_icon = format!("reg add \"HKCU\\Software\\Classes\\hdm\\DefaultIcon\" /ve /d \"\\\"{}\\\",0\" /f", exe_str);
    let reg_add_open = format!("reg add \"HKCU\\Software\\Classes\\hdm\\shell\\open\\command\" /ve /d \"{}\" /f", cmd_str.replace('"', "\\\""));

    let script = format!("{}\n{}\n{}\n{}\n", reg_add_base, reg_add_proto, reg_add_icon, reg_add_open);

    let output = Command::new("powershell")
        .args(&["-NoProfile", "-Command", &script])
        .output()
        .map_err(|e| format!("Erreur exécution enregistrement registre: {}", e))?;

    if output.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

#[cfg(not(target_os = "windows"))]
pub fn register_hdm_windows_protocol(_exe_path: Option<&std::path::Path>) -> Result<(), String> {
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_hdm_add_command() {
        let raw = "hdm://add?url=https%3A%2F%2Freleases.ubuntu.com%2Fubuntu.iso&streams=16&sha256=1234abcd&name=ubuntu-24.04.iso";
        let cmd = parse_hdm_url(raw).unwrap();

        match cmd {
            HdmCommand::Add {
                url,
                streams,
                expected_sha256,
                file_name,
                dest_dir,
                auto_start,
            } => {
                assert_eq!(url, "https://releases.ubuntu.com/ubuntu.iso");
                assert_eq!(streams, Some(16));
                assert_eq!(expected_sha256.as_deref(), Some("1234abcd"));
                assert_eq!(file_name.as_deref(), Some("ubuntu-24.04.iso"));
                assert_eq!(dest_dir, None);
                assert!(auto_start);
            }
            _ => panic!("Attendu HdmCommand::Add"),
        }
    }

    #[test]
    fn test_parse_hdm_resume_and_pause() {
        let resume_cmd = parse_hdm_url("hdm://resume?id=task_123").unwrap();
        assert_eq!(resume_cmd, HdmCommand::Resume { id: "task_123".to_string() });

        let pause_cmd = parse_hdm_url("hdm://pause?id=task_456").unwrap();
        assert_eq!(pause_cmd, HdmCommand::Pause { id: "task_456".to_string() });
    }
}
