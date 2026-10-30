// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.iter().any(|a| a == "--native-messaging" || a.contains("com.hyperdm")) {
        hyper_download_manager_lib::run_native_messaging();
        return;
    }
    hyper_download_manager_lib::run();
}
