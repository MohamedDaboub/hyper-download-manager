# Hyper Download Manager (`v0.2.0`)

High-performance, resilient desktop download manager built with **Tauri v2**, **Rust (Tokio + Reqwest + SQLite WAL)**, and **React 19 + TypeScript + Tailwind CSS**.

Engineered to reach **100% completion** reliably on both **weak / unstable mobile or DSL connections** and **high-speed fiber lines**.

---

## Highlights in `v0.2.0`

- **All-Network Adaptive Engine**:
  - Extended connection timeouts (`>= 25s`) and adaptive read stall timeouts (`45s`–`90s`) so slow or jittery lines never time out mid-transfer.
  - Up to **30 automatic segment recovery retries** with exponential backoff and **mirror failover rotation** across HTTP 206 streams.
  - Staggered socket startup (`35ms`) to prevent router SYN floods and transient disconnects.
  - Strict **100% segment completion guard** and **PositionalFileWriter** (`seek_write` / `write_all_at`) guaranteeing bit-exact files before marking a download complete.
- **Night Schedule & Strict Queue Manager**:
  - Dedicated 15-second background supervisor starting queued downloads when active slots free up or when inside the configured night schedule window.
- **Real CDN Speed Benchmark**:
  - Measures genuine internet throughput and latency (`OVH Proof`, `Cloudflare Edge`, or custom URL) from `1` to `32` streams and concurrent tasks — zero fake numbers — and applies optimal settings in one click.
- **Bundled Browser Extension (`v0.2.0` for Chrome, Edge & Firefox)**:
  - 1-click export right inside the desktop app (Sidebar -> **Browser Extension v0.2.0**) writing ready-to-load `chrome-edge/` and `firefox/` folders with your capture port and Bearer token pre-injected.
  - Supports session cookie forwarding, Native Messaging + HTTP loopback fallback, right-click capture, optional auto-intercept, and batch HLS/DASH/MP4 media sniffer.
- **GitHub Nightly & Stable Auto-Updater**:
  - Supports **`Nightly`** and **`Stable`** update channels against GitHub Releases (`MohamedDaboub/hyper-download-manager`), checking automatically on startup with 1-click installer launch.
- **Full Internationalization (FR / EN / ES / AR)**:
  - Complete RTL Arabic support, switcher menu, and externalized i18n keys across Settings, Roadmap, Benchmark, Automation, and Download cards.
- **Windows & Persistence Hardening**:
  - `CREATE_NO_WINDOW` on background Defender/system processes, dedicated Windows keep-awake thread, panic-free `parking_lot::Mutex` DB access, dynamic segment upserts (`SQLite WAL`), and React `ErrorBoundary`.

---

## Development & Build

### Prerequisites
- Node.js `20+`
- Rust toolchain (`stable`)
- Platform Tauri v2 dependencies (WebView2 / MSVC on Windows; `libwebkit2gtk-4.1-dev` on Linux)

### Commands

```bash
# Install frontend dependencies
npm install

# Run development desktop app
npm run tauri dev

# Run frontend unit tests & production bundle
npm test -- --run
npm run build

# Run Rust engine unit & integration tests
cargo test --manifest-path src-tauri/Cargo.toml --lib

# Build desktop installer
npm run tauri build
```

---

## Release & Nightly Automation

- **`.github/workflows/release.yml`**: Builds Windows, Linux, and macOS Tauri installers automatically on every `v*` tag push and attaches binaries to the GitHub Release.
- **`.github/workflows/nightly.yml`**: Runs nightly (`02:00 UTC`) or on manual `workflow_dispatch` to publish prerelease Nightly builds detected automatically by the in-app Nightly updater.

---

## License

MIT
