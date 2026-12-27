//! A database refuses to open if a migration it already applied has changed since, even in a comment:
//! the user would lose access to the history.

#![allow(clippy::unwrap_used, reason = "test")]

use std::fmt::Write as _;

/// Start of the checksum of each migration. A new migration adds a line; no line may change.
const CHECKSUMS: &[(i64, &str)] = &[
    (1, "fed5447239ae07ca"),
    (2, "f8174e5fb810ae45"),
    (3, "5e109ea2b88b3c23"),
    (4, "1f14f3f83ff9b90c"),
    (5, "94e63e7e5c26e660"),
    (6, "f43dc82174559c26"),
    (7, "638b330d98a7f002"),
];

#[test]
fn applied_migrations_never_change() {
    let actual: Vec<(i64, String)> = sqlx::migrate!("./migrations")
        .iter()
        .map(|migration| {
            let hex = migration.checksum[..8]
                .iter()
                .fold(String::new(), |mut hex, byte| {
                    write!(hex, "{byte:02x}").unwrap();
                    hex
                });
            (migration.version, hex)
        })
        .collect();
    let expected: Vec<(i64, String)> = CHECKSUMS
        .iter()
        .map(|(version, hex)| (*version, (*hex).to_owned()))
        .collect();
    assert_eq!(actual, expected);
}
