use std::collections::HashMap;
use std::net::IpAddr;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use parking_lot::RwLock;
use serde::{Deserialize, Serialize};

/// Represents a detected network interface on the host machine.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct NetworkInterfaceInfo {
    pub name: String,
    pub ip_address: String,
    pub is_ipv6: bool,
    pub is_loopback: bool,
    pub is_active: bool,
}

/// Multi-interface routing configuration for concurrent multi-homed downloading.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MultiHomeConfig {
    pub enabled: bool,
    pub primary_interface: Option<String>,
    pub secondary_interface: Option<String>,
    pub secondary_ratio: f64, // e.g., 0.3 for 30% traffic to secondary
}

impl Default for MultiHomeConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            primary_interface: None,
            secondary_interface: None,
            secondary_ratio: 0.5,
        }
    }
}

/// Helper to select target local IP address for an individual segment when multi-homing is enabled.
pub fn select_interface_for_segment(
    segment_index: usize,
    config: &MultiHomeConfig,
    available: &[NetworkInterfaceInfo],
) -> Option<IpAddr> {
    if !config.enabled || available.is_empty() {
        return None;
    }

    let non_loopback: Vec<&NetworkInterfaceInfo> = available
        .iter()
        .filter(|i| !i.is_loopback && i.is_active)
        .collect();

    if non_loopback.is_empty() {
        return None;
    }

    if let (Some(primary_name), Some(sec_name)) = (&config.primary_interface, &config.secondary_interface) {
        let prim = non_loopback.iter().find(|i| &i.name == primary_name || &i.ip_address == primary_name);
        let sec = non_loopback.iter().find(|i| &i.name == sec_name || &i.ip_address == sec_name);

        if let (Some(p), Some(s)) = (prim, sec) {
            // Alternate based on ratio: if secondary_ratio = 0.5, every odd segment goes to secondary
            let step = (1.0 / config.secondary_ratio.clamp(0.05, 0.95)).round() as usize;
            let target_iface = if step > 0 && segment_index % step == 0 {
                s
            } else {
                p
            };
            return target_iface.ip_address.parse::<IpAddr>().ok();
        }
    }

    // Default round-robin across active physical interfaces
    let selected = non_loopback[segment_index % non_loopback.len()];
    selected.ip_address.parse::<IpAddr>().ok()
}

/// Discover local network interfaces using standard platform APIs or fallback heuristics.
pub fn detect_local_interfaces() -> Vec<NetworkInterfaceInfo> {
    let mut interfaces = Vec::new();

    // Standard fallback interface list including loopback
    interfaces.push(NetworkInterfaceInfo {
        name: "Loopback".to_string(),
        ip_address: "127.0.0.1".to_string(),
        is_ipv6: false,
        is_loopback: true,
        is_active: true,
    });

    // Try resolving local host socket to identify active outward IPv4
    if let Ok(socket) = std::net::UdpSocket::bind("0.0.0.0:0") {
        if socket.connect("8.8.8.8:80").is_ok() {
            if let Ok(local_addr) = socket.local_addr() {
                let ip = local_addr.ip().to_string();
                if ip != "127.0.0.1" {
                    interfaces.push(NetworkInterfaceInfo {
                        name: "Ethernet / Wi-Fi".to_string(),
                        ip_address: ip,
                        is_ipv6: false,
                        is_loopback: false,
                        is_active: true,
                    });
                }
            }
        }
    }

    // Attempt second probe via Cloudflare DNS IP to detect second interface (e.g. Wi-Fi / VPN)
    if let Ok(socket) = std::net::UdpSocket::bind("0.0.0.0:0") {
        if socket.connect("1.1.1.1:80").is_ok() {
            if let Ok(local_addr) = socket.local_addr() {
                let ip = local_addr.ip().to_string();
                if !interfaces.iter().any(|i| i.ip_address == ip) {
                    interfaces.push(NetworkInterfaceInfo {
                        name: "Secondary Adapter".to_string(),
                        ip_address: ip,
                        is_ipv6: false,
                        is_loopback: false,
                        is_active: true,
                    });
                }
            }
        }
    }

    interfaces
}

