use std::sync::Arc;
use parking_lot::Mutex;
use crate::engine::{CaptureServerHandle, DownloadEngine};

pub struct AppState {
    pub engine: Arc<DownloadEngine>,
    pub capture_server: Arc<Mutex<Option<CaptureServerHandle>>>,
}
