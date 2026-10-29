use serde::{Deserialize, Serialize};
use super::types::Segment;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct StealCandidate {
    pub target_segment_index: usize,
    pub original_end: u64,
    pub new_target_end: u64,
    pub stolen_start: u64,
    pub stolen_end: u64,
    pub stolen_bytes: u64,
}

pub struct WorkStealer;

impl WorkStealer {
    /// Minimum remaining bytes required in a segment to justify splitting it (default 1 MB).
    pub const MIN_STEALABLE_BYTES: u64 = 1024 * 1024;

    /// Analyzes active segments and identifies the one with the largest remaining byte range.
    /// If the remaining unread range is at least `2 * threshold`, splits it into two halves:
    /// - The original worker keeps `[current_pos .. new_target_end]`
    /// - The idle worker steals `[stolen_start .. stolen_end]`
    pub fn try_steal_work(
        segments: &mut [Segment],
        min_bytes: Option<u64>,
    ) -> Option<StealCandidate> {
        let threshold = min_bytes.unwrap_or(Self::MIN_STEALABLE_BYTES);

        let mut best_idx = None;
        let mut max_remaining = 0u64;

        for (idx, seg) in segments.iter().enumerate() {
            if seg.completed {
                continue;
            }
            let current_pos = seg.start + seg.downloaded_bytes;
            if seg.end >= current_pos {
                let remaining = seg.end - current_pos + 1;
                if remaining > max_remaining && remaining >= threshold * 2 {
                    max_remaining = remaining;
                    best_idx = Some(idx);
                }
            }
        }

        let target_idx = best_idx?;
        let target_seg = &mut segments[target_idx];
        let current_pos = target_seg.start + target_seg.downloaded_bytes;
        let remaining = target_seg.end - current_pos + 1;

        // Split remaining range in half
        let half = remaining / 2;
        let original_end = target_seg.end;
        let new_target_end = current_pos + half - 1;
        let stolen_start = new_target_end + 1;
        let stolen_end = original_end;
        let stolen_bytes = stolen_end - stolen_start + 1;

        // Atomically adjust the target segment end bound
        target_seg.end = new_target_end;

        Some(StealCandidate {
            target_segment_index: target_idx,
            original_end,
            new_target_end,
            stolen_start,
            stolen_end,
            stolen_bytes,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_steal_work_from_largest_segment() {
        let mut segs = vec![
            Segment {
                index: 0,
                start: 0,
                end: 5_000_000,
                downloaded_bytes: 5_000_001,
                completed: true,
                speed: 0,
            },
            Segment {
                index: 1,
                start: 5_000_001,
                end: 25_000_000, // 20 MB segment
                downloaded_bytes: 2_000_000, // 18 MB remaining
                completed: false,
                speed: 0,
            },
            Segment {
                index: 2,
                start: 25_000_001,
                end: 30_000_000, // 5 MB segment
                downloaded_bytes: 4_000_000, // 1 MB remaining
                completed: false,
                speed: 0,
            },
        ];

        let min_threshold = 1_000_000;
        let candidate = WorkStealer::try_steal_work(&mut segs, Some(min_threshold));
        assert!(candidate.is_some());

        let c = candidate.unwrap();
        assert_eq!(c.target_segment_index, 1);
        assert_eq!(c.original_end, 25_000_000);

        // Segment 1 had current_pos = 7_000_001, end = 25_000_000 (18_000_000 bytes remaining)
        // Half = 9_000_000 bytes
        // New target end = 7_000_001 + 9_000_000 - 1 = 16_000_000
        assert_eq!(segs[1].end, 16_000_000);
        assert_eq!(c.stolen_start, 16_000_001);
        assert_eq!(c.stolen_end, 25_000_000);
        assert_eq!(c.stolen_bytes, 9_000_000);
    }

    #[test]
    fn test_steal_work_rejects_too_small_remaining() {
        let mut segs = vec![
            Segment {
                index: 0,
                start: 0,
                end: 1_000_000,
                downloaded_bytes: 800_000, // 200 KB remaining
                completed: false,
                speed: 0,
            },
        ];

        let min_threshold = 500_000;
        // Remaining is 200_001 < 2 * 500_000, so stealing should be rejected
        let candidate = WorkStealer::try_steal_work(&mut segs, Some(min_threshold));
        assert!(candidate.is_none());
        assert_eq!(segs[0].end, 1_000_000);
    }

    #[test]
    fn test_steal_work_all_completed_returns_none() {
        let mut segs = vec![
            Segment {
                index: 0,
                start: 0,
                end: 5_000_000,
                downloaded_bytes: 5_000_001,
                completed: true,
                speed: 0,
            },
        ];

        let candidate = WorkStealer::try_steal_work(&mut segs, None);
        assert!(candidate.is_none());
    }
}
