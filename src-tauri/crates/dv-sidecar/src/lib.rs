//! Locating, versioning and updating the sidecar binaries.

pub mod install;
pub mod locate;
pub mod process;
pub mod resolve;
pub mod update;
pub mod version;

pub use locate::{RUNTIME_DIR, SearchDirs, Tool};
pub use resolve::{
    Channel, InstalledYtDlp, KnownVersion, YtDlpChoice, YtDlpCopies, YtDlpPreference,
    known_ytdlp_version, remember_ytdlp_version, resolve_ytdlp, tool_version, ytdlp_version,
};
pub use update::{
    HttpOptions, UpdateAction, UpdateError, UpdateOutcome, UpdateSource, Updater, apply_update,
};
pub use version::Version;