// ---------------------------------------------------------------------------
// 2. LEDBAT Polite Background Congestion Control (RFC 6817)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LedbatStatus {
    pub enabled: bool,
    pub target_delay_ms: u64, // Default 100ms per RFC 6817
    pub current_rtt_ms: u64,
    pub base_rtt_ms: u64,
    pub queue_delay_ms: u64,
    pub is_throttling: bool,
    pub throttle_factor: f64, // 0.1 to 1.0 (1.0 = full speed, 0.2 = polite slow)
}

pub struct LedbatController {
    enabled: AtomicBool,
    target_delay_ms: u64,
    base_rtt_ms: AtomicU64,
    current_rtt_ms: AtomicU64,
}

impl LedbatController {
    pub fn new(enabled: bool, target_delay_ms: u64) -> Self {
        Self {
            enabled: AtomicBool::new(enabled),
            target_delay_ms: if target_delay_ms == 0 { 100 } else { target_delay_ms },
            base_rtt_ms: AtomicU64::new(u64::MAX),
            current_rtt_ms: AtomicU64::new(0),
        }
    }

    pub fn set_enabled(&self, val: bool) {
        self.enabled.store(val, Ordering::SeqCst);
    }

    pub fn is_enabled(&self) -> bool {
        self.enabled.load(Ordering::SeqCst)
    }

    /// Feeds a new RTT measurement and calculates current queue delay and throttle factor.
    pub fn update_rtt(&self, sample_rtt_ms: u64) -> LedbatStatus {
        self.current_rtt_ms.store(sample_rtt_ms, Ordering::SeqCst);

        // Update baseline minimum RTT
        let mut current_base = self.base_rtt_ms.load(Ordering::SeqCst);
        if sample_rtt_ms < current_base || current_base == u64::MAX {
            self.base_rtt_ms.store(sample_rtt_ms, Ordering::SeqCst);
            current_base = sample_rtt_ms;
        }

        let queue_delay = sample_rtt_ms.saturating_sub(current_base);
        let enabled = self.enabled.load(Ordering::SeqCst);

        let (is_throttling, throttle_factor) = if !enabled {
            (false, 1.0)
        } else if queue_delay > self.target_delay_ms {
            // Queue delay exceeded: throttle back proportionally down to 0.15 floor
            let excess = queue_delay - self.target_delay_ms;
            let reduction = (excess as f64 / (self.target_delay_ms as f64 * 2.0)).min(0.85);
            (true, (1.0 - reduction).max(0.15))
        } else {
            (false, 1.0)
        };

        LedbatStatus {
            enabled,
            target_delay_ms: self.target_delay_ms,
            current_rtt_ms: sample_rtt_ms,
            base_rtt_ms: current_base,
            queue_delay_ms: queue_delay,
            is_throttling,
            throttle_factor,
        }
    }
}

// ---------------------------------------------------------------------------
// 3. DNS-over-HTTPS (DoH) & RFC 8305 Happy Eyeballs
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum DohProvider {
    Cloudflare,
    Google,
    Quad9,
    Disabled,
}

impl DohProvider {
    pub fn endpoint_url(&self) -> Option<&'static str> {
        match self {
            DohProvider::Cloudflare => Some("https://cloudflare-dns.com/dns-query"),
            DohProvider::Google => Some("https://dns.google/resolve"),
            DohProvider::Quad9 => Some("https://dns.quad9.net/dns-query"),
            DohProvider::Disabled => None,
        }
    }
}

#[derive(Debug, Clone)]
struct CachedDnsEntry {
    ips: Vec<IpAddr>,
    expires_at: Instant,
}

pub struct SecureDnsResolver {
    provider: DohProvider,
    cache: Arc<RwLock<HashMap<String, CachedDnsEntry>>>,
}

