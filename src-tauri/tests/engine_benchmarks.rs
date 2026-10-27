use std::io::Write;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Instant;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

use hyper_download_manager_lib::engine::{
    compute_file_sha256, AppSettings, DownloadEngine, Storage,
};

/// Mock HTTP server supporting Range requests (206 Partial Content) for reproducible benchmarks
async fn start_mock_range_server(file_data: Arc<Vec<u8>>) -> (SocketAddr, tokio::sync::oneshot::Sender<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let (shutdown_tx, mut shutdown_rx) = tokio::sync::oneshot::channel::<()>();

    tokio::spawn(async move {
        loop {
            tokio::select! {
                _ = &mut shutdown_rx => {
                    break;
                }
                accept_res = listener.accept() => {
                    if let Ok((mut stream, _)) = accept_res {
                        let data = Arc::clone(&file_data);
                        tokio::spawn(async move {
                            let mut buf = [0u8; 4096];
                            let n = match stream.read(&mut buf).await {
                                Ok(n) if n > 0 => n,
                                _ => return,
                            };
                            let req = String::from_utf8_lossy(&buf[..n]);
                            let total_len = data.len() as u64;

                            if req.starts_with("HEAD ") {
                                let head_resp = format!(
                                    "HTTP/1.1 200 OK\r\n\
                                     Content-Length: {}\r\n\
                                     Accept-Ranges: bytes\r\n\
                                     Content-Type: application/octet-stream\r\n\
                                     ETag: \"benchmark-etag-123\"\r\n\
                                     Connection: close\r\n\r\n",
                                    total_len
                                );
                                let _ = stream.write_all(head_resp.as_bytes()).await;
                                let _ = stream.shutdown().await;
                                return;
                            }

                            // Case-insensitive check for Range: bytes=start-end
                            let mut range_bounds: Option<(u64, u64)> = None;
                            for line in req.lines() {
                                let trimmed = line.trim();
                                let lower = trimmed.to_lowercase();
                                if let Some(val) = lower.strip_prefix("range: bytes=") {
                                    let parts: Vec<&str> = val.split('-').collect();
                                    if parts.len() == 2 {
                                        let start = parts[0].trim().parse::<u64>().unwrap_or(0);
                                        let end = parts[1].trim().parse::<u64>().unwrap_or(total_len.saturating_sub(1));
                                        range_bounds = Some((start, end.min(total_len.saturating_sub(1))));
                                    }
                                }
                            }

                            if let Some((start, end)) = range_bounds {
                                let chunk_len = end - start + 1;
                                let headers = format!(
                                    "HTTP/1.1 206 Partial Content\r\n\
                                     Content-Range: bytes {}-{}/{}\r\n\
                                     Content-Length: {}\r\n\
                                     Accept-Ranges: bytes\r\n\
                                     Content-Type: application/octet-stream\r\n\
                                     Connection: close\r\n\r\n",
                                    start, end, total_len, chunk_len
                                );
                                let _ = stream.write_all(headers.as_bytes()).await;
                                if (start as usize) < data.len() {
                                    let end_idx = (end as usize + 1).min(data.len());
                                    let slice = &data[start as usize..end_idx];
                                    let _ = stream.write_all(slice).await;
                                }
                                let _ = stream.shutdown().await;
                            } else {
                                let headers = format!(
                                    "HTTP/1.1 200 OK\r\n\
                                     Content-Length: {}\r\n\
                                     Accept-Ranges: bytes\r\n\
                                     Content-Type: application/octet-stream\r\n\
                                     Connection: close\r\n\r\n",
                                    total_len
                                );
                                let _ = stream.write_all(headers.as_bytes()).await;
                                let _ = stream.write_all(&data).await;
                                let _ = stream.shutdown().await;
                            }
                        });
                    }
                }
            }
        }
    });

    (addr, shutdown_tx)
}

