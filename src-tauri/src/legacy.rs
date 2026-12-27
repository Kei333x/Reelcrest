//! One-time move of the data left by the versions called downVID.
//!
//! Only folder and file names change: the contents stay valid, including the encrypted cookies,
//! because `dv_auth` keeps its file format.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

const OLD_NAME: &str = "downVID";
const NEW_NAME: &str = "Reelcrest";
const OLD_DATABASE: &str = "downvid.db";
const NEW_DATABASE: &str = "reelcrest.db";
/// Cache of the old main window: it holds nothing that is not also in the database.
const OLD_WEBVIEW: &str = "io.github.kei333x.downvid";

#[derive(Debug, thiserror::Error)]
#[error(
    "The downloads and settings of downVID could not be moved to Reelcrest. Quit downVID, \
     including from its tray icon, and start Reelcrest again.\n\n{path}: {source}"
)]
pub(crate) struct MoveError {
    path: PathBuf,
    source: io::Error,
}

/// Moves the old data from `%APPDATA%` (`roaming`) and `%LOCALAPPDATA%` (`local`). `true` if there
/// was any. Does nothing once the new data folder exists.
///
/// The database folder goes last, so an interrupted or refused move is completed at the next start.
pub(crate) fn move_data(roaming: &Path, local: &Path) -> Result<bool, MoveError> {
    let (old, new) = (roaming.join(OLD_NAME), roaming.join(NEW_NAME));
    if new.exists() || !(old.join(OLD_DATABASE).exists() || old.join(NEW_DATABASE).exists()) {
        return Ok(false);
    }
    // Already renamed by an interrupted move: if downVID was started since, it made a new empty
    // database, whose log must never be put next to this one.
    if !old.join(NEW_DATABASE).exists() {
        // The log goes before the database: without it, the latest changes would be lost. If downVID
        // is running it normally holds these files open, and nothing has been moved yet.
        for suffix in ["-wal", "-shm", ""] {
            rename(
                &old.join(format!("{OLD_DATABASE}{suffix}")),
                &old.join(format!("{NEW_DATABASE}{suffix}")),
            )?;
        }
    }
    let (old_local, new_local) = (local.join(OLD_NAME), local.join(NEW_NAME));
    fs::create_dir_all(&new_local).map_err(|source| MoveError {
        path: new_local.clone(),
        source,
    })?;
    for dir in ["bin", "temp", "webview-auth", "webview-capture"] {
        rename(&old_local.join(dir), &new_local.join(dir))?;
    }
    rename(&old, &new)?;
    for leftover in [old_local.join("logs"), local.join(OLD_WEBVIEW)] {
        let _ = fs::remove_dir_all(leftover);
    }
    // Only if empty: it is also the folder downVID was installed in.
    let _ = fs::remove_dir(old_local);
    Ok(true)
}

/// Renames `from`, if it exists and `to` does not.
fn rename(from: &Path, to: &Path) -> Result<(), MoveError> {
    if !from.exists() || to.exists() {
        return Ok(());
    }
    fs::rename(from, to).map_err(|source| MoveError {
        path: from.to_owned(),
        source,
    })
}

#[cfg(test)]
#[allow(clippy::unwrap_used, reason = "test")]
mod tests {
    use super::*;

    struct Profile(PathBuf);

