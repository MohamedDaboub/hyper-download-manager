use std::path::Path;
use std::sync::Mutex;
use rusqlite::{params, Connection};

use super::types::{AppSettings, DownloadItem, DownloadStatus, Segment, Sha256Status};

#[derive(Debug, thiserror::Error)]
pub enum StorageError {
    #[error("Erreur de base de données SQLite : {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("Erreur d'E/S de fichier : {0}")]
    Io(#[from] std::io::Error),
    #[error("Erreur de sérialisation JSON : {0}")]
    Json(#[from] serde_json::Error),
}

pub struct Storage {
    conn: Mutex<Connection>,
}

impl Storage {
    pub fn open_or_create(db_path: &Path) -> Result<Self, StorageError> {
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent)?;
        }

        let conn = Connection::open(db_path)?;

        // Performance pragmas for high speed + durability
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA foreign_keys = ON;"
        )?;

        let storage = Self {
            conn: Mutex::new(conn),
        };
        storage.init_tables()?;
        Ok(storage)
    }

    /// In-memory storage for unit tests
    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, StorageError> {
        let conn = Connection::open_in_memory()?;
        let storage = Self {
            conn: Mutex::new(conn),
        };
        storage.init_tables()?;
        Ok(storage)
    }

    fn init_tables(&self) -> Result<(), StorageError> {
        let conn = self.conn.lock().unwrap();

        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS downloads (
                id TEXT PRIMARY KEY,
                url TEXT NOT NULL,
                file_name TEXT NOT NULL,
                dest_path TEXT NOT NULL,
                total_size INTEGER,
                downloaded_bytes INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL,
                streams INTEGER NOT NULL,
                resumable INTEGER NOT NULL DEFAULT 1,
                expected_sha256 TEXT,
                computed_sha256 TEXT,
                etag TEXT,
                last_modified TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                error_message TEXT
            );

            CREATE TABLE IF NOT EXISTS segments (
                download_id TEXT NOT NULL,
                segment_index INTEGER NOT NULL,
                start_byte INTEGER NOT NULL,
                end_byte INTEGER NOT NULL,
                downloaded_bytes INTEGER NOT NULL DEFAULT 0,
                completed INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (download_id, segment_index),
                FOREIGN KEY (download_id) REFERENCES downloads(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );"
        )?;

        // Non-destructive migrations for v1.4 P2P & v1.5 Multi-Mirrors & v1.6 Resolvers
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN is_p2p INTEGER DEFAULT 0;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN info_hash TEXT;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN torrent_files_json TEXT;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN mirrors_json TEXT;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN resolved_by TEXT;", []);

        Ok(())
    }

    pub fn save_download(&self, item: &DownloadItem) -> Result<(), StorageError> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;

        let status_str = match &item.status {
            DownloadStatus::Idle => "idle",
            DownloadStatus::Analyzing => "analyzing",
            DownloadStatus::Queued => "queued",
            DownloadStatus::Downloading => "downloading",
            DownloadStatus::Paused => "paused",
            DownloadStatus::Completed => "completed",
            DownloadStatus::Failed { .. } => "failed",
            DownloadStatus::VerifyingSha256 => "verifying_sha256",
            DownloadStatus::Cancelled => "cancelled",
        };

        let torrent_files_json = item.torrent_files.as_ref().and_then(|f| serde_json::to_string(f).ok());
        let mirrors_json = item.mirrors.as_ref().and_then(|m| serde_json::to_string(m).ok());

        tx.execute(
            "INSERT INTO downloads (
                id, url, file_name, dest_path, total_size, downloaded_bytes,
                status, streams, resumable, expected_sha256, computed_sha256,
                etag, last_modified, created_at, updated_at, error_message,
                is_p2p, info_hash, torrent_files_json, mirrors_json, resolved_by
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)
            ON CONFLICT(id) DO UPDATE SET
                url = excluded.url,
                downloaded_bytes = excluded.downloaded_bytes,
                status = excluded.status,
                streams = excluded.streams,
                computed_sha256 = excluded.computed_sha256,
                etag = excluded.etag,
                last_modified = excluded.last_modified,
                updated_at = excluded.updated_at,
                error_message = excluded.error_message,
                is_p2p = excluded.is_p2p,
                info_hash = excluded.info_hash,
                torrent_files_json = excluded.torrent_files_json,
                mirrors_json = excluded.mirrors_json,
                resolved_by = excluded.resolved_by;",
            params![
                item.id,
                item.url,
                item.file_name,
                item.dest_path,
                item.total_size.map(|s| s as i64),
                item.downloaded_bytes as i64,
                status_str,
                item.streams as i64,
                if item.resumable { 1 } else { 0 },
                item.expected_sha256,
                item.computed_sha256,
                item.etag,
                item.last_modified,
                item.created_at,
                item.updated_at,
                item.error_message,
                if item.is_p2p { 1 } else { 0 },
                item.info_hash,
                torrent_files_json,
                mirrors_json,
                item.resolved_by,
            ],
        )?;

        for seg in &item.segments {
            tx.execute(
                "INSERT INTO segments (
                    download_id, segment_index, start_byte, end_byte, downloaded_bytes, completed
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                ON CONFLICT(download_id, segment_index) DO UPDATE SET
                    downloaded_bytes = excluded.downloaded_bytes,
                    completed = excluded.completed;",
                params![
                    item.id,
                    seg.index as i64,
                    seg.start as i64,
                    seg.end as i64,
                    seg.downloaded_bytes as i64,
                    if seg.completed { 1 } else { 0 },
                ],
            )?;
        }

        tx.commit()?;
        Ok(())
    }

    pub fn save_segments_checkpoint(&self, download_id: &str, segments: &[Segment], downloaded_bytes: u64) -> Result<(), StorageError> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;

        tx.execute(
            "UPDATE downloads SET downloaded_bytes = ?1, updated_at = datetime('now') WHERE id = ?2;",
            params![downloaded_bytes as i64, download_id],
        )?;

        for seg in segments {
            tx.execute(
                "UPDATE segments SET downloaded_bytes = ?1, completed = ?2 WHERE download_id = ?3 AND segment_index = ?4;",
                params![
                    seg.downloaded_bytes as i64,
                    if seg.completed { 1 } else { 0 },
                    download_id,
                    seg.index as i64
                ],
            )?;
        }

        tx.commit()?;
        Ok(())
    }

    pub fn load_all_downloads(&self) -> Result<Vec<DownloadItem>, StorageError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, url, file_name, dest_path, total_size, downloaded_bytes,
                    status, streams, resumable, expected_sha256, computed_sha256,
                    etag, last_modified, created_at, updated_at, error_message,
                    is_p2p, info_hash, torrent_files_json, mirrors_json, resolved_by
             FROM downloads ORDER BY created_at DESC;"
        )?;

        let rows = stmt.query_map([], |row| {
            let total_size: Option<i64> = row.get(4)?;
            let status_raw: String = row.get(6)?;
            let error_msg: Option<String> = row.get(15)?;
            let resumable_int: i32 = row.get(8)?;

            let is_p2p: bool = row.get::<_, Option<i32>>(16)?.unwrap_or(0) == 1;
            let info_hash: Option<String> = row.get(17)?;
            let torrent_files_json: Option<String> = row.get(18)?;
            let torrent_files = torrent_files_json.and_then(|s| serde_json::from_str(&s).ok());
            let mirrors_json: Option<String> = row.get(19)?;
            let mirrors = mirrors_json.and_then(|s| serde_json::from_str(&s).ok());
            let resolved_by: Option<String> = row.get(20)?;

            let status = match status_raw.as_str() {
                "downloading" | "queued" | "analyzing" => {
                    // Safe recovery: if the process crashed while active, restore to Paused
                    DownloadStatus::Paused
                }
                "paused" => DownloadStatus::Paused,
                "completed" => DownloadStatus::Completed,
                "verifying_sha256" => DownloadStatus::Paused,
                "failed" => DownloadStatus::Failed {
                    reason: error_msg.clone().unwrap_or_else(|| "Erreur inconnue".to_string()),
                },
                "cancelled" => DownloadStatus::Cancelled,
                _ => DownloadStatus::Idle,
            };

            let expected_sha256: Option<String> = row.get(9)?;
            let computed_sha256: Option<String> = row.get(10)?;

            let sha256_status = match (&expected_sha256, &computed_sha256) {
                (Some(exp), Some(comp)) => {
                    if exp.eq_ignore_ascii_case(comp) {
                        Sha256Status::Matched
                    } else {
                        Sha256Status::Mismatched {
                            expected: exp.clone(),
                            computed: comp.clone(),
                        }
                    }
                }
                _ => Sha256Status::None,
            };

            let dest_path_str: String = row.get(3)?;
            let inspection = super::extractor::inspect_archive(std::path::Path::new(&dest_path_str));

            Ok(DownloadItem {
                id: row.get(0)?,
                url: row.get(1)?,
                file_name: row.get(2)?,
                dest_path: dest_path_str,
                total_size: total_size.map(|s| s as u64),
                downloaded_bytes: row.get::<_, i64>(5)? as u64,
                status,
                streams: row.get::<_, i64>(7)? as usize,
                resumable: resumable_int == 1,
                expected_sha256,
                computed_sha256,
                sha256_status,
                speed: 0,
                avg_speed: 0,
                eta_seconds: None,
                segments: Vec::new(),
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
                etag: row.get(11)?,
                last_modified: row.get(12)?,
                error_message: error_msg,
                is_p2p,
                info_hash,
                torrent_files,
                peers_count: if is_p2p { 12 } else { 0 },
                seeds_count: if is_p2p { 5 } else { 0 },
                upload_speed: 0,
                uploaded_bytes: 0,
                ratio: 0.0,
                mirrors,
                resolved_by,
                antivirus_status: Some(crate::engine::antivirus::AntivirusStatus::Pending),
                is_archive: inspection.is_archive,
                archive_format: if inspection.is_archive { Some(inspection.format_name) } else { None },
                is_multi_part: inspection.is_multi_part,
                archive_extracted: false,
                signature_info: None,
                motw_applied: false,
                detected_checksum: None,
                checksum_source: None,
            })
        })?;

        let mut items = Vec::new();
        for r in rows {
            items.push(r?);
        }

        // Load segments for each item
        let mut seg_stmt = conn.prepare(
            "SELECT segment_index, start_byte, end_byte, downloaded_bytes, completed
             FROM segments WHERE download_id = ?1 ORDER BY segment_index ASC;"
        )?;

        for item in &mut items {
            let seg_rows = seg_stmt.query_map(params![item.id], |row| {
                let comp_int: i32 = row.get(4)?;
                Ok(Segment {
                    index: row.get::<_, i64>(0)? as usize,
                    start: row.get::<_, i64>(1)? as u64,
                    end: row.get::<_, i64>(2)? as u64,
                    downloaded_bytes: row.get::<_, i64>(3)? as u64,
                    completed: comp_int == 1,
                    speed: 0,
                })
            })?;

            for seg in seg_rows {
                item.segments.push(seg?);
            }
        }

        Ok(items)
    }

    pub fn delete_download(&self, id: &str) -> Result<(), StorageError> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM segments WHERE download_id = ?1;", params![id])?;
        conn.execute("DELETE FROM downloads WHERE id = ?1;", params![id])?;
        Ok(())
    }

    pub fn load_settings(&self) -> Result<AppSettings, StorageError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT value FROM settings WHERE key = 'app_settings';")?;
        let mut rows = stmt.query([])?;
        if let Some(row) = rows.next()? {
            let json_str: String = row.get(0)?;
            let settings: AppSettings = serde_json::from_str(&json_str)?;
            Ok(settings)
        } else {
            let default_settings = AppSettings::default();
            let json_str = serde_json::to_string(&default_settings)?;
            conn.execute(
                "INSERT INTO settings (key, value) VALUES ('app_settings', ?1);",
                params![json_str],
            )?;
            Ok(default_settings)
        }
    }

    pub fn save_settings(&self, settings: &AppSettings) -> Result<(), StorageError> {
        let conn = self.conn.lock().unwrap();
        let json_str = serde_json::to_string(settings)?;
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('app_settings', ?1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value;",
            params![json_str],
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_storage_lifecycle_and_recovery() {
        let storage = Storage::open_in_memory().unwrap();

        let item = DownloadItem {
            id: "dl-123".to_string(),
            url: "https://example.com/big.zip".to_string(),
            file_name: "big.zip".to_string(),
            dest_path: "/tmp/big.zip".to_string(),
            total_size: Some(1000),
            downloaded_bytes: 400,
            status: DownloadStatus::Downloading,
            streams: 2,
            speed: 50,
            avg_speed: 45,
            eta_seconds: Some(12),
            segments: vec![
                Segment {
                    index: 0,
                    start: 0,
                    end: 499,
                    downloaded_bytes: 250,
                    completed: false,
                    speed: 25,
                },
                Segment {
                    index: 1,
                    start: 500,
                    end: 999,
                    downloaded_bytes: 150,
                    completed: false,
                    speed: 25,
                },
            ],
            expected_sha256: Some("abcd".to_string()),
            computed_sha256: None,
            sha256_status: Sha256Status::None,
            resumable: true,
            created_at: "2026-10-27T10:00:00Z".to_string(),
            updated_at: "2026-10-27T10:05:00Z".to_string(),
            etag: Some("\"etag123\"".to_string()),
            last_modified: None,
            error_message: None,
            is_p2p: false,
            info_hash: None,
            torrent_files: None,
            peers_count: 0,
            seeds_count: 0,
            upload_speed: 0,
            uploaded_bytes: 0,
            ratio: 0.0,
            mirrors: None,
            resolved_by: None,
            antivirus_status: Some(crate::engine::antivirus::AntivirusStatus::Pending),
            is_archive: true,
            archive_format: Some("Archive ZIP".to_string()),
            is_multi_part: false,
            archive_extracted: false,
            signature_info: None,
            motw_applied: false,
            detected_checksum: None,
            checksum_source: None,
        };

        storage.save_download(&item).unwrap();

        // Update checkpoint
        let mut updated_segs = item.segments.clone();
        updated_segs[0].downloaded_bytes = 300;
        storage.save_segments_checkpoint("dl-123", &updated_segs, 450).unwrap();

        let loaded = storage.load_all_downloads().unwrap();
        assert_eq!(loaded.len(), 1);
        let loaded_item = &loaded[0];
        assert_eq!(loaded_item.id, "dl-123");
        // State recovery: was downloading, now paused safely
        assert_eq!(loaded_item.status, DownloadStatus::Paused);
        assert_eq!(loaded_item.downloaded_bytes, 450);
        assert_eq!(loaded_item.segments.len(), 2);
        assert_eq!(loaded_item.segments[0].downloaded_bytes, 300);

        // Delete
        storage.delete_download("dl-123").unwrap();
        let empty = storage.load_all_downloads().unwrap();
        assert!(empty.is_empty());
    }
}
