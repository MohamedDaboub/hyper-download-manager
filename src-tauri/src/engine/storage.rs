use std::path::Path;
use parking_lot::Mutex;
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
             PRAGMA foreign_keys = ON;
             PRAGMA temp_store = MEMORY;
             PRAGMA cache_size = -64000;
             PRAGMA mmap_size = 268435456;"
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
        let conn = self.conn.lock();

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
            );

            CREATE TABLE IF NOT EXISTS automation_rules (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                enabled INTEGER NOT NULL DEFAULT 1,
                priority INTEGER NOT NULL DEFAULT 0,
                conditions_json TEXT NOT NULL,
                actions_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rss_feeds (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                url TEXT NOT NULL,
                filter_regex TEXT,
                target_dir TEXT,
                category TEXT,
                check_interval_mins INTEGER NOT NULL DEFAULT 30,
                last_checked TEXT,
                enabled INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS rss_items (
                feed_id TEXT NOT NULL,
                item_guid TEXT NOT NULL,
                item_title TEXT NOT NULL,
                item_link TEXT NOT NULL,
                download_url TEXT NOT NULL,
                seen_at TEXT NOT NULL,
                downloaded INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (feed_id, item_guid)
            );"
        )?;

        // Non-destructive migrations for v1.4 P2P & v1.5 Multi-Mirrors & v1.6 Resolvers
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS download_groups (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL UNIQUE,
                icon TEXT NOT NULL,
                color TEXT NOT NULL,
                auto_domains TEXT NOT NULL,
                custom_download_dir TEXT,
                created_at TEXT NOT NULL
            );"
        )?;

        let count: i64 = conn.query_row("SELECT COUNT(*) FROM download_groups;", [], |row| row.get(0)).unwrap_or(0);
        if count == 0 {
            let now = chrono::Utc::now().to_rfc3339();
            let _ = conn.execute(
                "INSERT INTO download_groups (id, name, icon, color, auto_domains, custom_download_dir, created_at)
                 VALUES ('grp-youtube', 'YouTube', 'youtube', 'rose', '[\"youtube.com\",\"youtu.be\"]', NULL, ?1);",
                [&now],
            );
            let _ = conn.execute(
                "INSERT INTO download_groups (id, name, icon, color, auto_domains, custom_download_dir, created_at)
                 VALUES ('grp-media', 'Médias & Streaming', 'film', 'purple', '[\"vimeo.com\",\"dailymotion.com\",\"twitch.tv\",\"tiktok.com\"]', NULL, ?1);",
                [&now],
            );
            let _ = conn.execute(
                "INSERT INTO download_groups (id, name, icon, color, auto_domains, custom_download_dir, created_at)
                 VALUES ('grp-dev', 'Logiciels & Code', 'code', 'cyan', '[\"github.com\",\"gitlab.com\",\"sourceforge.net\"]', NULL, ?1);",
                [&now],
            );
            let _ = conn.execute(
                "INSERT INTO download_groups (id, name, icon, color, auto_domains, custom_download_dir, created_at)
                 VALUES ('grp-archives', 'Archives & ISOs', 'archive', 'amber', '[\"archive.org\"]', NULL, ?1);",
                [&now],
            );
        }

        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN is_p2p INTEGER DEFAULT 0;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN info_hash TEXT;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN torrent_files_json TEXT;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN mirrors_json TEXT;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN resolved_by TEXT;", []);
        let _ = conn.execute("ALTER TABLE downloads ADD COLUMN group_name TEXT;", []);

        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS api_tokens (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                token_prefix TEXT NOT NULL,
                token_hash TEXT NOT NULL,
                scope TEXT NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT,
                last_used_at TEXT,
                revoked INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS security_audit_log (
                id TEXT PRIMARY KEY,
                timestamp TEXT NOT NULL,
                event TEXT NOT NULL,
                ip TEXT NOT NULL,
                details TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS totp_auth_config (
                id TEXT PRIMARY KEY,
                enabled INTEGER NOT NULL DEFAULT 0,
                secret TEXT NOT NULL,
                backup_codes TEXT NOT NULL,
                created_at TEXT NOT NULL,
                last_verified_at TEXT
            );"
        )?;

        Ok(())
    }

    pub fn save_download(&self, item: &DownloadItem) -> Result<(), StorageError> {
        let mut conn = self.conn.lock();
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
                is_p2p, info_hash, torrent_files_json, mirrors_json, resolved_by, group_name
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22)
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
                resolved_by = excluded.resolved_by,
                group_name = excluded.group_name;",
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
                item.group_name,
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
        let mut conn = self.conn.lock();
        let tx = conn.transaction()?;

        tx.execute(
            "UPDATE downloads SET downloaded_bytes = ?1, updated_at = datetime('now') WHERE id = ?2;",
            params![downloaded_bytes as i64, download_id],
        )?;

        for seg in segments {
            tx.execute(
                "INSERT INTO segments (
                    download_id, segment_index, start_byte, end_byte, downloaded_bytes, completed
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                 ON CONFLICT(download_id, segment_index) DO UPDATE SET
                    end_byte = excluded.end_byte,
                    downloaded_bytes = excluded.downloaded_bytes,
                    completed = excluded.completed;",
                params![
                    download_id,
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

    pub fn load_all_downloads(&self) -> Result<Vec<DownloadItem>, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare(
            "SELECT id, url, file_name, dest_path, total_size, downloaded_bytes,
                    status, streams, resumable, expected_sha256, computed_sha256,
                    etag, last_modified, created_at, updated_at, error_message,
                    is_p2p, info_hash, torrent_files_json, mirrors_json, resolved_by, group_name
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
            let group_name: Option<String> = row.get(21).ok();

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
                group_name,
                detected_checksum: None,
                checksum_source: None,
                sequential_mode: false,
                target_ratio: Some(1.5),
                max_seed_time_minutes: Some(1440),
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
        let conn = self.conn.lock();
        conn.execute("DELETE FROM segments WHERE download_id = ?1;", params![id])?;
        conn.execute("DELETE FROM downloads WHERE id = ?1;", params![id])?;
        Ok(())
    }

    pub fn load_settings(&self) -> Result<AppSettings, StorageError> {
        let conn = self.conn.lock();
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
        let conn = self.conn.lock();
        let json_str = serde_json::to_string(settings)?;
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('app_settings', ?1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value;",
            params![json_str],
        )?;
        Ok(())
    }

    pub fn save_rule(&self, rule: &super::rules::AutomationRule) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        let cond_json = serde_json::to_string(&rule.conditions)?;
        let act_json = serde_json::to_string(&rule.actions)?;
        let created_at = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO automation_rules (id, name, enabled, priority, conditions_json, actions_json, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name,
                 enabled = excluded.enabled,
                 priority = excluded.priority,
                 conditions_json = excluded.conditions_json,
                 actions_json = excluded.actions_json;",
            params![rule.id, rule.name, if rule.enabled { 1 } else { 0 }, rule.priority, cond_json, act_json, created_at],
        )?;
        Ok(())
    }

    pub fn get_rules(&self) -> Result<Vec<super::rules::AutomationRule>, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare("SELECT id, name, enabled, priority, conditions_json, actions_json FROM automation_rules ORDER BY priority ASC")?;
        let rule_iter = stmt.query_map([], |row| {
            let id: String = row.get(0)?;
            let name: String = row.get(1)?;
            let enabled_int: i32 = row.get(2)?;
            let priority: i32 = row.get(3)?;
            let cond_str: String = row.get(4)?;
            let act_str: String = row.get(5)?;
            Ok((id, name, enabled_int != 0, priority, cond_str, act_str))
        })?;

        let mut rules = Vec::new();
        for r in rule_iter {
            let (id, name, enabled, priority, cond_str, act_str) = r?;
            let conditions = serde_json::from_str(&cond_str).unwrap_or_default();
            let actions = serde_json::from_str(&act_str).unwrap_or_default();
            rules.push(super::rules::AutomationRule {
                id,
                name,
                enabled,
                priority,
                conditions,
                actions,
            });
        }
        Ok(rules)
    }

    pub fn delete_rule(&self, rule_id: &str) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute("DELETE FROM automation_rules WHERE id = ?1", params![rule_id])?;
        Ok(())
    }

    pub fn save_rss_feed(&self, feed: &super::rss::RssFeed) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute(
            "INSERT INTO rss_feeds (id, name, url, filter_regex, target_dir, category, check_interval_mins, last_checked, enabled)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name,
                 url = excluded.url,
                 filter_regex = excluded.filter_regex,
                 target_dir = excluded.target_dir,
                 category = excluded.category,
                 check_interval_mins = excluded.check_interval_mins,
                 last_checked = excluded.last_checked,
                 enabled = excluded.enabled;",
            params![
                feed.id,
                feed.name,
                feed.url,
                feed.filter_regex,
                feed.target_dir,
                feed.category,
                feed.check_interval_mins,
                feed.last_checked,
                if feed.enabled { 1 } else { 0 },
            ],
        )?;
        Ok(())
    }

    pub fn get_rss_feeds(&self) -> Result<Vec<super::rss::RssFeed>, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare("SELECT id, name, url, filter_regex, target_dir, category, check_interval_mins, last_checked, enabled FROM rss_feeds")?;
        let feed_iter = stmt.query_map([], |row| {
            let id: String = row.get(0)?;
            let name: String = row.get(1)?;
            let url: String = row.get(2)?;
            let filter_regex: Option<String> = row.get(3)?;
            let target_dir: Option<String> = row.get(4)?;
            let category: Option<String> = row.get(5)?;
            let check_interval_mins: u32 = row.get(6)?;
            let last_checked: Option<String> = row.get(7)?;
            let enabled_int: i32 = row.get(8)?;
            Ok(super::rss::RssFeed {
                id,
                name,
                url,
                filter_regex,
                target_dir,
                category,
                check_interval_mins,
                last_checked,
                enabled: enabled_int != 0,
            })
        })?;

        let mut feeds = Vec::new();
        for f in feed_iter {
            feeds.push(f?);
        }
        Ok(feeds)
    }

    pub fn delete_rss_feed(&self, feed_id: &str) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute("DELETE FROM rss_feeds WHERE id = ?1", params![feed_id])?;
        conn.execute("DELETE FROM rss_items WHERE feed_id = ?1", params![feed_id])?;
        Ok(())
    }

    pub fn get_groups(&self) -> Result<Vec<super::types::DownloadGroup>, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare(
            "SELECT id, name, icon, color, auto_domains, custom_download_dir, created_at
             FROM download_groups ORDER BY name ASC;"
        )?;
        let rows = stmt.query_map([], |row| {
            let auto_domains_json: String = row.get(4)?;
            let auto_domains = serde_json::from_str(&auto_domains_json).unwrap_or_default();
            Ok(super::types::DownloadGroup {
                id: row.get(0)?,
                name: row.get(1)?,
                icon: row.get(2)?,
                color: row.get(3)?,
                auto_domains,
                custom_download_dir: row.get(5)?,
                created_at: row.get(6)?,
            })
        })?;

        let mut groups = Vec::new();
        for g in rows {
            groups.push(g?);
        }
        Ok(groups)
    }

    pub fn save_group(&self, group: &super::types::DownloadGroup) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        let auto_domains_json = serde_json::to_string(&group.auto_domains).unwrap_or_else(|_| "[]".to_string());
        conn.execute(
            "INSERT INTO download_groups (id, name, icon, color, auto_domains, custom_download_dir, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name,
                 icon = excluded.icon,
                 color = excluded.color,
                 auto_domains = excluded.auto_domains,
                 custom_download_dir = excluded.custom_download_dir;",
            params![
                group.id,
                group.name,
                group.icon,
                group.color,
                auto_domains_json,
                group.custom_download_dir,
                group.created_at,
            ],
        )?;
        Ok(())
    }

    pub fn delete_group(&self, id: &str) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute("DELETE FROM download_groups WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn update_download_group(&self, download_id: &str, group_name: Option<&str>) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute(
            "UPDATE downloads SET group_name = ?1 WHERE id = ?2",
            params![group_name, download_id],
        )?;
        Ok(())
    }

    pub fn is_rss_item_seen(&self, feed_id: &str, guid: &str) -> Result<bool, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare("SELECT COUNT(*) FROM rss_items WHERE feed_id = ?1 AND item_guid = ?2")?;
        let count: i64 = stmt.query_row(params![feed_id, guid], |row| row.get(0))?;
        Ok(count > 0)
    }

    pub fn mark_rss_item_seen(&self, feed_id: &str, item: &super::rss::RssItem, downloaded: bool) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        let seen_at = chrono::Utc::now().to_rfc3339();
        let download_url = item.enclosure_url.as_deref().unwrap_or(&item.link);
        conn.execute(
            "INSERT OR REPLACE INTO rss_items (feed_id, item_guid, item_title, item_link, download_url, seen_at, downloaded)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![feed_id, item.guid, item.title, item.link, download_url, seen_at, if downloaded { 1 } else { 0 }],
        )?;
        Ok(())
    }

    // --- Scoped API Tokens ---
    pub fn save_api_token(&self, token: &super::api_tokens::ApiTokenDto, token_hash: &str) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute(
            "INSERT INTO api_tokens (id, name, token_prefix, token_hash, scope, created_at, expires_at, last_used_at, revoked)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                token.id,
                token.name,
                token.token_prefix,
                token_hash,
                token.scope,
                token.created_at,
                token.expires_at,
                token.last_used_at,
                if token.revoked { 1 } else { 0 }
            ],
        )?;
        Ok(())
    }

    pub fn list_api_tokens(&self) -> Result<Vec<super::api_tokens::ApiTokenDto>, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare(
            "SELECT id, name, token_prefix, scope, created_at, expires_at, last_used_at, revoked
             FROM api_tokens ORDER BY created_at DESC"
        )?;

        let rows = stmt.query_map([], |row| {
            let revoked_int: i32 = row.get(7)?;
            Ok(super::api_tokens::ApiTokenDto {
                id: row.get(0)?,
                name: row.get(1)?,
                token_prefix: row.get(2)?,
                scope: row.get(3)?,
                created_at: row.get(4)?,
                expires_at: row.get(5)?,
                last_used_at: row.get(6)?,
                revoked: revoked_int != 0,
            })
        })?;

        let mut tokens = Vec::new();
        for r in rows {
            tokens.push(r?);
        }
        Ok(tokens)
    }

    pub fn revoke_api_token(&self, id: &str) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute("UPDATE api_tokens SET revoked = 1 WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn find_token_by_hash(&self, token_hash: &str) -> Result<Option<super::api_tokens::ApiTokenDto>, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare(
            "SELECT id, name, token_prefix, scope, created_at, expires_at, last_used_at, revoked
             FROM api_tokens WHERE token_hash = ?1"
        )?;

        let mut rows = stmt.query(params![token_hash])?;
        if let Some(row) = rows.next()? {
            let revoked_int: i32 = row.get(7)?;
            Ok(Some(super::api_tokens::ApiTokenDto {
                id: row.get(0)?,
                name: row.get(1)?,
                token_prefix: row.get(2)?,
                scope: row.get(3)?,
                created_at: row.get(4)?,
                expires_at: row.get(5)?,
                last_used_at: row.get(6)?,
                revoked: revoked_int != 0,
            }))
        } else {
            Ok(None)
        }
    }

    pub fn touch_token_last_used(&self, id: &str) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute("UPDATE api_tokens SET last_used_at = ?1 WHERE id = ?2", params![now, id])?;
        Ok(())
    }

    // --- Security Audit Log ---
    pub fn insert_audit_log(&self, entry: &super::api_tokens::AuditLogEntry) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute(
            "INSERT INTO security_audit_log (id, timestamp, event, ip, details)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![entry.id, entry.timestamp, entry.event, entry.ip, entry.details],
        )?;
        Ok(())
    }

    pub fn list_audit_logs(&self, limit: usize) -> Result<Vec<super::api_tokens::AuditLogEntry>, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare(
            "SELECT id, timestamp, event, ip, details
             FROM security_audit_log ORDER BY timestamp DESC LIMIT ?1"
        )?;

        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(super::api_tokens::AuditLogEntry {
                id: row.get(0)?,
                timestamp: row.get(1)?,
                event: row.get(2)?,
                ip: row.get(3)?,
                details: row.get(4)?,
            })
        })?;

        let mut logs = Vec::new();
        for r in rows {
            logs.push(r?);
        }
        Ok(logs)
    }

    pub fn clear_audit_logs(&self) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        conn.execute("DELETE FROM security_audit_log", [])?;
        Ok(())
    }

    // --- TOTP Config ---
    pub fn get_totp_config(&self) -> Result<Option<super::totp_auth::TotpAuthConfig>, StorageError> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare(
            "SELECT id, enabled, secret, backup_codes, created_at, last_verified_at
             FROM totp_auth_config WHERE id = 'default'"
        )?;

        let mut rows = stmt.query([])?;
        if let Some(row) = rows.next()? {
            let enabled_int: i32 = row.get(1)?;
            let backup_codes_json: String = row.get(3)?;
            let backup_codes: Vec<String> = serde_json::from_str(&backup_codes_json).unwrap_or_default();
            Ok(Some(super::totp_auth::TotpAuthConfig {
                enabled: enabled_int != 0,
                secret: row.get(2)?,
                backup_codes,
                created_at: row.get(4)?,
                last_verified_at: row.get(5)?,
            }))
        } else {
            Ok(None)
        }
    }

    pub fn save_totp_config(&self, config: &super::totp_auth::TotpAuthConfig) -> Result<(), StorageError> {
        let conn = self.conn.lock();
        let backup_codes_json = serde_json::to_string(&config.backup_codes).unwrap_or_else(|_| "[]".to_string());
        conn.execute(
            "INSERT OR REPLACE INTO totp_auth_config (id, enabled, secret, backup_codes, created_at, last_verified_at)
             VALUES ('default', ?1, ?2, ?3, ?4, ?5)",
            params![
                if config.enabled { 1 } else { 0 },
                config.secret,
                backup_codes_json,
                config.created_at,
                config.last_verified_at
            ],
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
            group_name: None,
            sequential_mode: false,
            target_ratio: Some(1.5),
            max_seed_time_minutes: Some(1440),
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

    #[test]
    fn test_storage_rules_and_rss() {
        let storage = Storage::open_in_memory().unwrap();

        // Rules test
        let rule = crate::engine::rules::AutomationRule {
            id: "rule-1".to_string(),
            name: "ISO to Linux folder".to_string(),
            enabled: true,
            priority: 1,
            conditions: vec![crate::engine::rules::RuleCondition {
                field: crate::engine::rules::ConditionField::Extension,
                operator: crate::engine::rules::ConditionOperator::Equals,
                value: "iso".to_string(),
            }],
            actions: vec![crate::engine::rules::RuleAction {
                action_type: crate::engine::rules::ActionType::SetDir,
                value: "C:/ISOs".to_string(),
            }],
        };
        storage.save_rule(&rule).unwrap();

        let rules = storage.get_rules().unwrap();
        assert_eq!(rules.len(), 1);
        assert_eq!(rules[0].name, "ISO to Linux folder");

        // RSS Feeds test
        let feed = crate::engine::rss::RssFeed {
            id: "feed-1".to_string(),
            name: "Linux Distros".to_string(),
            url: "https://distrowatch.com/rss".to_string(),
            filter_regex: Some("(?i)ubuntu".to_string()),
            target_dir: Some("C:/ISOs/Ubuntu".to_string()),
            category: Some("OS".to_string()),
            check_interval_mins: 15,
            last_checked: None,
            enabled: true,
        };
        storage.save_rss_feed(&feed).unwrap();

        let feeds = storage.get_rss_feeds().unwrap();
        assert_eq!(feeds.len(), 1);
        assert_eq!(feeds[0].name, "Linux Distros");

        // RSS Items deduplication test
        let item = crate::engine::rss::RssItem {
            guid: "distro-24.04".to_string(),
            title: "Ubuntu 24.04 Released".to_string(),
            link: "https://ubuntu.com/download".to_string(),
            pub_date: None,
            enclosure_url: Some("https://ubuntu.com/ubuntu-24.04.iso".to_string()),
            enclosure_length: Some(4000000000),
        };
        assert!(!storage.is_rss_item_seen("feed-1", &item.guid).unwrap());
        storage.mark_rss_item_seen("feed-1", &item, true).unwrap();
        assert!(storage.is_rss_item_seen("feed-1", &item.guid).unwrap());

        // Deletion
        storage.delete_rule("rule-1").unwrap();
        assert!(storage.get_rules().unwrap().is_empty());

        storage.delete_rss_feed("feed-1").unwrap();
        assert!(storage.get_rss_feeds().unwrap().is_empty());
    }
}