#[tokio::test]
async fn test_benchmark_multi_stream_comparison() {
    let test_size = 4 * 1024 * 1024; // 4 MB
    let mut data = Vec::with_capacity(test_size);
    for i in 0..test_size {
        data.push(((i * 31 + 17) % 256) as u8);
    }
    let data_arc = Arc::new(data);

    let (server_addr, _shutdown) = start_mock_range_server(Arc::clone(&data_arc)).await;
    let base_url = format!("http://{}/benchmark-file.bin", server_addr);

    let temp_expected_file = std::env::temp_dir().join(format!("hdm_expected_{}.bin", uuid::Uuid::new_v4()));
    {
        let mut f = std::fs::File::create(&temp_expected_file).unwrap();
        f.write_all(&data_arc).unwrap();
    }
    let expected_hash = compute_file_sha256(&temp_expected_file).unwrap();
    let _ = std::fs::remove_file(&temp_expected_file);

    println!("\n============================================================");
    println!(" BENCHMARK HYPER DOWNLOAD MANAGER : 1, 4, 8, 16, 32, 64 FLUX");
    println!(" Taille de test : {} Mo | Hash : {}", test_size / (1024 * 1024), expected_hash);
    println!("============================================================");

    let stream_configs = [1, 4, 8, 16, 32, 64];

    for &streams in &stream_configs {
        let db_path = std::env::temp_dir().join(format!("hdm_bench_{}.db", uuid::Uuid::new_v4()));
        let storage = Arc::new(Storage::open_or_create(&db_path).unwrap());
        let mut settings = AppSettings::default();
        let target_dir = std::env::temp_dir().join(format!("hdm_target_{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&target_dir).unwrap();
        settings.download_dir = target_dir.to_string_lossy().to_string();

        let engine = DownloadEngine::new(storage, settings);

        let t0 = Instant::now();
        let id = engine
            .add_download(
                base_url.clone(),
                Some(target_dir.to_string_lossy().to_string()),
                Some(streams),
                Some(expected_hash.clone()),
                true,
            )
            .await
            .unwrap();

        let max_wait = std::time::Duration::from_secs(10);
        let start_wait = Instant::now();

        loop {
            tokio::time::sleep(std::time::Duration::from_millis(20)).await;
            if let Some(item) = engine.get_download(&id) {
                if item.status == hyper_download_manager_lib::engine::types::DownloadStatus::Completed {
                    break;
                }
            }
            if start_wait.elapsed() > max_wait {
                panic!("Timeout reached for {} streams", streams);
            }
        }

        let elapsed = t0.elapsed();
        let mb = (test_size as f64) / (1024.0 * 1024.0);
        let throughput_mb_s = mb / elapsed.as_secs_f64();

        let dl_item = engine.get_download(&id).unwrap();
        let downloaded_file = std::path::PathBuf::from(&dl_item.dest_path);
        let downloaded_hash = compute_file_sha256(&downloaded_file).unwrap();
        assert_eq!(downloaded_hash, expected_hash, "Hash mismatch for {} streams", streams);

        println!(
            " Flux: {:2} | Durée: {:>6.2?} | Débit: {:>7.2} Mo/s | Intégrité SHA-256: VALIDÉE",
            streams, elapsed, throughput_mb_s
        );

        let _ = std::fs::remove_dir_all(&target_dir);
        let _ = std::fs::remove_file(&db_path);
    }
    println!("============================================================\n");
}

#[tokio::test]
async fn test_interruption_and_resumption_consistency() {
    let test_size = 2 * 1024 * 1024;
    let mut data = Vec::with_capacity(test_size);
    for i in 0..test_size {
        data.push(((i * 7 + 3) % 256) as u8);
    }
    let data_arc = Arc::new(data);

    let (server_addr, _shutdown) = start_mock_range_server(Arc::clone(&data_arc)).await;
    let base_url = format!("http://{}/resumption-file.bin", server_addr);

    let db_path = std::env::temp_dir().join(format!("hdm_resume_{}.db", uuid::Uuid::new_v4()));
    let storage = Arc::new(Storage::open_or_create(&db_path).unwrap());
    let mut settings = AppSettings::default();
    let target_dir = std::env::temp_dir().join(format!("hdm_resume_target_{}", uuid::Uuid::new_v4()));
    std::fs::create_dir_all(&target_dir).unwrap();
    settings.download_dir = target_dir.to_string_lossy().to_string();

    let engine = Arc::new(DownloadEngine::new(Arc::clone(&storage), settings));

    let id = engine
        .add_download(
            base_url.clone(),
            Some(target_dir.to_string_lossy().to_string()),
            Some(4),
            None,
            true,
        )
        .await
        .unwrap();

    // Pause mid-download
    tokio::time::sleep(std::time::Duration::from_millis(20)).await;
    let _ = engine.pause_download(&id);

    tokio::time::sleep(std::time::Duration::from_millis(50)).await;

    // Resume
    engine.start_download(&id).await.unwrap();

    let max_wait = std::time::Duration::from_secs(10);
    let start_wait = Instant::now();
    loop {
        tokio::time::sleep(std::time::Duration::from_millis(30)).await;
        if let Some(item) = engine.get_download(&id) {
            if item.status == hyper_download_manager_lib::engine::types::DownloadStatus::Completed {
                break;
            }
        }
        if start_wait.elapsed() > max_wait {
            panic!("Timeout waiting for resumption completion");
        }
    }

    let completed_item = engine.get_download(&id).unwrap();
    let downloaded_file = std::path::PathBuf::from(&completed_item.dest_path);
    let downloaded_bytes = std::fs::read(&downloaded_file).unwrap();

    assert_eq!(downloaded_bytes.len(), data_arc.len());
    assert_eq!(&downloaded_bytes, &*data_arc, "Reprise : données corrompues après pause !");
    println!("Reprise après interruption validée : 100% cohérence octet par octet !");

    let _ = std::fs::remove_dir_all(&target_dir);
    let _ = std::fs::remove_file(&db_path);
}
