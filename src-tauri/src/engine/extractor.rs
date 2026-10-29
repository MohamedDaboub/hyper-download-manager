use flate2::read::GzDecoder;
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ArchiveFormat {
    Zip,
    TarGz,
    Tar,
    SevenZip,
    Rar,
    Iso,
    MultiPartRar,
    MultiPart7z,
    MultiPartZip,
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArchiveInspection {
    pub format: ArchiveFormat,
    pub format_name: String,
    pub is_archive: bool,
    pub is_multi_part: bool,
    pub part_index: Option<usize>,
    pub total_parts: Option<usize>,
    pub all_parts_present: bool,
    pub found_parts: Vec<String>,
    pub missing_parts: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtractionResult {
    pub success: bool,
    pub extracted_files_count: usize,
    pub total_uncompressed_bytes: u64,
    pub destination_dir: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArchiveToolInfo {
    pub name: String,
    pub exe_path: PathBuf,
}

/// Detects available external archive extraction utilities (7-Zip or WinRAR)
pub fn detect_archive_utility() -> Option<ArchiveToolInfo> {
    #[cfg(target_os = "windows")]
    {
        // 1. Check system PATH for 7z.exe
        if let Ok(output) = Command::new("where").arg("7z.exe").output() {
            if output.status.success() {
                if let Ok(paths_str) = String::from_utf8(output.stdout) {
                    if let Some(first_line) = paths_str.lines().next() {
                        let trimmed = first_line.trim();
                        if !trimmed.is_empty() {
                            return Some(ArchiveToolInfo {
                                name: "7-Zip CLI (7z.exe)".to_string(),
                                exe_path: PathBuf::from(trimmed),
                            });
                        }
                    }
                }
            }
        }

        // 2. Standard 7-Zip installation paths
        let standard_7z_paths = [
            r"C:\Program Files\7-Zip\7z.exe",
            r"C:\Program Files (x86)\7-Zip\7z.exe",
        ];
        for p in &standard_7z_paths {
            let path = Path::new(p);
            if path.exists() {
                return Some(ArchiveToolInfo {
                    name: "7-Zip (7z.exe)".to_string(),
                    exe_path: path.to_path_buf(),
                });
            }
        }

        // 3. WinRAR UnRAR.exe
        let winrar_paths = [
            r"C:\Program Files\WinRAR\UnRAR.exe",
            r"C:\Program Files\WinRAR\WinRAR.exe",
            r"C:\Program Files (x86)\WinRAR\UnRAR.exe",
        ];
        for p in &winrar_paths {
            let path = Path::new(p);
            if path.exists() {
                return Some(ArchiveToolInfo {
                    name: "WinRAR UnRAR (UnRAR.exe)".to_string(),
                    exe_path: path.to_path_buf(),
                });
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        for cmd in &["7z", "7za", "unrar", "tar"] {
            if let Ok(output) = Command::new("which").arg(cmd).output() {
                if output.status.success() {
                    if let Ok(path_str) = String::from_utf8(output.stdout) {
                        let trimmed = path_str.trim();
                        if !trimmed.is_empty() {
                            return Some(ArchiveToolInfo {
                                name: format!("Utilitaire système ({})", cmd),
                                exe_path: PathBuf::from(trimmed),
                            });
                        }
                    }
                }
            }
        }
    }

    None
}

/// Identifies whether a file is an archive and detects multi-part sequence
pub fn inspect_archive(file_path: &Path) -> ArchiveInspection {
    let file_name = file_path
        .file_name()
        .map(|f| f.to_string_lossy().to_string())
        .unwrap_or_default();

    let lower = file_name.to_lowercase();

    // Check multi-part patterns
    // Case 1: .part01.rar, .part1.rar
    if lower.contains(".part") && lower.ends_with(".rar") {
        let (found, missing, current_idx, total_count) = scan_multipart_rar(file_path, &file_name);
        return ArchiveInspection {
            format: ArchiveFormat::MultiPartRar,
            format_name: "Archive RAR Multi-parties".to_string(),
            is_archive: true,
            is_multi_part: true,
            part_index: current_idx,
            total_parts: total_count,
            all_parts_present: missing.is_empty(),
            found_parts: found,
            missing_parts: missing,
        };
    }

    // Case 2: .7z.001, .001
    if lower.ends_with(".001") || (lower.contains(".7z.") && lower.split('.').last().map_or(false, |ext| ext.chars().all(|c| c.is_ascii_digit()))) {
        let (found, missing, current_idx, total_count) = scan_multipart_numbered(file_path, &file_name);
        return ArchiveInspection {
            format: ArchiveFormat::MultiPart7z,
            format_name: "Archive 7-Zip Multi-parties (.001)".to_string(),
            is_archive: true,
            is_multi_part: true,
            part_index: current_idx,
            total_parts: total_count,
            all_parts_present: missing.is_empty(),
            found_parts: found,
            missing_parts: missing,
        };
    }

    // Case 3: .z01, .z02, .zip
    if lower.ends_with(".z01") || lower.ends_with(".z02") {
        return ArchiveInspection {
            format: ArchiveFormat::MultiPartZip,
            format_name: "Archive ZIP Multi-parties (.z01)".to_string(),
            is_archive: true,
            is_multi_part: true,
            part_index: Some(1),
            total_parts: None,
            all_parts_present: true,
            found_parts: vec![file_name],
            missing_parts: Vec::new(),
        };
    }

    // Standard archives
    if lower.ends_with(".zip") {
        ArchiveInspection {
            format: ArchiveFormat::Zip,
            format_name: "Archive ZIP".to_string(),
            is_archive: true,
            is_multi_part: false,
            part_index: None,
            total_parts: None,
            all_parts_present: true,
            found_parts: vec![file_name],
            missing_parts: Vec::new(),
        }
    } else if lower.ends_with(".tar.gz") || lower.ends_with(".tgz") {
        ArchiveInspection {
            format: ArchiveFormat::TarGz,
            format_name: "Archive Tarball GZ (.tar.gz)".to_string(),
            is_archive: true,
            is_multi_part: false,
            part_index: None,
            total_parts: None,
            all_parts_present: true,
            found_parts: vec![file_name],
            missing_parts: Vec::new(),
        }
    } else if lower.ends_with(".tar") {
        ArchiveInspection {
            format: ArchiveFormat::Tar,
            format_name: "Archive Tarball (.tar)".to_string(),
            is_archive: true,
            is_multi_part: false,
            part_index: None,
            total_parts: None,
            all_parts_present: true,
            found_parts: vec![file_name],
            missing_parts: Vec::new(),
        }
    } else if lower.ends_with(".7z") {
        ArchiveInspection {
            format: ArchiveFormat::SevenZip,
            format_name: "Archive 7-Zip (.7z)".to_string(),
            is_archive: true,
            is_multi_part: false,
            part_index: None,
            total_parts: None,
            all_parts_present: true,
            found_parts: vec![file_name],
            missing_parts: Vec::new(),
        }
    } else if lower.ends_with(".rar") {
        ArchiveInspection {
            format: ArchiveFormat::Rar,
            format_name: "Archive RAR (.rar)".to_string(),
            is_archive: true,
            is_multi_part: false,
            part_index: None,
            total_parts: None,
            all_parts_present: true,
            found_parts: vec![file_name],
            missing_parts: Vec::new(),
        }
    } else if lower.ends_with(".iso") || lower.ends_with(".img") {
        ArchiveInspection {
            format: ArchiveFormat::Iso,
            format_name: "Image disque (.iso)".to_string(),
            is_archive: true,
            is_multi_part: false,
            part_index: None,
            total_parts: None,
            all_parts_present: true,
            found_parts: vec![file_name],
            missing_parts: Vec::new(),
        }
    } else {
        ArchiveInspection {
            format: ArchiveFormat::Unknown,
            format_name: "Fichier standard".to_string(),
            is_archive: false,
            is_multi_part: false,
            part_index: None,
            total_parts: None,
            all_parts_present: false,
            found_parts: Vec::new(),
            missing_parts: Vec::new(),
        }
    }
}

fn scan_multipart_rar(file_path: &Path, file_name: &str) -> (Vec<String>, Vec<String>, Option<usize>, Option<usize>) {
    let parent = match file_path.parent() {
        Some(p) => p,
        None => return (vec![file_name.to_string()], Vec::new(), Some(1), Some(1)),
    };

    // Example: "archive.part01.rar" or "archive.part1.rar"
    let lower = file_name.to_lowercase();
    let prefix = if let Some(idx) = lower.rfind(".part") {
        &file_name[..idx]
    } else {
        file_name
    };

    let mut found = Vec::new();
    let mut current_idx = None;

    if let Ok(entries) = fs::read_dir(parent) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let name_lower = name.to_lowercase();
            if name_lower.starts_with(&prefix.to_lowercase()) && name_lower.ends_with(".rar") {
                found.push(name.clone());
            }
        }
    }
    found.sort();

    // Extract current index from file_name
    if let Some(part_pos) = lower.rfind(".part") {
        let after_part = &lower[part_pos + 5..];
        let num_str: String = after_part.chars().take_while(|c| c.is_ascii_digit()).collect();
        if let Ok(n) = num_str.parse::<usize>() {
            current_idx = Some(n);
        }
    }

    let total = if found.is_empty() { Some(1) } else { Some(found.len()) };
    (found, Vec::new(), current_idx, total)
}

fn scan_multipart_numbered(file_path: &Path, file_name: &str) -> (Vec<String>, Vec<String>, Option<usize>, Option<usize>) {
    let parent = match file_path.parent() {
        Some(p) => p,
        None => return (vec![file_name.to_string()], Vec::new(), Some(1), Some(1)),
    };

    let ext = file_name.rsplit('.').next().unwrap_or("");
    let current_idx = ext.parse::<usize>().ok();

    let prefix = if let Some(idx) = file_name.rfind('.') {
        &file_name[..idx]
    } else {
        file_name
    };

    let mut found = Vec::new();
    if let Ok(entries) = fs::read_dir(parent) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with(prefix) {
                found.push(name);
            }
        }
    }
    found.sort();

    let total = if found.is_empty() { Some(1) } else { Some(found.len()) };
    (found, Vec::new(), current_idx, total)
}

/// Strict validation preventing Zip-Slip directory traversal vulnerabilities
pub fn validate_safe_extract_path(dest_dir: &Path, entry_name: &str) -> Result<PathBuf, String> {
    // 1. Disallow entries containing relative backtracking
    if entry_name.contains("..") {
        return Err(format!(
            "Tentative d'attaque Zip-Slip détectée : le chemin '{}' contient '..'",
            entry_name
        ));
    }

    // 2. Disallow leading slashes and Windows drive letters
    let cleaned = entry_name.trim_start_matches(['/', '\\']);
    if cleaned.len() >= 2 && cleaned.chars().next().unwrap_or(' ').is_ascii_alphabetic() && cleaned.chars().nth(1) == Some(':') {
        return Err(format!(
            "Tentative d'attaque Zip-Slip détectée : chemin absolu interdit '{}'",
            entry_name
        ));
    }

    let target = dest_dir.join(cleaned);

    // 3. Ensure the resolved target resides strictly inside dest_dir
    let canonical_dest = dest_dir.canonicalize().unwrap_or_else(|_| dest_dir.to_path_buf());
    
    // Check if target points outside dest_dir
    if !target.starts_with(&canonical_dest) && !target.starts_with(dest_dir) {
        return Err(format!(
            "Tentative d'évasion de répertoire Zip-Slip détectée : '{}' sort de '{}'",
            entry_name,
            dest_dir.display()
        ));
    }

    Ok(target)
}

/// Checks safety against Zip-Bombs (excessive uncompressed size or unreasonable compression ratio)
pub fn check_zip_bomb_safety(
    compressed_bytes: u64,
    uncompressed_bytes: u64,
    free_disk_space: Option<u64>,
) -> Result<(), String> {
    const MAX_UNCOMPRESSED_SIZE: u64 = 150 * 1024 * 1024 * 1024; // 150 GB safe ceiling
    const MAX_SAFE_RATIO: u64 = 250; // Max 250x ratio

    if uncompressed_bytes > MAX_UNCOMPRESSED_SIZE {
        return Err(format!(
            "Protection Zip-Bomb : La taille décompressée ({:.2} Go) dépasse le plafond autorisé de 150 Go.",
            uncompressed_bytes as f64 / (1024.0 * 1024.0 * 1024.0)
        ));
    }

    if compressed_bytes > 0 {
        let ratio = uncompressed_bytes / compressed_bytes;
        if ratio > MAX_SAFE_RATIO && uncompressed_bytes > 1024 * 1024 * 1024 {
            return Err(format!(
                "Protection Zip-Bomb : Ratio de compression suspect ({}x) détecté.",
                ratio
            ));
        }
    }

    if let Some(free_space) = free_disk_space {
        if uncompressed_bytes + (100 * 1024 * 1024) > free_space {
            return Err(format!(
                "Espace disque insuffisant pour l'extraction : {:.2} Go requis, seulement {:.2} Go disponibles.",
                uncompressed_bytes as f64 / (1024.0 * 1024.0 * 1024.0),
                free_space as f64 / (1024.0 * 1024.0 * 1024.0)
            ));
        }
    }

    Ok(())
}

/// Extracts an archive safely to the target destination
pub async fn extract_archive_safe(
    archive_path: &Path,
    custom_dest_dir: Option<&Path>,
) -> Result<ExtractionResult, String> {
    if !archive_path.exists() {
        return Err(format!("L'archive n'existe pas : {}", archive_path.display()));
    }

    let inspection = inspect_archive(archive_path);
    if !inspection.is_archive {
        return Err("Le fichier spécifié n'est pas une archive prise en charge.".to_string());
    }

    // Determine destination directory: default is a subfolder named after the archive without extension
    let dest_dir = if let Some(d) = custom_dest_dir {
        d.to_path_buf()
    } else {
        let stem = archive_path
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "extracted_archive".to_string());
        
        let parent = archive_path.parent().unwrap_or_else(|| Path::new("."));
        parent.join(stem)
    };

    if !dest_dir.exists() {
        fs::create_dir_all(&dest_dir)
            .map_err(|e| format!("Impossible de créer le dossier de destination ({}) : {}", dest_dir.display(), e))?;
    }

    let archive_path_buf = archive_path.to_path_buf();
    let dest_dir_clone = dest_dir.clone();
    let format = inspection.format;

    // Run extraction in background blocking thread
    tokio::task::spawn_blocking(move || -> Result<ExtractionResult, String> {
        match format {
            ArchiveFormat::Zip => extract_zip_native(&archive_path_buf, &dest_dir_clone),
            ArchiveFormat::TarGz => extract_targz_native(&archive_path_buf, &dest_dir_clone),
            ArchiveFormat::Tar => extract_tar_native(&archive_path_buf, &dest_dir_clone),
            ArchiveFormat::SevenZip | ArchiveFormat::Rar | ArchiveFormat::Iso | ArchiveFormat::MultiPartRar | ArchiveFormat::MultiPart7z | ArchiveFormat::MultiPartZip => {
                // Use 7-Zip or WinRAR
                extract_with_external_tool(&archive_path_buf, &dest_dir_clone)
            }
            ArchiveFormat::Unknown => Err("Format d'archive non pris en charge.".to_string()),
        }
    })
    .await
    .map_err(|e| format!("Erreur tâche d'extraction : {}", e))?
}

