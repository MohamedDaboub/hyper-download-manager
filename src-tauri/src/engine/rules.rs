use chrono::Timelike;
use regex::Regex;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ConditionField {
    Domain,
    Extension,
    SizeMin,
    SizeMax,
    UrlRegex,
    FilenameRegex,
    TimeRange,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ConditionOperator {
    Equals,
    Contains,
    Matches,
    GreaterThan,
    LessThan,
    Between,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuleCondition {
    pub field: ConditionField,
    pub operator: ConditionOperator,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ActionType {
    SetDir,
    SetStreams,
    SetSpeedLimit,
    SetTag,
    SetPriority,
    AutoExtract,
    RcloneUpload,
    RunCommand,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuleAction {
    pub action_type: ActionType,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutomationRule {
    pub id: String,
    pub name: String,
    pub enabled: bool,
    pub priority: i32,
    pub conditions: Vec<RuleCondition>,
    pub actions: Vec<RuleAction>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct AppliedRuleSummary {
    pub matched_rules: Vec<String>,
    pub override_dest_dir: Option<String>,
    pub override_streams: Option<usize>,
    pub override_speed_limit: Option<u64>,
    pub tags: Vec<String>,
    pub priority: Option<String>,
    pub auto_extract: Option<bool>,
    pub rclone_target: Option<String>,
    pub run_command: Option<String>,
}

/// Checks if a single condition matches against given file and context
pub fn match_condition(
    cond: &RuleCondition,
    url_str: &str,
    file_name: &str,
    size: Option<u64>,
) -> bool {
    let lower_val = cond.value.trim().to_lowercase();

    match cond.field {
        ConditionField::Domain => {
            if let Ok(parsed) = url::Url::parse(url_str) {
                if let Some(host) = parsed.host_str() {
                    let lower_host = host.to_lowercase();
                    return match cond.operator {
                        ConditionOperator::Equals => lower_host == lower_val,
                        ConditionOperator::Contains => lower_host.contains(&lower_val),
                        ConditionOperator::Matches => {
                            Regex::new(&cond.value).map(|r| r.is_match(&lower_host)).unwrap_or(false)
                        }
                        _ => false,
                    };
                }
            }
            false
        }
        ConditionField::Extension => {
            let ext = std::path::Path::new(file_name)
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .trim_start_matches('.')
                .to_lowercase();

            let target_ext = lower_val.trim_start_matches('.').to_string();
            match cond.operator {
                ConditionOperator::Equals => ext == target_ext,
                ConditionOperator::Contains => target_ext.split(',').any(|cand| cand.trim() == ext),
                ConditionOperator::Matches => {
                    Regex::new(&cond.value).map(|r| r.is_match(&ext)).unwrap_or(false)
                }
                _ => false,
            }
        }
        ConditionField::SizeMin => {
            if let Some(s) = size {
                if let Ok(min_bytes) = cond.value.parse::<u64>() {
                    return s >= min_bytes;
                }
            }
            false
        }
        ConditionField::SizeMax => {
            if let Some(s) = size {
                if let Ok(max_bytes) = cond.value.parse::<u64>() {
                    return s <= max_bytes;
                }
            }
            false
        }
        ConditionField::UrlRegex => {
            if let Ok(re) = Regex::new(&cond.value) {
                re.is_match(url_str)
            } else {
                url_str.contains(&cond.value)
            }
        }
        ConditionField::FilenameRegex => {
            if let Ok(re) = Regex::new(&cond.value) {
                re.is_match(file_name)
            } else {
                file_name.to_lowercase().contains(&lower_val)
            }
        }
        ConditionField::TimeRange => {
            // Value format: "HH:MM-HH:MM" (e.g. "01:00-06:00")
            if let Some((start_s, end_s)) = cond.value.split_once('-') {
                let parse_hm = |s: &str| -> Option<u32> {
                    let parts: Vec<&str> = s.trim().split(':').collect();
                    if parts.len() == 2 {
                        let h = parts[0].parse::<u32>().ok()?;
                        let m = parts[1].parse::<u32>().ok()?;
                        Some(h * 60 + m)
                    } else {
                        None
                    }
                };

                if let (Some(start_min), Some(end_min)) = (parse_hm(start_s), parse_hm(end_s)) {
                    let now = chrono::Local::now();
                    let current_min = now.hour() * 60 + now.minute();

                    if start_min <= end_min {
                        return current_min >= start_min && current_min <= end_min;
                    } else {
                        // Overnight range (e.g. 23:00-06:00)
                        return current_min >= start_min || current_min <= end_min;
                    }
                }
            }
            false
        }
    }
}

/// Evaluates a list of automation rules in priority order and returns accumulated actions
pub fn evaluate_rules(
    rules: &[AutomationRule],
    url_str: &str,
    file_name: &str,
    size: Option<u64>,
) -> AppliedRuleSummary {
    let mut sorted_rules = rules.to_vec();
    sorted_rules.sort_by_key(|r| r.priority);

    let mut summary = AppliedRuleSummary::default();

    for rule in sorted_rules {
        if !rule.enabled || rule.conditions.is_empty() {
            continue;
        }

        // All conditions must match (AND logical model)
        let is_match = rule
            .conditions
            .iter()
            .all(|c| match_condition(c, url_str, file_name, size));

        if is_match {
            summary.matched_rules.push(rule.name.clone());

            for act in rule.actions {
                match act.action_type {
                    ActionType::SetDir => {
                        summary.override_dest_dir = Some(act.value);
                    }
                    ActionType::SetStreams => {
                        if let Ok(st) = act.value.parse::<usize>() {
                            summary.override_streams = Some(st.clamp(1, 32));
                        }
                    }
                    ActionType::SetSpeedLimit => {
                        if let Ok(lim) = act.value.parse::<u64>() {
                            summary.override_speed_limit = Some(lim);
                        }
                    }
                    ActionType::SetTag => {
                        if !act.value.is_empty() && !summary.tags.contains(&act.value) {
                            summary.tags.push(act.value);
                        }
                    }
                    ActionType::SetPriority => {
                        summary.priority = Some(act.value);
                    }
                    ActionType::AutoExtract => {
                        summary.auto_extract = Some(act.value == "true" || act.value == "1");
                    }
                    ActionType::RcloneUpload => {
                        summary.rclone_target = Some(act.value);
                    }
                    ActionType::RunCommand => {
                        summary.run_command = Some(act.value);
                    }
                }
            }
        }
    }

    summary
}

#[cfg(test)]
pub mod tests {
    use super::*;

    #[test]
    fn test_match_extension_condition() {
        let cond = RuleCondition {
            field: ConditionField::Extension,
            operator: ConditionOperator::Contains,
            value: "iso,dmg,img".to_string(),
        };

        assert!(match_condition(&cond, "https://example.com/arch.iso", "arch.iso", None));
        assert!(match_condition(&cond, "https://example.com/arch.dmg", "arch.dmg", None));
        assert!(!match_condition(&cond, "https://example.com/arch.zip", "arch.zip", None));
    }

    #[test]
    fn test_match_domain_condition() {
        let cond = RuleCondition {
            field: ConditionField::Domain,
            operator: ConditionOperator::Contains,
            value: "github.com".to_string(),
        };

        assert!(match_condition(&cond, "https://github.com/user/repo/releases/download/v1/app.exe", "app.exe", None));
        assert!(!match_condition(&cond, "https://gitlab.com/user/repo/app.exe", "app.exe", None));
    }

    #[test]
    fn test_evaluate_rules_pipeline() {
        let rules = vec![
            AutomationRule {
                id: "rule-iso".to_string(),
                name: "Règle Disques ISO".to_string(),
                enabled: true,
                priority: 1,
                conditions: vec![RuleCondition {
                    field: ConditionField::Extension,
                    operator: ConditionOperator::Equals,
                    value: "iso".to_string(),
                }],
                actions: vec![
                    RuleAction {
                        action_type: ActionType::SetDir,
                        value: "D:\\Downloads\\ISOs".to_string(),
                    },
                    RuleAction {
                        action_type: ActionType::SetStreams,
                        value: "16".to_string(),
                    },
                    RuleAction {
                        action_type: ActionType::SetTag,
                        value: "Système".to_string(),
                    },
                ],
            },
        ];

        let summary = evaluate_rules(&rules, "https://releases.ubuntu.com/noble/ubuntu-24.04.iso", "ubuntu-24.04.iso", Some(5_000_000_000));
        assert_eq!(summary.matched_rules.len(), 1);
        assert_eq!(summary.override_dest_dir.as_deref(), Some("D:\\Downloads\\ISOs"));
        assert_eq!(summary.override_streams, Some(16));
        assert!(summary.tags.contains(&"Système".to_string()));
    }
}
