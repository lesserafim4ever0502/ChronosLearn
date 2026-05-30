use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize)]
pub struct FsrsInput {
    pub stability: f64,
    pub difficulty: f64,
    pub rating: u32,
    pub reps: u32,
    pub lapses: u32,
    pub last_review: Option<i64>,
}

#[derive(Debug, Serialize)]
pub struct FsrsResult {
    pub stability: f64,
    pub difficulty: f64,
    pub retrievability: f64,
    pub reps: u32,
    pub lapses: u32,
    pub next_review: i64,
}

#[tauri::command]
pub async fn calculate_card_fsrs(input: FsrsInput) -> Result<FsrsResult, String> {
    tokio::task::spawn_blocking(move || calculate_schedule(input))
        .await
        .map_err(|error| error.to_string())?
}

pub fn calculate_schedule(input: FsrsInput) -> Result<FsrsResult, String> {
    if !(1..=4).contains(&input.rating) {
        return Err("rating must be between 1 and 4".to_string());
    }

    let scheduler =
        fsrs::FSRS::new(Some(&fsrs::DEFAULT_PARAMETERS)).map_err(|error| error.to_string())?;
    let current_memory_state =
        if input.reps == 0 || input.stability <= 0.0 || input.difficulty <= 0.0 {
            None
        } else {
            Some(fsrs::MemoryState {
                stability: input.stability as f32,
                difficulty: input.difficulty as f32,
            })
        };
    let days_elapsed = input
        .last_review
        .map(|last_review| {
            ((chrono::Local::now().timestamp_millis() - last_review).max(0) / 86_400_000) as u32
        })
        .unwrap_or(0);
    let states = scheduler
        .next_states(current_memory_state, 0.9, days_elapsed)
        .map_err(|error| error.to_string())?;
    let selected = match input.rating {
        1 => states.again,
        2 => states.hard,
        3 => states.good,
        4 => states.easy,
        _ => unreachable!(),
    };
    let interval_days = selected.interval.max(0.02) as f64;
    let next_review =
        chrono::Local::now().timestamp_millis() + (interval_days * 86_400_000.0).round() as i64;

    Ok(FsrsResult {
        stability: selected.memory.stability as f64,
        difficulty: selected.memory.difficulty as f64,
        retrievability: if input.last_review.is_some() {
            0.9
        } else {
            1.0
        },
        reps: input.reps + 1,
        lapses: input.lapses + u32::from(input.rating == 1),
        next_review,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn calculates_next_review_after_rating() {
        let result = calculate_schedule(FsrsInput {
            stability: 1.0,
            difficulty: 5.0,
            rating: 3,
            reps: 0,
            lapses: 0,
            last_review: None,
        })
        .unwrap();

        assert_eq!(result.reps, 1);
        assert!(result.stability > 1.0);
        assert!(result.next_review > chrono::Local::now().timestamp_millis());
    }
}
