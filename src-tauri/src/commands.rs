use std::path::PathBuf;
use tauri::State;

use crate::engine::{
    analyze_resource, start_capture_server, validate_url, AppSettings, DownloadItem,
    ResourceMetadata,
};
use crate::state::AppState;

#[tauri::command]
pub async fn analyze_url(url: String) -> Result<ResourceMetadata, String> {
    validate_url(&url).map_err(|e| e.to_string())?;
    analyze_resource(&url).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn add_download(
    state: State<'_, AppState>,
    url: String,
    dest_dir: Option<String>,
    streams: Option<usize>,
    expected_sha256: Option<String>,
    auto_start: Option<bool>,
) -> Result<String, String> {
    state
        .engine
        .add_download(
            url,
            dest_dir,
            streams,
            expected_sha256,
            auto_start.unwrap_or(true),
        )
        .await
}

#[tauri::command]
pub async fn pause_download(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.pause_download(&id)
}

#[tauri::command]
pub async fn resume_download(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.start_download(&id).await
}

#[tauri::command]
pub async fn cancel_download(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.cancel_download(&id)
}

#[tauri::command]
pub async fn remove_download(
    state: State<'_, AppState>,
    id: String,
    delete_file: Option<bool>,
) -> Result<(), String> {
    state.engine.remove_download(&id, delete_file.unwrap_or(false))
}

#[tauri::command]
pub async fn get_downloads(state: State<'_, AppState>) -> Result<Vec<DownloadItem>, String> {
    Ok(state.engine.list_downloads())
}

#[tauri::command]
pub async fn get_download(
    state: State<'_, AppState>,
    id: String,
) -> Result<Option<DownloadItem>, String> {
    Ok(state.engine.get_download(&id))
}

#[tauri::command]
pub async fn verify_sha256(
    state: State<'_, AppState>,
    id: String,
    expected_hash: Option<String>,
) -> Result<String, String> {
    state.engine.verify_sha256(&id, expected_hash).await
}

#[tauri::command]
pub async fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    Ok(state.engine.get_settings())
}

#[tauri::command]
pub async fn update_settings(
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<(), String> {
    state.engine.update_settings(settings.clone())?;

    // Restart or adjust capture server if port or status changed
    let mut srv_lock = state.capture_server.lock();
    if let Some(old) = srv_lock.take() {
        old.stop();
    }

    if settings.local_server_enabled {
        let new_handle = start_capture_server(
            state.engine.clone(),
            settings.local_server_port,
            settings.local_server_token.clone(),
        );
        *srv_lock = Some(new_handle);
    }

    Ok(())
}

#[tauri::command]
pub async fn open_download_folder(file_or_dir_path: String) -> Result<(), String> {
    let path = PathBuf::from(&file_or_dir_path);

    let folder_to_open = if path.is_file() {
        path.parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| path.clone())
    } else {
        path
    };

    if !folder_to_open.exists() {
        return Err("Le dossier spécifié n'existe pas".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(folder_to_open.as_os_str())
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir l'explorateur : {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(folder_to_open.as_os_str())
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir Finder : {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(folder_to_open.as_os_str())
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir le gestionnaire de fichiers : {}", e))?;
    }

    Ok(())
}
