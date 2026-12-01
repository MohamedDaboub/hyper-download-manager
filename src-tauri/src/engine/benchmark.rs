use std::net::SocketAddr;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NetworkPingTarget {
    pub name: String,
    pub host: String,
    pub latency_ms: f64,
    pub status: String, // "ok" | "unreachable"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NetworkPingReport {
    pub avg_latency_ms: f64,
    pub min_latency_ms: f64,
    pub max_latency_ms: f64,
    pub jitter_ms: f64,
    pub packet_loss_pct: f64,
    pub targets: Vec<NetworkPingTarget>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreamBenchmarkLevel {
    pub streams: usize,
    pub duration_ms: u64,
    pub transferred_bytes: u64,
    pub speed_mbps: f64,
    pub speed_mb_s: f64,
    pub speedup_pct: f64,
    pub efficiency_pct: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConcurrencyBenchmarkLevel {
    pub concurrent_downloads: usize,
    pub total_speed_mbps: f64,
    pub total_speed_mb_s: f64,
    pub avg_speed_per_download_mb_s: f64,
    pub saturation_reached: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BenchmarkProgressEvent {
    pub phase: String, // "ping" | "selecting_server" | "multi_stream" | "concurrency" | "completed"
    pub streams: Option<usize>,
    pub concurrent_downloads: Option<usize>,
    pub live_speed_mb_s: f64,
    pub live_speed_mbps: f64,
    pub step_progress_pct: f64,
    pub server_name: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BenchmarkReport {
    pub id: String,
    pub timestamp: String,
    pub mode: String,
    pub ping: NetworkPingReport,
    pub stream_levels: Vec<StreamBenchmarkLevel>,
    pub concurrency_levels: Vec<ConcurrencyBenchmarkLevel>,
    pub peak_speed_mbps: f64,
    pub peak_speed_mb_s: f64,
    pub baseline_speed_mb_s: f64,
    pub speedup_multiplier: f64,
    pub optimal_streams: usize,
    pub optimal_concurrent_downloads: usize,
    pub connection_tier: String,
    pub recommendations: Vec<String>,
    #[serde(default)]
    pub server_used: String,
    #[serde(default)]
    pub is_live_internet: bool,
    #[serde(default)]
    pub isp_info: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BenchmarkRunOptions {
    pub mode: Option<String>, // "quick", "standard", "extreme", "local"
    pub custom_url: Option<String>,
    pub max_streams: Option<usize>,
    pub test_bytes: Option<u64>,
}

#[derive(Debug, Clone)]
enum TargetSource {
    /// Standard HTTP server supporting Range: bytes=start-end over a large static binary
    RangeUrl { url: String, total_size: u64 },
    /// Cloudflare dynamic payload endpoint (?bytes=N)
    CloudflareEdge,
    /// Ephemeral local loopback test server
    LocalServer { url: String, total_size: u64 },
}

/// Start an ephemeral in-memory Range server to test local/hardware multi-stream scaling without internet variance
pub async fn start_ephemeral_benchmark_server(data_size: usize) -> (SocketAddr, tokio::sync::oneshot::Sender<()>) {
    let mut data = Vec::with_capacity(data_size);
    for i in 0..data_size {
        data.push(((i * 37 + 13) % 256) as u8);
    }
    let data_arc = Arc::new(data);

    let listener = TcpListener::bind("127.0.0.1:0").await.expect("Failed to bind benchmark listener");
    let addr = listener.local_addr().unwrap();
    let (shutdown_tx, mut shutdown_rx) = tokio::sync::oneshot::channel::<()>();

    tokio::spawn(async move {
        loop {
            tokio::select! {
                _ = &mut shutdown_rx => break,
                accept_res = listener.accept() => {
                    if let Ok((mut stream, _)) = accept_res {
                        let data = Arc::clone(&data_arc);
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
                                    "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\nContent-Type: application/octet-stream\r\nConnection: close\r\n\r\n",
                                    total_len
                                );
                                let _ = stream.write_all(head_resp.as_bytes()).await;
                                let _ = stream.shutdown().await;
                                return;
                            }

                            let mut range_bounds: Option<(u64, u64)> = None;
                            for line in req.lines() {
                                let lower = line.trim().to_lowercase();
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
                                let chunk_len = end.saturating_sub(start) + 1;
                                let headers = format!(
                                    "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes {}-{}/{}\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\nContent-Type: application/octet-stream\r\nConnection: close\r\n\r\n",
                                    start, end, total_len, chunk_len
                                );
                                let _ = stream.write_all(headers.as_bytes()).await;
                                if (start as usize) < data.len() {
                                    let end_idx = (end as usize + 1).min(data.len());
                                    let _ = stream.write_all(&data[start as usize..end_idx]).await;
                                }
                                let _ = stream.shutdown().await;
                            } else {
                                let headers = format!(
                                    "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\nContent-Type: application/octet-stream\r\nConnection: close\r\n\r\n",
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

/// Measures genuine RTT latency and jitter against distributed Anycast / CDN endpoints.
/// Uses a connection warmup followed by keep-alive probes so TLS handshakes don't skew RTT.
pub async fn measure_ping_and_jitter() -> NetworkPingReport {
    let endpoints = vec![
        ("Cloudflare Anycast", "https://1.1.1.1/cdn-cgi/trace"),
        ("Google Edge", "https://www.google.com/generate_204"),
        ("Quad9 Global DNS", "https://dns.quad9.net/"),
        ("OVH Proof Backbone", "https://proof.ovh.net/"),
    ];

    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_millis(2500))
        .timeout(Duration::from_millis(3000))
        .pool_max_idle_per_host(4)
        .tcp_nodelay(true)
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());

    let mut targets = Vec::new();
    let mut all_samples: Vec<f64> = Vec::new();
    let mut total_probes = 0usize;
    let mut failed_probes = 0usize;

    for (name, url) in endpoints {
        // Warmup request to establish DNS + TCP + TLS session
        let warmup_ok = client.head(url).send().await.is_ok();
        let mut target_samples = Vec::new();

        for _ in 0..3 {
            total_probes += 1;
            let t0 = Instant::now();
            let res = if warmup_ok {
                client.head(url).send().await
            } else {
                client.get(url).send().await
            };
            let elapsed_ms = t0.elapsed().as_secs_f64() * 1000.0;

            match res {
                Ok(resp) if resp.status().as_u16() < 500 => {
                    target_samples.push(elapsed_ms);
                    all_samples.push(elapsed_ms);
                }
                _ => {
                    failed_probes += 1;
                }
            }
        }

        if target_samples.is_empty() {
            targets.push(NetworkPingTarget {
                name: name.to_string(),
                host: url.to_string(),
                latency_ms: 0.0,
                status: "unreachable".to_string(),
            });
        } else {
            // Take median/average of warm probes for clean reading
            target_samples.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
            let avg_target = target_samples.iter().sum::<f64>() / (target_samples.len() as f64);
            targets.push(NetworkPingTarget {
                name: name.to_string(),
                host: url.to_string(),
                latency_ms: (avg_target * 10.0).round() / 10.0,
                status: "ok".to_string(),
            });
        }
    }

    if all_samples.is_empty() {
        return NetworkPingReport {
            avg_latency_ms: 0.0,
            min_latency_ms: 0.0,
            max_latency_ms: 0.0,
            jitter_ms: 0.0,
            packet_loss_pct: 100.0,
            targets,
        };
    }

    let min = all_samples.iter().cloned().fold(f64::INFINITY, f64::min);
    let max = all_samples.iter().cloned().fold(0.0, f64::max);
    let avg = all_samples.iter().sum::<f64>() / (all_samples.len() as f64);

    // Real consecutive RTT jitter (RFC 3550 style mean delta)
    let mut diff_sum = 0.0;
    let mut diff_count = 0;
    for i in 1..all_samples.len() {
        diff_sum += (all_samples[i] - all_samples[i - 1]).abs();
        diff_count += 1;
    }
    let jitter = if diff_count > 0 { diff_sum / (diff_count as f64) } else { 0.0 };
    let loss_pct = if total_probes > 0 {
        (failed_probes as f64 / total_probes as f64) * 100.0
    } else {
        0.0
    };

    NetworkPingReport {
        avg_latency_ms: (avg * 10.0).round() / 10.0,
        min_latency_ms: (min * 10.0).round() / 10.0,
        max_latency_ms: (max * 10.0).round() / 10.0,
        jitter_ms: (jitter * 10.0).round() / 10.0,
        packet_loss_pct: (loss_pct * 10.0).round() / 10.0,
        targets,
    }
}

/// Probes Cloudflare edge metadata headers to identify the nearest CDN PoP & user city/ASN
async fn detect_cloudflare_edge_info() -> Option<String> {
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_millis(2000))
        .timeout(Duration::from_millis(2500))
        .build()
        .ok()?;

    let resp = client.get("https://speed.cloudflare.com/__down?bytes=1024").send().await.ok()?;
    let headers = resp.headers();
    let colo = headers.get("cf-meta-colo").and_then(|v| v.to_str().ok()).unwrap_or("");
    let city = headers.get("cf-meta-city").and_then(|v| v.to_str().ok()).unwrap_or("");
    let asn = headers.get("cf-meta-asn").and_then(|v| v.to_str().ok()).unwrap_or("");
    let decoded_city = city.replace("%20", " ");

    if !colo.is_empty() || !asn.is_empty() {
        let mut parts = Vec::new();
        if !colo.is_empty() {
            parts.push(format!("Edge {}", colo));
        }
        if !decoded_city.is_empty() {
            parts.push(decoded_city);
        }
        if !asn.is_empty() {
            parts.push(format!("AS{}", asn));
        }
        return Some(parts.join(" • "));
    }
    None
}

/// Selects the best real internet CDN target (or user's custom URL)
async fn select_real_target(
    custom_url: Option<&str>,
    http1_client: &reqwest::Client,
) -> Result<(String, TargetSource), String> {
    if let Some(raw) = custom_url {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            let probe = http1_client
                .get(trimmed)
                .header("Range", "bytes=0-1023")
                .timeout(Duration::from_secs(5))
                .send()
                .await
                .map_err(|e| format!("URL personnalisée inaccessible : {}", e))?;

            if !probe.status().is_success() {
                return Err(format!("L'URL personnalisée a répondu HTTP {}", probe.status()));
            }

            let mut total_size = 100 * 1024 * 1024u64;
            if probe.status() == reqwest::StatusCode::PARTIAL_CONTENT {
                if let Some(cr) = probe.headers().get("content-range").and_then(|v| v.to_str().ok()) {
                    if let Some(slash) = cr.rfind('/') {
                        if let Ok(parsed) = cr[slash + 1..].trim().parse::<u64>() {
                            total_size = parsed;
                        }
                    }
                }
            } else if let Some(cl) = probe.headers().get("content-length").and_then(|v| v.to_str().ok()) {
                if let Ok(parsed) = cl.trim().parse::<u64>() {
                    total_size = parsed;
                }
            }

            let domain = url::Url::parse(trimmed)
                .ok()
                .and_then(|u| u.host_str().map(|s| s.to_string()))
                .unwrap_or_else(|| "Serveur personnalisé".to_string());

            return Ok((
                format!("URL personnalisée ({})", domain),
                TargetSource::RangeUrl {
                    url: trimmed.to_string(),
                    total_size: total_size.max(1024 * 1024),
                },
            ));
        }
    }

    // Priority 1: OVH Proof 100MB (true HTTP 206 Range across multi-socket TCP connections)
    let ovh_candidates = [
        ("OVH Backbone EU (proof.ovh.net)", "https://proof.ovh.net/files/100Mb.dat", 104_857_600u64),
        ("OVH Backbone NA (proof.ovh.ca)", "https://proof.ovh.ca/files/100Mb.dat", 104_857_600u64),
        ("CacheFly Global CDN (100MB)", "https://cachefly.cachefly.net/100mb.test", 104_857_600u64),
    ];

    for (label, url, default_sz) in ovh_candidates {
        if let Ok(resp) = http1_client
            .get(url)
            .header("Range", "bytes=0-1023")
            .timeout(Duration::from_secs(3))
            .send()
            .await
        {
            if resp.status() == reqwest::StatusCode::PARTIAL_CONTENT {
                let mut total_size = default_sz;
                if let Some(cr) = resp.headers().get("content-range").and_then(|v| v.to_str().ok()) {
                    if let Some(slash) = cr.rfind('/') {
                        if let Ok(parsed) = cr[slash + 1..].trim().parse::<u64>() {
                            total_size = parsed;
                        }
                    }
                }
                return Ok((
                    label.to_string(),
                    TargetSource::RangeUrl {
                        url: url.to_string(),
                        total_size,
                    },
                ));
            }
        }
    }

    // Priority 2: Cloudflare Anycast Speed Edge
    if let Ok(resp) = http1_client
        .get("https://speed.cloudflare.com/__down?bytes=1024")
        .timeout(Duration::from_secs(3))
        .send()
        .await
    {
        if resp.status().is_success() {
            return Ok(("Cloudflare Global Speed Edge".to_string(), TargetSource::CloudflareEdge));
        }
    }

    Err("Aucun serveur de test Internet accessible (vérifiez votre connexion Internet, ou sélectionnez le mode « Moteur Loopback » pour tester le moteur en local).".to_string())
}

/// Runs a time-boxed multi-socket HTTP download wave and streams genuine measured speed in real time
async fn run_timed_transfer_wave<F>(
    client: &reqwest::Client,
    target: &TargetSource,
    connections: usize,
    duration_window: Duration,
    max_bytes_for_local: Option<u64>,
    phase: &str,
    streams_label: Option<usize>,
    concurrency_label: Option<usize>,
    server_name: &str,
    progress_cb: &F,
) -> (u64, u64, f64, f64)
where
    F: Fn(BenchmarkProgressEvent) + Send + Sync,
{
    let total_bytes = Arc::new(AtomicU64::new(0));
    let stop_flag = Arc::new(AtomicBool::new(false));
    let t_start = Instant::now();

    let mut handles = Vec::with_capacity(connections);

    for i in 0..connections {
        let c = client.clone();
        let src = target.clone();
        let bytes_counter = Arc::clone(&total_bytes);
        let stop = Arc::clone(&stop_flag);

        handles.push(tokio::spawn(async move {
            while !stop.load(Ordering::Relaxed) {
                let req = match &src {
                    TargetSource::RangeUrl { url, total_size } => {
                        let span = (*total_size / (connections.max(1) as u64)).max(1024 * 1024);
                        let start = ((i as u64) * span) % (*total_size);
                        let end = (start + span - 1).min(total_size.saturating_sub(1));
                        c.get(url).header("Range", format!("bytes={}-{}", start, end))
                    }
                    TargetSource::CloudflareEdge => {
                        // 25 MB slice per request over independent HTTP/1.1 TCP connections
                        c.get("https://speed.cloudflare.com/__down?bytes=26214400")
                    }
                    TargetSource::LocalServer { url, total_size } => {
                        let effective = max_bytes_for_local.unwrap_or(*total_size);
                        let chunk = effective / (connections.max(1) as u64);
                        let start = (i as u64) * chunk;
                        let end = if i == connections - 1 {
                            effective.saturating_sub(1)
                        } else {
                            ((i as u64) + 1) * chunk - 1
                        };
                        c.get(url).header("Range", format!("bytes={}-{}", start, end))
                    }
                };

                match req.send().await {
                    Ok(resp) if resp.status().is_success() => {
                        let mut stream = resp.bytes_stream();
                        while let Some(chunk_res) = stream.next().await {
                            if stop.load(Ordering::Relaxed) {
                                break;
                            }
                            if let Ok(chunk) = chunk_res {
                                bytes_counter.fetch_add(chunk.len() as u64, Ordering::Relaxed);
                            } else {
                                break;
                            }
                        }
                    }
                    _ => break,
                }

                // Loopback test completes after 1 pass of its exact test_size buffer
                if matches!(src, TargetSource::LocalServer { .. }) {
                    break;
                }
            }
        }));
    }

    // Live telemetry sampler & deadline controller
    let is_local = matches!(target, TargetSource::LocalServer { .. });
    let mut last_sample_time = Instant::now();
    let mut last_sample_bytes = 0u64;
    let mut warmup_bytes = 0u64;
    let mut warmup_captured = false;
    let warmup_threshold = Duration::from_millis(250);

    loop {
        tokio::time::sleep(Duration::from_millis(120)).await;
        let elapsed = t_start.elapsed();
        let current_bytes = total_bytes.load(Ordering::Relaxed);

        if !warmup_captured && elapsed >= warmup_threshold {
            warmup_bytes = current_bytes;
            warmup_captured = true;
        }

        let dt = last_sample_time.elapsed().as_secs_f64().max(0.01);
        let d_bytes = current_bytes.saturating_sub(last_sample_bytes);
        let instant_mb_s = ((d_bytes as f64) / (1024.0 * 1024.0)) / dt;
        let avg_so_far_mb_s = ((current_bytes as f64) / (1024.0 * 1024.0)) / elapsed.as_secs_f64().max(0.05);
        let live_mb_s = if instant_mb_s > 0.01 {
            instant_mb_s * 0.6 + avg_so_far_mb_s * 0.4
        } else {
            avg_so_far_mb_s
        };

        last_sample_time = Instant::now();
        last_sample_bytes = current_bytes;

        let step_pct = ((elapsed.as_secs_f64() / duration_window.as_secs_f64()) * 100.0).min(100.0);

        progress_cb(BenchmarkProgressEvent {
            phase: phase.to_string(),
            streams: streams_label,
            concurrent_downloads: concurrency_label,
            live_speed_mb_s: (live_mb_s * 100.0).round() / 100.0,
            live_speed_mbps: (live_mb_s * 8.0 * 100.0).round() / 100.0,
            step_progress_pct: step_pct,
            server_name: Some(server_name.to_string()),
            message: if let Some(s) = streams_label {
                format!("Mesure réelle sur {} ({} flux TCP)...", server_name, s)
            } else if let Some(c) = concurrency_label {
                format!("Test de saturation ({} téléchargements simultanés)...", c)
            } else {
                format!("Test de débit en cours sur {}...", server_name)
            },
        });

        let all_finished = handles.iter().all(|h| h.is_finished());
        if all_finished || (!is_local && elapsed >= duration_window) || (is_local && elapsed >= duration_window * 2) {
            stop_flag.store(true, Ordering::Relaxed);
            break;
        }
    }

    for h in handles {
        h.abort();
        let _ = h.await;
    }

    let elapsed = t_start.elapsed();
    let total_transferred = total_bytes.load(Ordering::Relaxed);
    let total_ms = elapsed.as_millis() as u64;

    // Steady-state throughput (excludes initial 250ms TCP slow-start when window >= 900ms on WAN)
    let speed_mb_s = if !is_local && warmup_captured && elapsed > Duration::from_millis(900) {
        let steady_secs = (elapsed - warmup_threshold).as_secs_f64().max(0.1);
        let steady_bytes = total_transferred.saturating_sub(warmup_bytes);
        if steady_bytes > 0 {
            ((steady_bytes as f64) / (1024.0 * 1024.0)) / steady_secs
        } else {
            ((total_transferred as f64) / (1024.0 * 1024.0)) / elapsed.as_secs_f64().max(0.001)
        }
    } else {
        ((total_transferred as f64) / (1024.0 * 1024.0)) / elapsed.as_secs_f64().max(0.001)
    };

    let speed_mbps = speed_mb_s * 8.0;
    (total_ms, total_transferred, speed_mb_s, speed_mbps)
}

/// Runs progressive multi-stream and concurrent download benchmark (real internet or local loopback)
pub async fn run_multi_stream_benchmark(opts: BenchmarkRunOptions) -> Result<BenchmarkReport, String> {
    run_multi_stream_benchmark_with_progress(opts, |_| {}).await
}

/// Runs benchmark while reporting real-time telemetry events
pub async fn run_multi_stream_benchmark_with_progress<F>(
    opts: BenchmarkRunOptions,
    progress_cb: F,
) -> Result<BenchmarkReport, String>
where
    F: Fn(BenchmarkProgressEvent) + Send + Sync,
{
    let mode = opts.mode.unwrap_or_else(|| "standard".to_string());
    let is_local = mode == "local";

    progress_cb(BenchmarkProgressEvent {
        phase: "ping".to_string(),
        streams: None,
        concurrent_downloads: None,
        live_speed_mb_s: 0.0,
        live_speed_mbps: 0.0,
        step_progress_pct: 5.0,
        server_name: None,
        message: "Mesure réelle de la latence (RTT), gigue et perte de paquets...".to_string(),
    });

    let ping_report = measure_ping_and_jitter().await;

    // HTTP/1.1 client with multi-socket connection pooling so N streams open N real TCP connections
    let http1_client = reqwest::Client::builder()
        .http1_only()
        .connect_timeout(Duration::from_secs(6))
        .timeout(Duration::from_secs(25))
        .pool_max_idle_per_host(64)
        .tcp_nodelay(true)
        .user_agent("HyperDownloadManager/1.0 Benchmark")
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());

    let mut _local_shutdown: Option<tokio::sync::oneshot::Sender<()>> = None;
    let mut isp_info: Option<String> = None;

    let (server_used, target_source) = if is_local {
        let test_size = opts.test_bytes.unwrap_or(16 * 1024 * 1024) as usize;
        let (addr, shutdown) = start_ephemeral_benchmark_server(test_size).await;
        _local_shutdown = Some(shutdown);
        (
            format!("Boucle locale CPU/RAM (127.0.0.1:{})", addr.port()),
            TargetSource::LocalServer {
                url: format!("http://{}/bench.bin", addr),
                total_size: test_size as u64,
            },
        )
    } else {
        progress_cb(BenchmarkProgressEvent {
            phase: "selecting_server".to_string(),
            streams: None,
            concurrent_downloads: None,
            live_speed_mb_s: 0.0,
            live_speed_mbps: 0.0,
            step_progress_pct: 12.0,
            server_name: None,
            message: "Sélection du serveur CDN haute capacité le plus proche...".to_string(),
        });

        isp_info = detect_cloudflare_edge_info().await;
        select_real_target(opts.custom_url.as_deref(), &http1_client).await?
    };

    let stream_steps = match mode.as_str() {
        "quick" => vec![1, 4, 8, 16],
        "extreme" => vec![1, 2, 4, 8, 16, 32, 64],
        "local" => vec![1, 4, 8, 16],
        _ => vec![1, 4, 8, 16, 32],
    };

    let wave_duration = match mode.as_str() {
        "quick" => Duration::from_millis(1600),
        "extreme" => Duration::from_millis(2800),
        "local" => Duration::from_millis(1200),
        _ => Duration::from_millis(2200),
    };

    let mut stream_levels = Vec::new();
    let mut baseline_speed_mb_s = 0.0;

    for &streams in &stream_steps {
        let (duration_ms, transferred_bytes, speed_mb_s, speed_mbps) = run_timed_transfer_wave(
            &http1_client,
            &target_source,
            streams,
            wave_duration,
            opts.test_bytes,
            "multi_stream",
            Some(streams),
            None,
            &server_used,
            &progress_cb,
        )
        .await;

        if streams == 1 {
            baseline_speed_mb_s = speed_mb_s;
        }

        let speedup_pct = if baseline_speed_mb_s > 0.0 {
            (((speed_mb_s / baseline_speed_mb_s) - 1.0) * 100.0).max(0.0)
        } else {
            0.0
        };

        let efficiency_pct = if baseline_speed_mb_s > 0.0 {
            ((speed_mb_s / (baseline_speed_mb_s * streams as f64)) * 100.0).min(100.0)
        } else {
            100.0
        };

        stream_levels.push(StreamBenchmarkLevel {
            streams,
            duration_ms,
            transferred_bytes,
            speed_mbps: (speed_mbps * 100.0).round() / 100.0,
            speed_mb_s: (speed_mb_s * 100.0).round() / 100.0,
            speedup_pct: (speedup_pct * 10.0).round() / 10.0,
            efficiency_pct: (efficiency_pct * 10.0).round() / 10.0,
        });
    }

    // Measure Concurrency Scaling: 1, 2, 4, 8 concurrent downloads (using 2 streams per download)
    let concurrency_steps = vec![1, 2, 4, 8];
    let concurrency_window = match mode.as_str() {
        "quick" => Duration::from_millis(1300),
        "local" => Duration::from_millis(800),
        _ => Duration::from_millis(1800),
    };
    let mut concurrency_levels = Vec::new();
    let mut max_total_speed = 0.0;

    for &concurrency in &concurrency_steps {
        let sockets_per_dl = if concurrency <= 4 { 2 } else { 1 };
        let total_sockets = concurrency * sockets_per_dl;

        let (_, _, total_speed_mb_s, total_speed_mbps) = run_timed_transfer_wave(
            &http1_client,
            &target_source,
            total_sockets,
            concurrency_window,
            Some(opts.test_bytes.unwrap_or(4 * 1024 * 1024)),
            "concurrency",
            None,
            Some(concurrency),
            &server_used,
            &progress_cb,
        )
        .await;

        let avg_speed_per_download_mb_s = total_speed_mb_s / (concurrency as f64);

        let saturation = if max_total_speed > 0.0 {
            total_speed_mb_s <= max_total_speed * 1.05
        } else {
            false
        };

        if total_speed_mb_s > max_total_speed {
            max_total_speed = total_speed_mb_s;
        }

        concurrency_levels.push(ConcurrencyBenchmarkLevel {
            concurrent_downloads: concurrency,
            total_speed_mbps: (total_speed_mbps * 100.0).round() / 100.0,
            total_speed_mb_s: (total_speed_mb_s * 100.0).round() / 100.0,
            avg_speed_per_download_mb_s: (avg_speed_per_download_mb_s * 100.0).round() / 100.0,
            saturation_reached: saturation,
        });
    }

    let best_stream_level = stream_levels
        .iter()
        .max_by(|a, b| a.speed_mb_s.partial_cmp(&b.speed_mb_s).unwrap_or(std::cmp::Ordering::Equal))
        .cloned()
        .unwrap_or(StreamBenchmarkLevel {
            streams: 8,
            duration_ms: 0,
            transferred_bytes: 0,
            speed_mbps: 0.0,
            speed_mb_s: 0.0,
            speedup_pct: 0.0,
            efficiency_pct: 0.0,
        });

    let peak_speed_mb_s = best_stream_level.speed_mb_s;
    let peak_speed_mbps = best_stream_level.speed_mbps;
    let multiplier = if baseline_speed_mb_s > 0.0 {
        peak_speed_mb_s / baseline_speed_mb_s
    } else {
        1.0
    };

    // Choose optimal stream count with diminishing returns threshold (>= 95% of peak speed with fewest sockets)
    let optimal_streams = stream_levels
        .iter()
        .find(|lvl| lvl.speed_mb_s >= peak_speed_mb_s * 0.95)
        .map(|lvl| lvl.streams)
        .unwrap_or(best_stream_level.streams)
        .min(32);

    let optimal_concurrency = concurrency_levels
        .iter()
        .filter(|c| !c.saturation_reached)
        .last()
        .map(|c| c.concurrent_downloads)
        .unwrap_or(3)
        .min(6);

    let connection_tier = if is_local {
        "Boucle Locale (Test Matériel RAM/TCP)".to_string()
    } else if peak_speed_mbps >= 1500.0 {
        "Fibre Multi-Gigabit (1.5+ Gbps)".to_string()
    } else if peak_speed_mbps >= 800.0 {
        "Fibre Gigabit 1 Gbps+ (Très Haute Performance)".to_string()
    } else if peak_speed_mbps >= 350.0 {
        "Fibre Optique 500 Mbps (Débit Très Élevé)".to_string()
    } else if peak_speed_mbps >= 90.0 {
        "Fibre / Câble 100 - 300 Mbps".to_string()
    } else if peak_speed_mbps >= 25.0 {
        "VDSL2 / 4G+ Fixe Haut Débit".to_string()
    } else {
        "ADSL / Connexion Modérée".to_string()
    };

    let mut recommendations = Vec::new();
    recommendations.push(format!(
        "Serveur testé : {} — Pic mesuré à {:.2} Mo/s ({:.0} Mbps) avec {} flux.",
        server_used, peak_speed_mb_s, peak_speed_mbps, best_stream_level.streams
    ));
    recommendations.push(format!(
        "Accélération Multi-Flux HDM : {} flux offrent >= 95% du débit maximal ({:.1}x vs mono-flux {:.2} Mo/s) sans surcharger les sockets.",
        optimal_streams, multiplier, baseline_speed_mb_s
    ));
    recommendations.push(format!(
        "Concurrence optimale : {} téléchargements simultanés recommandés avant saturation de la bande passante.",
        optimal_concurrency
    ));
    if ping_report.avg_latency_ms > 0.0 && ping_report.avg_latency_ms < 25.0 {
        recommendations.push(format!(
            "Latence excellente ({:.1} ms, gigue {:.1} ms) : démarrage instantané des flux et très faible perte de paquets ({:.0}%).",
            ping_report.avg_latency_ms, ping_report.jitter_ms, ping_report.packet_loss_pct
        ));
    } else if ping_report.avg_latency_ms >= 25.0 {
        recommendations.push(format!(
            "Latence mesurée à {:.1} ms (gigue {:.1} ms) : le multi-flux compense le RTT élevé en parallélisant les fenêtres TCP.",
            ping_report.avg_latency_ms, ping_report.jitter_ms
        ));
    }

    progress_cb(BenchmarkProgressEvent {
        phase: "completed".to_string(),
        streams: Some(optimal_streams),
        concurrent_downloads: Some(optimal_concurrency),
        live_speed_mb_s: peak_speed_mb_s,
        live_speed_mbps: peak_speed_mbps,
        step_progress_pct: 100.0,
        server_name: Some(server_used.clone()),
        message: "Test réel terminé avec succès !".to_string(),
    });

    Ok(BenchmarkReport {
        id: format!("bench-{}", uuid::Uuid::new_v4()),
        timestamp: chrono::Utc::now().to_rfc3339(),
        mode,
        ping: ping_report,
        stream_levels,
        concurrency_levels,
        peak_speed_mbps,
        peak_speed_mb_s,
        baseline_speed_mb_s: (baseline_speed_mb_s * 100.0).round() / 100.0,
        speedup_multiplier: (multiplier * 10.0).round() / 10.0,
        optimal_streams,
        optimal_concurrent_downloads: optimal_concurrency,
        connection_tier,
        recommendations,
        server_used,
        is_live_internet: !is_local,
        isp_info,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_ephemeral_benchmark_server() {
        let (addr, shutdown) = start_ephemeral_benchmark_server(1024 * 1024).await;
        let client = reqwest::Client::new();
        let resp = client
            .get(format!("http://{}/bench.bin", addr))
            .header("Range", "bytes=0-1023")
            .send()
            .await
            .unwrap();

        assert_eq!(resp.status().as_u16(), 206);
        let bytes = resp.bytes().await.unwrap();
        assert_eq!(bytes.len(), 1024);

        let _ = shutdown.send(());
    }

    #[tokio::test]
    async fn test_multi_stream_benchmark_execution() {
        let opts = BenchmarkRunOptions {
            mode: Some("local".to_string()),
            custom_url: None,
            max_streams: Some(8),
            test_bytes: Some(1024 * 1024), // 1 MB for fast deterministic unit test
        };

        let report = run_multi_stream_benchmark(opts).await.unwrap();
        assert!(!report.stream_levels.is_empty());
        assert!(!report.concurrency_levels.is_empty());
        assert!(report.peak_speed_mb_s > 0.0);
        assert!(report.optimal_streams >= 1);
        assert!(report.optimal_concurrent_downloads >= 1);
        assert!(!report.recommendations.is_empty());
        assert!(!report.is_live_internet);
    }
}
