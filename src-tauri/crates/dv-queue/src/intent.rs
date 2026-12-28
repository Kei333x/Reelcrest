//! Intents recorded on active jobs.
//!
//! For an active job the commands do not write the state: they record what they want to happen
//! and terminate the process. Only the job's task writes the final state.

/// What must happen to an active job when its work stops.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Intent {
    /// No data from yt-dlp for `stall_timeout` (internal): becomes `Fail` with `Network`.
    Stall,
    /// The network settings changed (internal): becomes `Paused` and right away `Queued`.
    Restart,
    /// User pause or app shutdown: becomes `Paused`.
    Pause,
    /// Cancellation (also from `remove`): becomes `Canceled`.
    Cancel,
}

impl Intent {
    /// Precedence: `Cancel > Pause > Restart > Stall`.
    fn rank(self) -> u8 {
        match self {
            Self::Stall => 0,
            Self::Restart => 1,
            Self::Pause => 2,
            Self::Cancel => 3,
        }
    }

    /// Applies `new` to `current`: replaces it only if it has higher precedence.
    /// Returns `true` if the intent changed.
    pub(crate) fn merge(current: &mut Option<Intent>, new: Intent) -> bool {
        match current {
            Some(existing) if existing.rank() >= new.rank() => false,
            _ => {
                *current = Some(new);
                true
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ALL: [Intent; 4] = [
        Intent::Stall,
        Intent::Restart,
        Intent::Pause,
        Intent::Cancel,
    ];

    #[test]
    fn first_intent_is_always_recorded() {
        for intent in ALL {
            let mut current = None;
            assert!(Intent::merge(&mut current, intent));
            assert_eq!(current, Some(intent));
        }
    }

    #[test]
    fn higher_precedence_replaces_lower() {
        let mut current = Some(Intent::Stall);
        assert!(Intent::merge(&mut current, Intent::Restart));
        assert_eq!(current, Some(Intent::Restart));
        assert!(Intent::merge(&mut current, Intent::Pause));
        assert_eq!(current, Some(Intent::Pause));
        assert!(Intent::merge(&mut current, Intent::Cancel));
        assert_eq!(current, Some(Intent::Cancel));
    }

    #[test]
    fn lower_or_equal_precedence_is_ignored() {
        for (existing, new) in [
            (Intent::Cancel, Intent::Pause),
            (Intent::Cancel, Intent::Stall),
            (Intent::Cancel, Intent::Cancel),
            (Intent::Pause, Intent::Restart),
            (Intent::Pause, Intent::Stall),
            (Intent::Restart, Intent::Stall),
            (Intent::Pause, Intent::Pause),
            (Intent::Stall, Intent::Stall),
        ] {
            let mut current = Some(existing);
            assert!(!Intent::merge(&mut current, new), "{existing:?} + {new:?}");
            assert_eq!(current, Some(existing));
        }
    }

    #[test]
    fn pause_during_stall_wins() {
        // The stall is already recorded, then the user's pause arrives: the pause wins.
        let mut current = None;
        Intent::merge(&mut current, Intent::Stall);
        Intent::merge(&mut current, Intent::Pause);
        assert_eq!(current, Some(Intent::Pause));
    }
}