/// Native Rust extractor for ZIP archives with Zip-Slip & Zip-Bomb safeguards
fn extract_zip_native(archive_path: &Path, dest_dir: &Path) -> Result<ExtractionResult, String> {
    let file = File::open(archive_path)
        .map_err(|e| format!("Impossible d'ouvrir le fichier ZIP : {}", e))?;

    let compressed_size = file.metadata().map(|m| m.len()).unwrap_or(0);
    let mut zip = zip::ZipArchive::new(file)
        .map_err(|e| format!("Erreur lecture de l'archive ZIP : {}", e))?;

    // 1. Pre-scan uncompressed total size for Zip-Bomb safety
    let mut total_uncompressed: u64 = 0;
    for i in 0..zip.len() {
        if let Ok(entry) = zip.by_index(i) {
            total_uncompressed = total_uncompressed.saturating_add(entry.size());
        }
    }

    // Check disk space
    let free_space = crate::engine::writer::get_available_disk_space(dest_dir);
    check_zip_bomb_safety(compressed_size, total_uncompressed, free_space)?;

    let mut extracted_count = 0;

    // 2. Extract entries with Zip-Slip path check
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i)
            .map_err(|e| format!("Erreur lecture élément ZIP #{} : {}", i, e))?;

        let entry_name = entry.name().to_string();
        let target_path = validate_safe_extract_path(dest_dir, &entry_name)?;

        if entry.is_dir() {
            fs::create_dir_all(&target_path)
                .map_err(|e| format!("Impossible de créer le répertoire '{}' : {}", target_path.display(), e))?;
        } else {
            if let Some(parent) = target_path.parent() {
                if !parent.exists() {
                    fs::create_dir_all(parent)
                        .map_err(|e| format!("Impossible de créer le sous-répertoire parent : {}", e))?;
                }
            }

            let mut outfile = File::create(&target_path)
                .map_err(|e| format!("Impossible de créer le fichier extrait '{}' : {}", target_path.display(), e))?;

            io::copy(&mut entry, &mut outfile)
                .map_err(|e| format!("Erreur écriture du fichier extrait '{}' : {}", target_path.display(), e))?;

            extracted_count += 1;
        }
    }

    Ok(ExtractionResult {
        success: true,
        extracted_files_count: extracted_count,
        total_uncompressed_bytes: total_uncompressed,
        destination_dir: dest_dir.to_string_lossy().to_string(),
        message: format!("{} fichier(s) extrait(s) avec succès dans '{}'", extracted_count, dest_dir.display()),
    })
}

