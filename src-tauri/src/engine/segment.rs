use super::types::Segment;

/// Calculates balanced, contiguous, non-overlapping byte segments for parallel downloading.
///
/// Both `start` and `end` bounds are inclusive byte offsets (matching HTTP `Range: bytes=start-end`).
pub fn calculate_segments(total_size: u64, requested_streams: usize) -> Vec<Segment> {
    if total_size == 0 {
        return vec![Segment {
            index: 0,
            start: 0,
            end: 0,
            downloaded_bytes: 0,
            completed: true,
            speed: 0,
        }];
    }

    let streams = requested_streams.clamp(1, 64);
    // If total_size is smaller than stream count, cap streams to total_size
    let active_streams = (streams as u64).min(total_size) as usize;

    let base_size = total_size / active_streams as u64;
    let remainder = total_size % active_streams as u64;

    let mut segments = Vec::with_capacity(active_streams);
    let mut current_offset = 0u64;

    for i in 0..active_streams {
        let extra = if (i as u64) < remainder { 1 } else { 0 };
        let seg_len = base_size + extra;
        let start = current_offset;
        let end = start + seg_len - 1;

        segments.push(Segment {
            index: i,
            start,
            end,
            downloaded_bytes: 0,
            completed: false,
            speed: 0,
        });

        current_offset = end + 1;
    }

    segments
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_single_stream() {
        let segs = calculate_segments(1000, 1);
        assert_eq!(segs.len(), 1);
        assert_eq!(segs[0].start, 0);
        assert_eq!(segs[0].end, 999);
    }

    #[test]
    fn test_balanced_even_division() {
        let segs = calculate_segments(100, 4);
        assert_eq!(segs.len(), 4);
        assert_eq!(segs[0].start, 0);
        assert_eq!(segs[0].end, 24);
        assert_eq!(segs[1].start, 25);
        assert_eq!(segs[1].end, 49);
        assert_eq!(segs[2].start, 50);
        assert_eq!(segs[2].end, 74);
        assert_eq!(segs[3].start, 75);
        assert_eq!(segs[3].end, 99);
    }

    #[test]
    fn test_remainder_distribution() {
        let total = 100;
        let segs = calculate_segments(total, 3);
        assert_eq!(segs.len(), 3);
        // 100 / 3 = 33 rem 1 => lengths 34, 33, 33
        assert_eq!(segs[0].end - segs[0].start + 1, 34);
        assert_eq!(segs[1].end - segs[1].start + 1, 33);
        assert_eq!(segs[2].end - segs[2].start + 1, 33);
        assert_eq!(segs[0].start, 0);
        assert_eq!(segs[2].end, 99);
    }

    #[test]
    fn test_streams_larger_than_file_size() {
        let segs = calculate_segments(5, 16);
        assert_eq!(segs.len(), 5);
        for (i, seg) in segs.iter().enumerate() {
            assert_eq!(seg.start, i as u64);
            assert_eq!(seg.end, i as u64);
        }
    }

    #[test]
    fn test_coverage_and_no_overlaps_large() {
        let total = 12 * 1024 * 1024 * 1024 + 731; // ~12GB + odd bytes
        let segs = calculate_segments(total, 64);
        assert_eq!(segs.len(), 64);

        let mut covered = 0u64;
        for (i, s) in segs.iter().enumerate() {
            assert_eq!(s.start, covered, "Gap or overlap at segment {}", i);
            assert!(s.end >= s.start, "Invalid segment bounds");
            covered = s.end + 1;
        }
        assert_eq!(covered, total, "Total bytes mismatch");
    }

    #[test]
    fn test_zero_size() {
        let segs = calculate_segments(0, 8);
        assert_eq!(segs.len(), 1);
        assert_eq!(segs[0].start, 0);
        assert_eq!(segs[0].end, 0);
    }
}
