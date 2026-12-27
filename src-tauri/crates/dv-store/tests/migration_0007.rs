//! Migration `0007`: the videos chosen from a page keep their number under the new marker.

#![allow(clippy::unwrap_used, reason = "test")]

use std::borrow::Cow;

use dv_core::DownloadId;
use dv_store::Store;
use sqlx::migrate::Migrator;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};

#[tokio::test]
async fn upgrade_from_0006_keeps_the_item_number() {
    let dir = std::env::temp_dir().join(format!("dv-store-mig7-{}", uuid::Uuid::now_v7()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("reelcrest.db");
    let all = sqlx::migrate!("./migrations");
    let old = Migrator {
        migrations: Cow::Owned(
            all.migrations
                .iter()
                .filter(|m| m.version <= 6)
                .cloned()
                .collect(),
        ),
        ..Migrator::DEFAULT
    };
    assert_eq!(old.migrations.len(), 6);
    let options = SqliteConnectOptions::new()
        .filename(&path)
        .create_if_missing(true)
        .foreign_keys(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await
        .unwrap();
    old.run(&pool).await.unwrap();
    for (id, url) in [
        ("d1", "https://page.example/ep#downvid-item=3"),
        ("d2", "https://page.example/ep#part"),
    ] {
        sqlx::query(
            "INSERT INTO downloads (id, url, request, output_dir, status, created_at) \
             VALUES (?, ?, ?, 'out', 'done', 1)",
        )
        .bind(id)
        .bind(url)
        .bind(r#"{"mode":"audio","container":"mp3","bitrateK":320}"#)
        .execute(&pool)
        .await
        .unwrap();
    }
    pool.close().await;

    let store = Store::open(&path).await.unwrap();
    for (id, url) in [
        ("d1", "https://page.example/ep#reelcrest-item=3"),
        ("d2", "https://page.example/ep#part"),
    ] {
        let id = DownloadId(id.to_owned());
        assert_eq!(store.get_download(&id).await.unwrap().unwrap().url, url);
    }
    store.close().await;
    drop(store);
    for _ in 0..40 {
        if std::fs::remove_dir_all(&dir).is_ok() {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(50)).await;
    }
}
