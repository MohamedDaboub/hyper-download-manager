use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum CongestionStatus {
    SlowStart,
    Optimal,
    Congested,
    Recovering,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AimdMetrics {
    pub current_concurrency: usize,
    pub min_concurrency: usize,
    pub max_concurrency: usize,
    pub average_rtt_ms: f64,
    pub throttles_detected: u32,
    pub consecutive_successes: u32,
    pub status: CongestionStatus,
}

/// Adaptive Congestion Controller implementing Additive Increase / Multiplicative Decrease (RFC 5681).
pub struct AimdCongestionController {
    current_concurrency: usize,
    min_concurrency: usize,
    max_concurrency: usize,
    consecutive_successes: u32,
    success_threshold_for_increase: u32,
    throttles_detected: u32,
    rtt_samples: Vec<u64>,
    status: CongestionStatus,
}

impl AimdCongestionController {
    pub fn new(initial_concurrency: usize, min_concurrency: usize, max_concurrency: usize) -> Self {
        let min = min_concurrency.clamp(1, 64);
        let max = max_concurrency.clamp(min, 64);
        let current = initial_concurrency.clamp(min, max);

        Self {
            current_concurrency: current,
            min_concurrency: min,
            max_concurrency: max,
            consecutive_successes: 0,
            success_threshold_for_increase: 4, // 4 consecutive stable evaluations before +1 stream
            throttles_detected: 0,
            rtt_samples: Vec::with_capacity(30),
            status: CongestionStatus::SlowStart,
        }
    }

    /// Records a successful chunk delivery with an optional Round-Trip Time measurement.
    /// In healthy conditions, triggers Additive Increase (+1 stream) once threshold is reached.
    pub fn on_success(&mut self, rtt_ms: Option<u64>) -> bool {
        if let Some(rtt) = rtt_ms {
            if self.rtt_samples.len() >= 30 {
                self.rtt_samples.remove(0);
            }
            self.rtt_samples.push(rtt);
        }

        self.consecutive_successes += 1;

        if self.consecutive_successes >= self.success_threshold_for_increase {
            self.consecutive_successes = 0;
            if self.current_concurrency < self.max_concurrency {
                self.current_concurrency += 1;
                self.status = if self.current_concurrency >= self.max_concurrency {
                    CongestionStatus::Optimal
                } else {
                    CongestionStatus::SlowStart
                };
                return true; // Stream count was increased
            } else {
                self.status = CongestionStatus::Optimal;
            }
        }

        false
    }

    /// Records a congestion event, rate-limit (HTTP 429), server overload (HTTP 503) or socket timeout.
    /// Triggers Multiplicative Decrease (halves concurrency: current / 2).
    pub fn on_throttle_or_error(&mut self, status_code: Option<u16>) -> usize {
        self.throttles_detected += 1;
        self.consecutive_successes = 0;

        let reduction_factor = match status_code {
            Some(429) => 0.5, // Severe rate limit: cut by 50%
            Some(503) => 0.5, // Server overloaded: cut by 50%
            _ => 0.65,        // Socket drop: cut by 35%
        };

        let new_concurrency = ((self.current_concurrency as f64) * reduction_factor).floor() as usize;
        self.current_concurrency = new_concurrency.clamp(self.min_concurrency, self.max_concurrency);
        self.status = CongestionStatus::Congested;

        self.current_concurrency
    }

    pub fn get_metrics(&self) -> AimdMetrics {
        let avg_rtt = if self.rtt_samples.is_empty() {
            0.0
        } else {
            let sum: u64 = self.rtt_samples.iter().sum();
            sum as f64 / self.rtt_samples.len() as f64
        };

        AimdMetrics {
            current_concurrency: self.current_concurrency,
            min_concurrency: self.min_concurrency,
            max_concurrency: self.max_concurrency,
            average_rtt_ms: avg_rtt,
            throttles_detected: self.throttles_detected,
            consecutive_successes: self.consecutive_successes,
            status: self.status,
        }
    }

    pub fn current_streams(&self) -> usize {
        self.current_concurrency
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_aimd_additive_increase() {
        let mut controller = AimdCongestionController::new(4, 1, 8);
        assert_eq!(controller.current_streams(), 4);

        // 3 successes: not enough yet for +1
        assert!(!controller.on_success(Some(45)));
        assert!(!controller.on_success(Some(42)));
        assert!(!controller.on_success(Some(48)));
        assert_eq!(controller.current_streams(), 4);

        // 4th success triggers additive increase (+1)
        assert!(controller.on_success(Some(40)));
        assert_eq!(controller.current_streams(), 5);

        // Next 4 successes trigger another increase to 6
        for _ in 0..4 {
            controller.on_success(Some(40));
        }
        assert_eq!(controller.current_streams(), 6);
    }

    #[test]
    fn test_aimd_multiplicative_decrease_on_429() {
        let mut controller = AimdCongestionController::new(8, 1, 16);
        assert_eq!(controller.current_streams(), 8);

        // Server returns HTTP 429
        let decreased = controller.on_throttle_or_error(Some(429));
        assert_eq!(decreased, 4);
        assert_eq!(controller.current_streams(), 4);

        let metrics = controller.get_metrics();
        assert_eq!(metrics.status, CongestionStatus::Congested);
        assert_eq!(metrics.throttles_detected, 1);

        // Another throttle cuts 4 to 2
        controller.on_throttle_or_error(Some(503));
        assert_eq!(controller.current_streams(), 2);

        // Another throttle cuts 2 to 1 (capped at min_concurrency = 1)
        controller.on_throttle_or_error(None);
        assert_eq!(controller.current_streams(), 1);
    }

    #[test]
    fn test_aimd_respects_max_boundary() {
        let mut controller = AimdCongestionController::new(3, 1, 4);
        for _ in 0..20 {
            controller.on_success(Some(30));
        }
        assert_eq!(controller.current_streams(), 4);
        assert_eq!(controller.get_metrics().status, CongestionStatus::Optimal);
    }
}