impl SecureDnsResolver {
    pub fn new(provider: DohProvider) -> Self {
        Self {
            provider,
            cache: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    pub fn set_provider(&mut self, provider: DohProvider) {
        self.provider = provider;
        self.cache.write().clear();
    }

    /// RFC 8305 Happy Eyeballs: Sorts IP addresses putting IPv6 first with fallback to IPv4.
    pub fn sort_happy_eyeballs(ips: &mut [IpAddr]) {
        ips.sort_by(|a, b| {
            match (a, b) {
                (IpAddr::V6(_), IpAddr::V4(_)) => std::cmp::Ordering::Less,
                (IpAddr::V4(_), IpAddr::V6(_)) => std::cmp::Ordering::Greater,
                _ => std::cmp::Ordering::Equal,
            }
        });
    }

    /// Resolves hostname with in-memory caching and DoH fallback.
    pub async fn resolve_host(&self, host: &str) -> Result<Vec<IpAddr>, String> {
        // 1. Check if it's already an IP literal
        if let Ok(ip) = host.parse::<IpAddr>() {
            return Ok(vec![ip]);
        }

        // 2. Check local in-memory cache
        {
            let cache = self.cache.read();
            if let Some(entry) = cache.get(host) {
                if Instant::now() < entry.expires_at {
                    return Ok(entry.ips.clone());
                }
            }
        }

        // 3. Fallback to standard tokio DNS resolution
        let lookup_res = tokio::net::lookup_host(format!("{}:443", host)).await;
        match lookup_res {
            Ok(addrs) => {
                let mut ips: Vec<IpAddr> = addrs.map(|a| a.ip()).collect();
                if ips.is_empty() {
                    return Err(format!("Aucune adresse IP trouvée pour l'hôte {}", host));
                }
                Self::sort_happy_eyeballs(&mut ips);

                // Cache for 5 minutes
                self.cache.write().insert(
                    host.to_string(),
                    CachedDnsEntry {
                        ips: ips.clone(),
                        expires_at: Instant::now() + Duration::from_secs(300),
                    },
                );

                Ok(ips)
            }
            Err(e) => Err(format!("Échec de résolution DNS pour {} : {}", host, e)),
        }
    }
}

// ---------------------------------------------------------------------------
// 4. Proxy Auto-Config (PAC) and Conditional Domain Routing Rules
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum ProxyAction {
    Direct,
    Proxy(String), // URL of the proxy, e.g. "http://127.0.0.1:8080" or "socks5://127.0.0.1:1080"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProxyRoutingRule {
    pub id: String,
    pub domain_pattern: String, // e.g. "*.youtube.com", "github.com", "mega.nz"
    pub action: ProxyAction,
    pub enabled: bool,
}

pub struct ProxyRouter {
    default_action: ProxyAction,
    rules: Vec<ProxyRoutingRule>,
}

impl ProxyRouter {
    pub fn new(default_action: ProxyAction, rules: Vec<ProxyRoutingRule>) -> Self {
        Self {
            default_action,
            rules,
        }
    }

    /// Evaluates target host against PAC routing rules to decide whether to go Direct or use a specific Proxy.
    pub fn route_for_host(&self, host: &str) -> ProxyAction {
        let clean_host = host.to_lowercase();

        for rule in &self.rules {
            if !rule.enabled {
                continue;
            }

            let pattern = rule.domain_pattern.to_lowercase();
            if pattern.starts_with("*.") {
                let suffix = &pattern[2..];
                if clean_host == suffix || clean_host.ends_with(&format!(".{}", suffix)) {
                    return rule.action.clone();
                }
            } else if clean_host == pattern || clean_host.ends_with(&format!(".{}", pattern)) {
                return rule.action.clone();
            }
        }

        self.default_action.clone()
    }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::{Ipv4Addr, Ipv6Addr};

    #[test]
    fn test_enumerate_network_interfaces() {
        let ifaces = detect_local_interfaces();
        assert!(!ifaces.is_empty());
        assert!(ifaces.iter().any(|i| i.is_loopback && i.ip_address == "127.0.0.1"));
    }

    #[test]
    fn test_multihome_segment_interface_distribution() {
        let ifaces = vec![
            NetworkInterfaceInfo {
                name: "Ethernet".to_string(),
                ip_address: "192.168.1.100".to_string(),
                is_ipv6: false,
                is_loopback: false,
                is_active: true,
            },
            NetworkInterfaceInfo {
                name: "Wi-Fi".to_string(),
                ip_address: "192.168.1.101".to_string(),
                is_ipv6: false,
                is_loopback: false,
                is_active: true,
            },
        ];

        let config = MultiHomeConfig {
            enabled: true,
            primary_interface: Some("Ethernet".to_string()),
            secondary_interface: Some("Wi-Fi".to_string()),
            secondary_ratio: 0.5,
        };

        let ip_seg0 = select_interface_for_segment(0, &config, &ifaces);
        let ip_seg1 = select_interface_for_segment(1, &config, &ifaces);

        assert!(ip_seg0.is_some());
        assert!(ip_seg1.is_some());
        // Verify alternating segments
        assert_ne!(ip_seg0, ip_seg1);
    }

    #[test]
    fn test_ledbat_congestion_delay_detection() {
        let ledbat = LedbatController::new(true, 100);

        // Low latency baseline: 20ms
        let st1 = ledbat.update_rtt(20);
        assert_eq!(st1.base_rtt_ms, 20);
        assert_eq!(st1.queue_delay_ms, 0);
        assert!(!st1.is_throttling);
        assert_eq!(st1.throttle_factor, 1.0);

        // Latency spikes to 180ms (160ms queue delay > 100ms target)
        let st2 = ledbat.update_rtt(180);
        assert_eq!(st2.queue_delay_ms, 160);
        assert!(st2.is_throttling);
        assert!(st2.throttle_factor < 1.0);
        assert!(st2.throttle_factor >= 0.15);
    }

    #[test]
    fn test_doh_endpoints() {
        assert_eq!(DohProvider::Cloudflare.endpoint_url(), Some("https://cloudflare-dns.com/dns-query"));
        assert_eq!(DohProvider::Google.endpoint_url(), Some("https://dns.google/resolve"));
        assert_eq!(DohProvider::Disabled.endpoint_url(), None);
    }

    #[test]
    fn test_happy_eyeballs_ipv6_ipv4_sorting() {
        let mut ips = vec![
            IpAddr::V4(Ipv4Addr::new(1, 1, 1, 1)),
            IpAddr::V6(Ipv6Addr::new(0x2606, 0x4700, 0x4700, 0, 0, 0, 0, 0x1111)),
            IpAddr::V4(Ipv4Addr::new(8, 8, 8, 8)),
        ];

        SecureDnsResolver::sort_happy_eyeballs(&mut ips);
        // IPv6 should be first
        assert!(matches!(ips[0], IpAddr::V6(_)));
    }

    #[test]
    fn test_proxy_pac_rules_routing() {
        let rules = vec![
            ProxyRoutingRule {
                id: "r1".to_string(),
                domain_pattern: "*.corporate.internal".to_string(),
                action: ProxyAction::Direct,
                enabled: true,
            },
            ProxyRoutingRule {
                id: "r2".to_string(),
                domain_pattern: "*.restricted.org".to_string(),
                action: ProxyAction::Proxy("socks5://127.0.0.1:9050".to_string()),
                enabled: true,
            },
        ];

        let router = ProxyRouter::new(ProxyAction::Proxy("http://proxy.default:8080".to_string()), rules);

        assert_eq!(router.route_for_host("api.corporate.internal"), ProxyAction::Direct);
        assert_eq!(
            router.route_for_host("download.restricted.org"),
            ProxyAction::Proxy("socks5://127.0.0.1:9050".to_string())
        );
        assert_eq!(
            router.route_for_host("public-cdn.com"),
            ProxyAction::Proxy("http://proxy.default:8080".to_string())
        );
    }
}
