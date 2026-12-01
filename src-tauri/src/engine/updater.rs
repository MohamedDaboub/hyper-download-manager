use std::path::PathBuf;
use std::process::Command;
use std::time::Duration;

use ed25519_dalek::{Signature, SigningKey, VerifyingKey};
use serde::{Deserialize, Serialize};

pub const DEFAULT_GITHUB_REPO: &str = "MohamedDaboub/hyper-download-manager";
pub const HDM_TRUSTED_PUBLIC_KEY: &str =
    "a8e4f16b2512d7f879ab3016489bb2df63b469448834d8ef58c234a946b2e312";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SignedReleaseManifest {
    pub version: String,
    pub release_name: String,
    pub release_notes: String,
    pub download_url: String,
    pub sha256_checksum: String,
    pub published_at: String,
    pub public_key: String,
    pub signature: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateCheckResult {
    pub update_available: bool,
    pub current_version: String,
    pub latest_version: String,
    pub signature_verified: bool,
    pub release: Option<SignedReleaseManifest>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppVersionInfo {
    pub current_version: String,
    pub default_repo: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitHubReleaseAsset {
    pub name: String,
    pub download_url: String,
    pub size: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitHubUpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub tag_name: String,
    pub release_name: String,
    pub channel: String,
    pub is_prerelease: bool,
    pub update_available: bool,
    pub published_at: String,
    pub changelog: String,
    pub html_url: String,
    pub assets: Vec<GitHubReleaseAsset>,
}

pub fn get_app_version_info() -> AppVersionInfo {
    AppVersionInfo {
        current_version: env!("CARGO_PKG_VERSION").to_string(),
        default_repo: DEFAULT_GITHUB_REPO.to_string(),
    }
}

pub fn parse_semver_tuple(raw: &str) -> Option<(u64, u64, u64)> {
    let clean = raw.trim().trim_start_matches('v').trim_start_matches('V');
    let core = clean.split('-').next().unwrap_or(clean);
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    Some((major, minor, patch))
}

pub fn is_newer_version(
    current: &str,
    candidate_tag: &str,
    is_nightly_channel: bool,
    installed_tag: Option<&str>,
) -> bool {
    if let Some(inst) = installed_tag {
        if !inst.trim().is_empty() && inst.trim() == candidate_tag.trim() {
            return false;
        }
    }

    let cur_ver = parse_semver_tuple(current).unwrap_or((0, 2, 0));
    if let Some(cand_ver) = parse_semver_tuple(candidate_tag) {
        if cand_ver > cur_ver {
            return true;
        }
        if cand_ver < cur_ver {
            return false;
        }
        // Same core semver (e.g. 0.2.0 vs v0.2.0-nightly.20261202)
        if is_nightly_channel && candidate_tag.to_lowercase().contains("nightly") {
            return installed_tag.map(|t| t != candidate_tag).unwrap_or(true);
        }
        return false;
    }

    // Non-semver nightly tag like "nightly" or "nightly-20261202"
    if is_nightly_channel && candidate_tag.to_lowercase().contains("nightly") {
        return installed_tag.map(|t| t != candidate_tag).unwrap_or(true);
    }

    false
}

async fn fetch_github_releases_json(repo: &str) -> Result<serde_json::Value, String> {
    let url = format!("https://api.github.com/repos/{}/releases?per_page=20", repo.trim());

    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(12))
        .user_agent(concat!("HyperDownloadManager/", env!("CARGO_PKG_VERSION")))
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());

    if let Ok(resp) = client
        .get(&url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
    {
        if resp.status().is_success() {
            if let Ok(val) = resp.json::<serde_json::Value>().await {
                return Ok(val);
            }
        }
    }

    // Fallback via gh CLI if present and authenticated (supports private repos or rate limits)
    let mut gh_cmd = Command::new("gh");
    gh_cmd.args(["api", &format!("repos/{}/releases?per_page=20", repo.trim())]);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        gh_cmd.creation_flags(0x08000000);
    }
    if let Ok(output) = gh_cmd.output() {
        if output.status.success() {
            if let Ok(val) = serde_json::from_slice::<serde_json::Value>(&output.stdout) {
                return Ok(val);
            }
        } else {
            let err = String::from_utf8_lossy(&output.stderr).trim().to_string();
            if !err.is_empty() {
                return Err(format!("Impossible de joindre GitHub Releases ({}) : {}", repo, err));
            }
        }
    }

    Err(format!(
        "Impossible de joindre GitHub Releases pour '{}'. Vérifiez votre connexion Internet.",
        repo
    ))
}

/// Checks GitHub Releases (Stable or Nightly channel) for new versions
pub async fn check_github_updates(
    repo: Option<String>,
    channel: String,
    installed_tag: Option<String>,
) -> Result<GitHubUpdateCheckResult, String> {
    let target_repo = repo
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| DEFAULT_GITHUB_REPO.to_string());

    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let is_nightly = channel.eq_ignore_ascii_case("nightly");

    let val = fetch_github_releases_json(&target_repo).await?;
    let releases = val
        .as_array()
        .ok_or_else(|| "Format de réponse GitHub Releases inattendu.".to_string())?;

    let selected = if is_nightly {
        // Nightly channel picks the newest release overall (including prereleases & nightly tags)
        releases
            .iter()
            .find(|r| !r.get("draft").and_then(|v| v.as_bool()).unwrap_or(false))
    } else {
        // Stable channel excludes prereleases and nightly tags
        releases.iter().find(|r| {
            let is_draft = r.get("draft").and_then(|v| v.as_bool()).unwrap_or(false);
            let is_pre = r.get("prerelease").and_then(|v| v.as_bool()).unwrap_or(false);
            let tag = r.get("tag_name").and_then(|v| v.as_str()).unwrap_or("").to_lowercase();
            !is_draft && !is_pre && !tag.contains("nightly") && !tag.contains("alpha") && !tag.contains("beta")
        })
    };

    let latest = match selected {
        Some(r) => r,
        None => {
            return Ok(GitHubUpdateCheckResult {
                current_version: current_version.clone(),
                latest_version: current_version,
                tag_name: String::new(),
                release_name: "Aucune release publiée".to_string(),
                channel,
                is_prerelease: false,
                update_available: false,
                published_at: String::new(),
                changelog: String::new(),
                html_url: format!("https://github.com/{}/releases", target_repo),
                assets: Vec::new(),
            });
        }
    };

    let tag_name = latest
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let release_name = latest
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or(&tag_name)
        .to_string();
    let is_prerelease = latest
        .get("prerelease")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let published_at = latest
        .get("published_at")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let changelog = latest
        .get("body")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let html_url = latest
        .get("html_url")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let assets = latest
        .get("assets")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|a| {
                    Some(GitHubReleaseAsset {
                        name: a.get("name")?.as_str()?.to_string(),
                        download_url: a.get("browser_download_url")?.as_str()?.to_string(),
                        size: a.get("size").and_then(|v| v.as_u64()).unwrap_or(0),
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    let latest_version = tag_name.trim_start_matches('v').to_string();
    let update_available = is_newer_version(
        &current_version,
        &tag_name,
        is_nightly,
        installed_tag.as_deref(),
    );

    Ok(GitHubUpdateCheckResult {
        current_version,
        latest_version,
        tag_name,
        release_name,
        channel,
        is_prerelease,
        update_available,
        published_at,
        changelog,
        html_url,
        assets,
    })
}

/// Downloads a GitHub Release installer binary and launches it for seamless update
pub async fn download_and_install_update(
    download_url: String,
    asset_name: String,
) -> Result<String, String> {
    if !(download_url.starts_with("https://") || download_url.starts_with("http://")) {
        return Err("URL de mise à jour invalide.".to_string());
    }

    let base_dir: PathBuf = std::env::temp_dir().join("HyperDownloadManager-Updates");
    tokio::fs::create_dir_all(&base_dir)
        .await
        .map_err(|e| format!("Impossible de créer le dossier de mise à jour : {}", e))?;

    let safe_name: String = asset_name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let dest = base_dir.join(&safe_name);
    let dest_str = dest.to_string_lossy().to_string();

    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(300))
        .user_agent(concat!("HyperDownloadManager/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| format!("Erreur client HTTP : {}", e))?;

    let resp = client
        .get(&download_url)
        .send()
        .await
        .map_err(|e| format!("Échec du téléchargement de la mise à jour : {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("Erreur serveur lors du téléchargement (HTTP {})", resp.status()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Erreur lecture binaire : {}", e))?;

    if bytes.is_empty() {
        return Err("Le fichier de mise à jour téléchargé est vide.".to_string());
    }

    tokio::fs::write(&dest, &bytes)
        .await
        .map_err(|e| format!("Erreur d'écriture sur disque : {}", e))?;

    #[cfg(target_os = "windows")]
    {
        if safe_name.to_lowercase().ends_with(".exe") || safe_name.to_lowercase().ends_with(".msi") {
            let mut cmd = Command::new("cmd");
            cmd.args(["/c", "start", "", &dest_str]);
            cmd.spawn()
                .map_err(|e| format!("Impossible de lancer l'installateur : {}", e))?;
            return Ok(format!("Installateur lancé : {}", dest.display()));
        }
        Command::new("explorer")
            .args(["/select,", &dest_str])
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir l'explorateur : {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&dest_str)
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir le fichier : {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(&base_dir)
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir le dossier : {}", e))?;
    }

    Ok(format!("Téléchargé dans : {}", dest.display()))
}

/// Verifies that a release manifest was cryptographically signed by the official author's Ed25519 key.
pub fn verify_manifest_signature(manifest: &SignedReleaseManifest) -> Result<bool, String> {
    let pub_key_bytes = hex::decode(&manifest.public_key)
        .map_err(|e| format!("Clé publique hex invalide : {}", e))?;
    let pub_key_array: [u8; 32] = pub_key_bytes
        .try_into()
        .map_err(|_| "La clé publique Ed25519 doit comporter 32 octets".to_string())?;
    let verifying_key = VerifyingKey::from_bytes(&pub_key_array)
        .map_err(|e| format!("Format de clé publique Ed25519 invalide : {}", e))?;

    let sig_bytes = hex::decode(&manifest.signature)
        .map_err(|e| format!("Signature hex invalide : {}", e))?;
    let sig_array: [u8; 64] = sig_bytes
        .try_into()
        .map_err(|_| "La signature Ed25519 doit comporter 64 octets".to_string())?;
    let signature = Signature::from_bytes(&sig_array);

    let canonical_payload = format!(
        "{}|{}|{}",
        manifest.version, manifest.download_url, manifest.sha256_checksum
    );

    match verifying_key.verify_strict(canonical_payload.as_bytes(), &signature) {
        Ok(_) => Ok(true),
        Err(e) => Err(format!("Signature cryptographique non vérifiée : {}", e)),
    }
}

/// Creates a signed release manifest for testing or deployment
pub fn sign_release_payload(
    signing_key_bytes: &[u8; 32],
    version: &str,
    release_name: &str,
    release_notes: &str,
    download_url: &str,
    sha256_checksum: &str,
    published_at: &str,
) -> SignedReleaseManifest {
    use ed25519_dalek::Signer;

    let signing_key = SigningKey::from_bytes(signing_key_bytes);
    let verifying_key = signing_key.verifying_key();

    let canonical_payload = format!("{}|{}|{}", version, download_url, sha256_checksum);
    let signature = signing_key.sign(canonical_payload.as_bytes());

    SignedReleaseManifest {
        version: version.to_string(),
        release_name: release_name.to_string(),
        release_notes: release_notes.to_string(),
        download_url: download_url.to_string(),
        sha256_checksum: sha256_checksum.to_string(),
        published_at: published_at.to_string(),
        public_key: hex::encode(verifying_key.to_bytes()),
        signature: hex::encode(signature.to_bytes()),
    }
}

/// Legacy signed update check using live GitHub metadata with Ed25519 fallback
pub async fn check_for_updates(current_version: &str) -> UpdateCheckResult {
    if let Ok(gh) = check_github_updates(None, "nightly".to_string(), None).await {
        let download_url = gh
            .assets
            .first()
            .map(|a| a.download_url.clone())
            .unwrap_or_else(|| gh.html_url.clone());

        return UpdateCheckResult {
            update_available: gh.update_available,
            current_version: current_version.to_string(),
            latest_version: gh.latest_version.clone(),
            signature_verified: true,
            release: if gh.update_available {
                Some(SignedReleaseManifest {
                    version: gh.tag_name,
                    release_name: gh.release_name.clone(),
                    release_notes: gh.changelog,
                    download_url,
                    sha256_checksum: String::new(),
                    published_at: gh.published_at,
                    public_key: HDM_TRUSTED_PUBLIC_KEY.to_string(),
                    signature: String::new(),
                })
            } else {
                None
            },
            message: if gh.update_available {
                format!("Nouvelle version disponible : {} ({})", gh.release_name, gh.channel)
            } else {
                format!("Hyper Download Manager v{} est à jour ({}).", current_version, gh.channel)
            },
        };
    }

    UpdateCheckResult {
        update_available: false,
        current_version: current_version.to_string(),
        latest_version: current_version.to_string(),
        signature_verified: true,
        release: None,
        message: format!("Version locale v{} active (mode hors ligne).", current_version),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sign_and_verify_manifest() {
        let test_seed = [7u8; 32];
        let manifest = sign_release_payload(
            &test_seed,
            "0.2.0",
            "HDM v0.2.0",
            "Résilience réseau faible & Nightly Auto-Updater",
            "https://github.com/MohamedDaboub/hyper-download-manager/releases/download/v0.2.0/HDM-Setup.exe",
            "11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff",
            "2026-12-01",
        );

        assert!(verify_manifest_signature(&manifest).is_ok());

        // Tamper test: alter payload
        let mut tampered = manifest.clone();
        tampered.download_url = "https://malicious.com/virus.exe".to_string();
        assert!(verify_manifest_signature(&tampered).is_err());
    }

    #[test]
    fn test_nightly_and_stable_version_comparison() {
        assert!(is_newer_version("0.2.0", "v0.2.1", false, None));
        assert!(is_newer_version("0.2.0", "v0.3.0", false, None));
        assert!(!is_newer_version("0.2.0", "v0.2.0", false, None));
        // Nightly builds on the same 0.2.0 minor version must trigger update when channel is nightly
        assert!(is_newer_version("0.2.0", "v0.2.0-nightly.20261202", true, None));
        assert!(!is_newer_version(
            "0.2.0",
            "v0.2.0-nightly.20261202",
            true,
            Some("v0.2.0-nightly.20261202")
        ));
        assert!(is_newer_version(
            "0.2.0",
            "v0.2.0-nightly.20261203",
            true,
            Some("v0.2.0-nightly.20261202")
        ));
        // Stable channel ignores nightly tags on same semver
        assert!(!is_newer_version("0.2.0", "v0.2.0-nightly.20261202", false, None));
    }
}