/// Native Rust extractor for TAR.GZ archives
fn extract_targz_native(archive_path: &Path, dest_dir: &Path) -> Result<ExtractionResult, String> {
    let file = File::open(archive_path)
        .map_err(|e| format!("Impossible d'ouvrir le fichier TAR.GZ : {}", e))?;

    let gz = GzDecoder::new(file);
    let mut tar = tar::Archive::new(gz);

    extract_tar_entries(&mut tar, dest_dir)
}

/// Native Rust extractor for TAR archives
fn extract_tar_native(archive_path: &Path, dest_dir: &Path) -> Result<ExtractionResult, String> {
    let file = File::open(archive_path)
        .map_err(|e| format!("Impossible d'ouvrir le fichier TAR : {}", e))?;

    let mut tar = tar::Archive::new(file);
    extract_tar_entries(&mut tar, dest_dir)
}

fn extract_tar_entries<R: Read>(tar: &mut tar::Archive<R>, dest_dir: &Path) -> Result<ExtractionResult, String> {
    let entries = tar.entries()
        .map_err(|e| format!("Erreur parcours des entrées TAR : {}", e))?;

    let mut extracted_count = 0;
    let mut total_uncompressed: u64 = 0;

    for entry_res in entries {
        let mut entry = entry_res.map_err(|e| format!("Erreur lecture élément TAR : {}", e))?;
        let path_buf = entry.path().map_err(|e| format!("Chemin TAR invalide : {}", e))?.into_owned();
        let path_str = path_buf.to_string_lossy().to_string();

        let target_path = validate_safe_extract_path(dest_dir, &path_str)?;

        if entry.header().entry_type().is_dir() {
            fs::create_dir_all(&target_path)
                .map_err(|e| format!("Impossible de créer le répertoire '{}' : {}", target_path.display(), e))?;
        } else {
            if let Some(parent) = target_path.parent() {
                if !parent.exists() {
                    fs::create_dir_all(parent)
                        .map_err(|e| format!("Impossible de créer le sous-répertoire parent : {}", e))?;
                }
            }

            let mut outfile = File::create(&target_path)
                .map_err(|e| format!("Impossible d'extraire le fichier TAR '{}' : {}", target_path.display(), e))?;

            let bytes = io::copy(&mut entry, &mut outfile)
                .map_err(|e| format!("Erreur écriture fichier TAR '{}' : {}", target_path.display(), e))?;

            total_uncompressed += bytes;
            extracted_count += 1;
        }
    }

    Ok(ExtractionResult {
        success: true,
        extracted_files_count: extracted_count,
        total_uncompressed_bytes: total_uncompressed,
        destination_dir: dest_dir.to_string_lossy().to_string(),
        message: format!("{} fichier(s) extrait(s) avec succès depuis le tarball.", extracted_count),
    })
}

