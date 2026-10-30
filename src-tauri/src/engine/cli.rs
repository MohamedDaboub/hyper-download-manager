use serde_json::json;

pub fn handle_cli_command(args: &[String]) -> Result<bool, String> {
    if args.len() < 2 {
        return Ok(false);
    }

    let subcmd = args[1].to_lowercase();

    // Check for hdm:// deep-link invocation: hyper-download-manager.exe hdm://add?...
    if subcmd.starts_with("hdm://") {
        println!("⚡ Traitement du lien protocolaire HDM : {}", args[1]);
        if let Ok(crate::engine::hdm_protocol::HdmCommand::Add {
            url,
            streams,
            dest_dir,
            auto_start,
            ..
        }) = crate::engine::hdm_protocol::parse_hdm_url(&args[1]) {
            let rt = tokio::runtime::Builder::new_current_thread().enable_all().build();
            if let Ok(runtime) = rt {
                runtime.block_on(async {
                    let client = reqwest::Client::new();
                    let payload = json!({
                        "url": url,
                        "dest_dir": dest_dir,
                        "streams": streams.unwrap_or(8),
                        "auto_start": auto_start
                    });
                    let _ = client
                        .post("http://127.0.0.1:9654/add")
                        .json(&payload)
                        .send()
                        .await;
                });
            }
        }
        return Ok(true);
    }

    match subcmd.as_str() {
        "register-protocol" => {
            match crate::engine::hdm_protocol::register_hdm_windows_protocol(None) {
                Ok(_) => println!("✅ Protocole hdm:// enregistré avec succès dans le système."),
                Err(e) => eprintln!("❌ Erreur d'enregistrement du protocole hdm:// : {}", e),
            }
            Ok(true)
        }
        "add" => {
            if args.len() < 3 {
                eprintln!("Usage: hyper-download-manager add <URL> [--dir <path>] [--streams <n>] [--start]");
                return Ok(true);
            }
            let url = &args[2];
            let mut streams = 8;
            let mut dest_dir = None;
            let mut auto_start = true;

            let mut i = 3;
            while i < args.len() {
                match args[i].as_str() {
                    "--streams" | "-s" => {
                        if i + 1 < args.len() {
                            streams = args[i + 1].parse::<usize>().unwrap_or(8);
                            i += 1;
                        }
                    }
                    "--dir" | "-d" => {
                        if i + 1 < args.len() {
                            dest_dir = Some(args[i + 1].clone());
                            i += 1;
                        }
                    }
                    "--no-start" => {
                        auto_start = false;
                    }
                    _ => {}
                }
                i += 1;
            }

            println!("⚡ Transmission à Hyper Download Manager...");
            let rt = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build();

            let payload = json!({
                "url": url,
                "dest_dir": dest_dir,
                "streams": streams,
                "auto_start": auto_start
            });

            if let Ok(runtime) = rt {
                runtime.block_on(async {
                    let client = reqwest::Client::builder()
                        .timeout(std::time::Duration::from_secs(4))
                        .build()
                        .unwrap_or_else(|_| reqwest::Client::new());

                    match client.post("http://127.0.0.1:9654/download").json(&payload).send().await {
                        Ok(resp) => {
                            if resp.status().is_success() {
                                println!("✓ Téléchargement ajouté avec succès : {}", url);
                            } else {
                                eprintln!("❌ Erreur serveur local ({})", resp.status());
                            }
                        }
                        Err(_) => {
                            eprintln!("❌ Hyper Download Manager n'est pas ouvert en arrière-plan (Port 9654).");
                        }
                    }
                });
            }
            Ok(true)
        }
        "list" => {
            let is_json = args.iter().any(|a| a == "--json" || a == "-j");
            let rt = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build();

            if let Ok(runtime) = rt {
                runtime.block_on(async {
                    let client = reqwest::Client::builder()
                        .timeout(std::time::Duration::from_secs(3))
                        .build()
                        .unwrap_or_else(|_| reqwest::Client::new());

                    match client.get("http://127.0.0.1:9654/status").send().await {
                        Ok(resp) => {
                            if let Ok(val) = resp.json::<serde_json::Value>().await {
                                if is_json {
                                    println!("{}", serde_json::to_string_pretty(&val).unwrap_or_default());
                                } else {
                                    println!("=== Hyper Download Manager Status ===");
                                    println!("Version : {}", val.get("version").and_then(|v| v.as_str()).unwrap_or("1.19.0"));
                                    println!("File d'attente : {} téléchargement(s) actif(s)", val.get("active_downloads").and_then(|v| v.as_u64()).unwrap_or(0));
                                }
                            }
                        }
                        Err(_) => {
                            eprintln!("❌ Impossible de joindre l'instance locale Hyper DM.");
                        }
                    }
                });
            }
            Ok(true)
        }
        "status" => {
            let rt = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build();

            if let Ok(runtime) = rt {
                runtime.block_on(async {
                    let client = reqwest::Client::builder()
                        .timeout(std::time::Duration::from_secs(3))
                        .build()
                        .unwrap_or_else(|_| reqwest::Client::new());

                    match client.get("http://127.0.0.1:9654/health").send().await {
                        Ok(resp) if resp.status().is_success() => {
                            println!("🟢 Hyper DM est en cours d'exécution et répond sur le port local 9654.");
                        }
                        _ => {
                            println!("🔴 Hyper DM est inactif ou le port 9654 est fermé.");
                        }
                    }
                });
            }
            Ok(true)
        }
        "help" | "--help" | "-h" => {
            println!("Hyper Download Manager CLI (v1.19)");
            println!("Usage:");
            println!("  hyper-download-manager add <URL> [--dir <path>] [--streams <n>] [--no-start]");
            println!("  hyper-download-manager list [--json]");
            println!("  hyper-download-manager status");
            println!("  hyper-download-manager --native-messaging");
            Ok(true)
        }
        _ => Ok(false),
    }
}