    impl Profile {
        fn new(name: &str) -> Self {
            let root =
                std::env::temp_dir().join(format!("reelcrest-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&root);
            for dir in ["roaming", "local"] {
                fs::create_dir_all(root.join(dir)).unwrap();
            }
            Self(root)
        }

        fn write(&self, path: &str) {
            let path = self.0.join(path);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(&path, path.file_name().unwrap().as_encoded_bytes()).unwrap();
        }

        fn has(&self, path: &str) -> bool {
            self.0.join(path).exists()
        }

        fn move_data(&self) -> Result<bool, MoveError> {
            move_data(&self.0.join("roaming"), &self.0.join("local"))
        }
    }

    impl Drop for Profile {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn old_profile(name: &str) -> Profile {
        let profile = Profile::new(name);
        for file in [
            "roaming/downVID/downvid.db",
            "roaming/downVID/downvid.db-wal",
            "roaming/downVID/cookies/site.example.dvcookies",
            "local/downVID/downvid.exe",
            "local/downVID/bin/yt-dlp.exe",
            "local/downVID/temp/job/video.part",
            "local/downVID/webview-auth/state",
            "local/downVID/logs/downvid.log",
            "local/io.github.kei333x.downvid/EBWebView/state",
        ] {
            profile.write(file);
        }
        profile
    }

    #[test]
    fn everything_worth_keeping_is_moved_once() {
        let profile = old_profile("move");
        assert!(profile.move_data().unwrap());
        for file in [
            "roaming/Reelcrest/reelcrest.db",
            "roaming/Reelcrest/reelcrest.db-wal",
            "roaming/Reelcrest/cookies/site.example.dvcookies",
            "local/Reelcrest/bin/yt-dlp.exe",
            "local/Reelcrest/temp/job/video.part",
            "local/Reelcrest/webview-auth/state",
            // The old program stays until the user uninstalls it.
            "local/downVID/downvid.exe",
        ] {
            assert!(profile.has(file), "{file}");
        }
        for gone in [
            "roaming/downVID",
            "local/downVID/logs",
            "local/io.github.kei333x.downvid",
        ] {
            assert!(!profile.has(gone), "{gone}");
        }
        assert!(!profile.move_data().unwrap());
    }

    #[test]
    fn existing_data_is_never_replaced() {
        let profile = old_profile("existing");
        profile.write("roaming/Reelcrest/reelcrest.db");
        assert!(!profile.move_data().unwrap());
        assert!(profile.has("roaming/downVID/downvid.db"));
    }

    #[test]
    fn a_new_user_has_nothing_to_move() {
        let profile = Profile::new("new");
        assert!(!profile.move_data().unwrap());
        assert!(!profile.has("local/Reelcrest"));
    }

    #[test]
    fn an_interrupted_move_is_completed() {
        let profile = old_profile("interrupted");
        let old = profile.0.join("roaming/downVID");
        fs::rename(old.join("downvid.db-wal"), old.join("reelcrest.db-wal")).unwrap();
        fs::rename(old.join("downvid.db"), old.join("reelcrest.db")).unwrap();
        assert!(profile.move_data().unwrap());
        assert!(profile.has("roaming/Reelcrest/reelcrest.db-wal"));
        assert!(profile.has("local/Reelcrest/temp/job/video.part"));
    }

    #[test]
    fn the_log_of_a_newer_database_is_left_alone() {
        let profile = old_profile("foreign-log");
        let old = profile.0.join("roaming/downVID");
        fs::remove_file(old.join("downvid.db-wal")).unwrap();
        fs::rename(old.join("downvid.db"), old.join("reelcrest.db")).unwrap();
        // downVID started again after the interruption.
        profile.write("roaming/downVID/downvid.db");
        profile.write("roaming/downVID/downvid.db-wal");
        assert!(profile.move_data().unwrap());
        assert!(profile.has("roaming/Reelcrest/reelcrest.db"));
        assert!(!profile.has("roaming/Reelcrest/reelcrest.db-wal"));
    }

    #[cfg(windows)]
    #[test]
    fn nothing_moves_while_the_old_app_is_running() {
        use std::os::windows::fs::OpenOptionsExt as _;

        let profile = old_profile("running");
        // Read and write sharing without delete, like SQLite.
        let open = fs::OpenOptions::new()
            .read(true)
            .share_mode(3)
            .open(profile.0.join("roaming/downVID/downvid.db-wal"))
            .unwrap();
        assert!(profile.move_data().is_err());
        assert!(profile.has("roaming/downVID/downvid.db"));
        assert!(profile.has("local/downVID/temp/job/video.part"));
        drop(open);
        assert!(profile.move_data().unwrap());
    }
}
