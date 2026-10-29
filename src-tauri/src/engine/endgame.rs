use serde::{Deserialize, Serialize};
use super::types::Segment;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EndgameStatus {
    pub is_active: bool,
    pub remaining_bytes: u64,
    pub lagging_segments_count: usize,
    pub candidate_ranges: Vec<(usize, u64, u64)>, // (segment_index, current_start, end)
}

pub struct EndgameCoordinator;

impl EndgameCoordinator {
    /// Threshold: 4 MB or 98% progress marks the entry into Endgame mode.
    pub const ENDGAME_MAX_REMAINING_BYTES: u64 = 4 * 1024 * 1024;
    pub const ENDGAME_MIN_PROGRESS_PERCENT: f64 = 0.98;

    /// Checks whether the download qualifies for Endgame mode:
    /// - Known total size
    /// - Remaining bytes <= 4 MB OR progress >= 98%
    /// - Unfinished segments exist
    pub fn is_endgame_active(
        total_size: Option<u64>,
        current_downloaded: u64,
        segments: &[Segment],
    ) -> bool {
        let total = match total_size {
            Some(t) if t > 0 => t,
            _ => return false,
        };

        if current_downloaded >= total {
            return false;
        }

        let remaining = total.saturating_sub(current_downloaded);
        let progress = (current_downloaded as f64) / (total as f64);

        let meets_criteria = remaining <= Self::ENDGAME_MAX_REMAINING_BYTES
            || progress >= Self::ENDGAME_MIN_PROGRESS_PERCENT;

        if !meets_criteria {
            return false;
        }

        // Check if there are unfinished segments with unreceived bytes
        segments.iter().any(|s| !s.completed && (s.start + s.downloaded_bytes) <= s.end)
    }

    /// Identifies all lagging, unreceived byte ranges across unfinished segments.
    /// Returns a list of `(segment_index, unread_start_offset, segment_end_offset)` ready for duplicate racing.
    pub fn get_lagging_ranges(segments: &[Segment]) -> Vec<(usize, u64, u64)> {
        let mut candidates = Vec::new();

        for (idx, seg) in segments.iter().enumerate() {
            if seg.completed {
                continue;
            }
            let current_pos = seg.start + seg.downloaded_bytes;
            if current_pos <= seg.end {
                candidates.push((idx, current_pos, seg.end));
            }
        }

        candidates
    }

    pub fn inspect_status(
        total_size: Option<u64>,
        current_downloaded: u64,
        segments: &[Segment],
    ) -> EndgameStatus {
        let is_active = Self::is_endgame_active(total_size, current_downloaded, segments);
        let total = total_size.unwrap_or(0);
        let remaining_bytes = total.saturating_sub(current_downloaded);
        let lagging = if is_active {
            Self::get_lagging_ranges(segments)
        } else {
            Vec::new()
        };

        EndgameStatus {
            is_active,
            remaining_bytes,
            lagging_segments_count: lagging.len(),
            candidate_ranges: lagging,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_endgame_triggers_on_remaining_bytes() {
        let total = 50_000_000u64; // 50 MB
        let downloaded = 47_000_000u64; // 3 MB remaining (<= 4 MB threshold)

        let segs = vec![
            Segment {
                index: 0,
                start: 0,
                end: 25_000_000,
                downloaded_bytes: 25_000_001,
                completed: true,
                speed: 0,
            },
            Segment {
                index: 1,
                start: 25_000_001,
                end: 50_000_000,
                downloaded_bytes: 22_000_000,
                completed: false,
                speed: 0,
            },
        ];

        assert!(EndgameCoordinator::is_endgame_active(Some(total), downloaded, &segs));
        let lagging = EndgameCoordinator::get_lagging_ranges(&segs);
        assert_eq!(lagging.len(), 1);
        assert_eq!(lagging[0], (1, 47_000_001, 50_000_000));
    }

    #[test]
    fn test_endgame_does_not_trigger_early() {
        let total = 100_000_000u64; // 100 MB
        let downloaded = 50_000_000u64; // 50 MB remaining (50%)

        let segs = vec![
            Segment {
                index: 0,
                start: 0,
                end: 50_000_000,
                downloaded_bytes: 50_000_001,
                completed: true,
                speed: 0,
            },
            Segment {
                index: 1,
                start: 50_000_001,
                end: 100_000_000,
                downloaded_bytes: 0,
                completed: false,
                speed: 0,
            },
        ];

        assert!(!EndgameCoordinator::is_endgame_active(Some(total), downloaded, &segs));
    }
}
