use reqwest::Client;
use serde_json::json;
use std::time::Duration;

fn format_bytes(bytes: u64) -> String {
    const KB: u64 = 1024;
    const MB: u64 = KB * 1024;
    const GB: u64 = MB * 1024;

    if bytes >= GB {
        format!("{:.2} Go", bytes as f64 / GB as f64)
    } else if bytes >= MB {
        format!("{:.2} Mo", bytes as f64 / MB as f64)
    } else if bytes >= KB {
        format!("{:.2} Ko", bytes as f64 / KB as f64)
    } else {
        format!("{} octets", bytes)
    }
}

pub async fn send_download_notification(
    webhook_url: &str,
    webhook_type: &str,
    file_name: &str,
    total_size: Option<u64>,
    avg_speed: u64,
    is_success: bool,
    error_msg: Option<&str>,
) -> Result<(), String> {
    if webhook_url.trim().is_empty() {
        return Ok(());
    }

    let client = Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Erreur initialisation client HTTP webhook: {}", e))?;

    let size_str = total_size.map(format_bytes).unwrap_or_else(|| "Taille inconnue".to_string());
    let speed_str = format!("{}/s", format_bytes(avg_speed));

    let detected_type = if webhook_type.is_empty() || webhook_type == "auto" {
        if webhook_url.contains("discord.com/api/webhooks") {
            "discord"
        } else if webhook_url.contains("telegram.org") {
            "telegram"
        } else if webhook_url.contains("ntfy.sh") {
            "ntfy"
        } else {
            "custom"
        }
    } else {
        webhook_type
    };

    match detected_type {
        "discord" => {
            let color = if is_success { 0x2ecc71 } else { 0xe74c3c };
            let title = if is_success {
                "🎉 Téléchargement terminé !"
            } else {
                "⚠️ Échec du téléchargement"
            };

            let description = if is_success {
                format!(
                    "**Fichier :** `{}`\n**Taille :** {}\n**Vitesse moyenne :** {}",
                    file_name, size_str, speed_str
                )
            } else {
                format!(
                    "**Fichier :** `{}`\n**Erreur :** {}",
                    file_name,
                    error_msg.unwrap_or("Erreur inconnue")
                )
            };

            let payload = json!({
                "username": "Hyper Download Manager",
                "embeds": [{
                    "title": title,
                    "description": description,
                    "color": color,
                    "footer": {
                        "text": "Hyper Download Manager • Moteur Haute Performance"
                    }
                }]
            });

            let res = client
                .post(webhook_url)
                .header("Content-Type", "application/json")
                .json(&payload)
                .send()
                .await
                .map_err(|e| format!("Échec envoi webhook Discord: {}", e))?;

            if !res.status().is_success() {
                return Err(format!("Discord a renvoyé le statut HTTP {}", res.status()));
            }
        }
        "telegram" => {
            let text = if is_success {
                format!(
                    "🎉 *Téléchargement terminé!*\n\n📁 *Fichier:* `{}`\n💾 *Taille:* {}\n⚡ *Vitesse:* {}",
                    file_name, size_str, speed_str
                )
            } else {
                format!(
                    "⚠️ *Échec du téléchargement!*\n\n📁 *Fichier:* `{}`\n❌ *Erreur:* {}",
                    file_name,
                    error_msg.unwrap_or("Erreur inconnue")
                )
            };

            let payload = json!({
                "text": text,
                "parse_mode": "Markdown"
            });

            let res = client
                .post(webhook_url)
                .header("Content-Type", "application/json")
                .json(&payload)
                .send()
                .await
                .map_err(|e| format!("Échec envoi webhook Telegram: {}", e))?;

            if !res.status().is_success() {
                return Err(format!("Telegram a renvoyé le statut HTTP {}", res.status()));
            }
        }
        "ntfy" => {
            let title = if is_success {
                "Téléchargement terminé"
            } else {
                "Échec téléchargement"
            };
            let body = format!("Fichier: {} ({})", file_name, size_str);

            let req = client
                .post(webhook_url)
                .header("Title", title)
                .header("Priority", if is_success { "default" } else { "high" })
                .body(body);

            let res = req.send().await.map_err(|e| format!("Échec envoi ntfy: {}", e))?;
            if !res.status().is_success() {
                return Err(format!("Ntfy a renvoyé le statut HTTP {}", res.status()));
            }
        }
        _ => {
            // Custom JSON webhook
            let payload = json!({
                "event": if is_success { "download.completed" } else { "download.failed" },
                "file_name": file_name,
                "total_size": total_size,
                "avg_speed": avg_speed,
                "is_success": is_success,
                "error": error_msg
            });

            let res = client
                .post(webhook_url)
                .header("Content-Type", "application/json")
                .json(&payload)
                .send()
                .await
                .map_err(|e| format!("Échec envoi webhook custom: {}", e))?;

            if !res.status().is_success() {
                return Err(format!("Le serveur webhook a renvoyé le statut HTTP {}", res.status()));
            }
        }
    }

    Ok(())
}

pub async fn test_webhook(webhook_url: &str, webhook_type: &str) -> Result<String, String> {
    if webhook_url.trim().is_empty() {
        return Err("L'URL du webhook ne peut pas être vide.".to_string());
    }

    send_download_notification(
        webhook_url,
        webhook_type,
        "test_archive_hdm_v1.11.iso",
        Some(4_294_967_296), // 4.0 Go
        38_500_000,         // 38.5 Mo/s
        true,
        None,
    )
    .await?;

    Ok("Webhook de test envoyé avec succès ! Vérifiez votre canal de notification.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_format_bytes() {
        assert_eq!(format_bytes(500), "500 octets");
        assert_eq!(format_bytes(2048), "2.00 Ko");
        assert_eq!(format_bytes(10 * 1024 * 1024), "10.00 Mo");
        assert_eq!(format_bytes(5 * 1024 * 1024 * 1024), "5.00 Go");
    }

    #[test]
    fn test_empty_url_is_noop() {
        let rt = tokio::runtime::Runtime::new().unwrap();
        rt.block_on(async {
            let res = send_download_notification("", "discord", "test.zip", None, 0, true, None).await;
            assert!(res.is_ok());
        });
    }
}
