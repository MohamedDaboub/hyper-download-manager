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

/// Calculates segments prioritizing the initial header and ending moov atom for video files (v1.13).
pub fn calculate_video_segments(total_size: u64, requested_streams: usize) -> Vec<Segment> {
    let streams = requested_streams.clamp(1, 64);
    if streams < 3 || total_size < 10 * 1024 * 1024 {
        return calculate_segments(total_size, streams);
    }

    let moov_header_reserve = (2 * 1024 * 1024).min(total_size / 10);
    let moov_tail_reserve = (2 * 1024 * 1024).min(total_size / 10);
    let middle_streams = streams - 2;
    let middle_start = moov_header_reserve;
    let middle_end = total_size - moov_tail_reserve;
    let middle_len = middle_end - middle_start;

    let base_middle_size = middle_len / middle_streams as u64;
    let remainder = middle_len % middle_streams as u64;

    let mut segments = Vec::with_capacity(streams);

    // Segment 0: Faststart Header (ftyp + start moov)
    segments.push(Segment {
        index: 0,
        start: 0,
        end: moov_header_reserve - 1,
        downloaded_bytes: 0,
        completed: false,
        speed: 0,
    });

    // Middle segments: Video media payload (mdat)
    let mut current_offset = middle_start;
    for i in 0..middle_streams {
        let extra = if (i as u64) < remainder { 1 } else { 0 };
        let seg_len = base_middle_size + extra;
        let start = current_offset;
        let end = start + seg_len - 1;

        segments.push(Segment {
            index: i + 1,
            start,
            end,
            downloaded_bytes: 0,
            completed: false,
            speed: 0,
        });

        current_offset = end + 1;
    }

    // Final segment: Tail Atom (trailing moov for non-faststart files)
    segments.push(Segment {
        index: streams - 1,
        start: middle_end,
        end: total_size - 1,
        downloaded_bytes: 0,
        completed: false,
        speed: 0,
    });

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

    #[test]
    fn test_calculate_video_segments_moov_prioritization() {
        let total = 50 * 1024 * 1024; // 50 MB MP4 file
        let segs = calculate_video_segments(total, 6);
        assert_eq!(segs.len(), 6);

        // Segment 0 is the moov header (2MB)
        assert_eq!(segs[0].start, 0);
        assert_eq!(segs[0].end, 2 * 1024 * 1024 - 1);

        // Final segment is the trailing moov atom (2MB)
        assert_eq!(segs[5].start, total - 2 * 1024 * 1024);
        assert_eq!(segs[5].end, total - 1);

        // Entire file is covered without any gap
        let mut covered = 0u64;
        for s in &segs {
            assert_eq!(s.start, covered);
            covered = s.end + 1;
        }
        assert_eq!(covered, total);
    }
}