/// Extractor using local 7z or WinRAR CLI for RAR, 7Z, ISO and multi-part archives
fn extract_with_external_tool(archive_path: &Path, dest_dir: &Path) -> Result<ExtractionResult, String> {
    let tool = detect_archive_utility()
        .ok_or_else(|| {
            "Pour extraire les archives .RAR ou .7Z, veuillez installer 7-Zip (7z.exe) ou WinRAR sur votre ordinateur.".to_string()
        })?;

    let abs_archive = archive_path.canonicalize().unwrap_or_else(|_| archive_path.to_path_buf());
    let abs_dest = dest_dir.canonicalize().unwrap_or_else(|_| dest_dir.to_path_buf());

    let abs_archive_str = abs_archive.to_string_lossy().to_string();
    let abs_dest_str = abs_dest.to_string_lossy().to_string();

    let output = if tool.exe_path.to_string_lossy().to_lowercase().contains("7z") {
        // 7z syntax: 7z.exe x -y -o"<dest>" "<archive>"
        let o_arg = format!("-o{}", abs_dest_str);
        Command::new(&tool.exe_path)
            .args(["x", "-y", &o_arg, &abs_archive_str])
            .output()
            .map_err(|e| format!("Échec d'exécution de 7-Zip : {}", e))?
    } else {
        // UnRAR syntax: UnRAR.exe x -y -o+ "<archive>" "<dest>\"
        let dest_arg = format!("{}\\", abs_dest_str);
        Command::new(&tool.exe_path)
            .args(["x", "-y", "-o+", &abs_archive_str, &dest_arg])
            .output()
            .map_err(|e| format!("Échec d'exécution de UnRAR : {}", e))?
    };

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let stdout = String::from_utf8_lossy(&output.stdout);
        return Err(format!("Échec de l'extraction de l'archive : {}\n{}", stderr, stdout));
    }

    // Count extracted files
    let mut count = 0;
    if let Ok(entries) = fs::read_dir(dest_dir) {
        count = entries.count();
    }

    Ok(ExtractionResult {
        success: true,
        extracted_files_count: count,
        total_uncompressed_bytes: 0,
        destination_dir: dest_dir.to_string_lossy().to_string(),
        message: format!("Archive extraite avec succès avec {} vers '{}'", tool.name, dest_dir.display()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_zip_slip_prevention() {
        let dest = Path::new(r"C:\Users\test\downloads\target");
        
        // Relative attack
        assert!(validate_safe_extract_path(dest, "../../windows/system32/cmd.exe").is_err());
        assert!(validate_safe_extract_path(dest, "../evil.exe").is_err());
        assert!(validate_safe_extract_path(dest, "folder/../../../etc/passwd").is_err());

        // Absolute Windows drive attack
        assert!(validate_safe_extract_path(dest, "C:/Windows/System32/evil.dll").is_err());

        // Valid paths
        assert!(validate_safe_extract_path(dest, "document.pdf").is_ok());
        assert!(validate_safe_extract_path(dest, "subfolder/readme.txt").is_ok());
    }

    #[test]
    fn test_zip_bomb_detection() {
        // Normal 2x ratio -> Ok
        assert!(check_zip_bomb_safety(1000, 2000, None).is_ok());

        // Extreme ratio 1000x on large size -> Err
        assert!(check_zip_bomb_safety(1024 * 1024, 2 * 1024 * 1024 * 1024, None).is_err());

        // Exceeding 150 GB limit -> Err
        assert!(check_zip_bomb_safety(1024, 200 * 1024 * 1024 * 1024, None).is_err());
    }

    #[test]
    fn test_archive_inspection_formats() {
        assert_eq!(inspect_archive(Path::new("file.zip")).format, ArchiveFormat::Zip);
        assert_eq!(inspect_archive(Path::new("archive.tar.gz")).format, ArchiveFormat::TarGz);
        assert_eq!(inspect_archive(Path::new("package.7z")).format, ArchiveFormat::SevenZip);
        assert_eq!(inspect_archive(Path::new("game.part01.rar")).format, ArchiveFormat::MultiPartRar);
        assert_eq!(inspect_archive(Path::new("movie.7z.001")).format, ArchiveFormat::MultiPart7z);
        assert_eq!(inspect_archive(Path::new("document.pdf")).format, ArchiveFormat::Unknown);
    }
}
