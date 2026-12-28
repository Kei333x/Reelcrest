//! Texts shown outside the window (tray menu, Windows notifications) in the language of the
//! settings. Those of the window are in `src/i18n/`.

use std::borrow::Cow;
use std::collections::HashMap;
use std::sync::LazyLock;

use dv_core::settings::Language;

/// Italian text of each error message, shared with the window (`src/i18n/errors.ts`).
static ITALIAN_ERRORS: LazyLock<HashMap<String, String>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../src/i18n/errors.it.json")).unwrap_or_default()
});

pub struct Texts {
    pub show: &'static str,
    pub pause_all: &'static str,
    pub resume_all: &'static str,
    pub quit: &'static str,
    completed: &'static str,
    failed: &'static str,
    many_failed: &'static str,
}

const EN: Texts = Texts {
    show: "Show Reelcrest",
    pause_all: "Pause all",
    resume_all: "Resume all",
    quit: "Quit",
    completed: "Download completed",
    failed: "Download failed",
    many_failed: "downloads failed",
};

const IT: Texts = Texts {
    show: "Mostra Reelcrest",
    pause_all: "Metti tutto in pausa",
    resume_all: "Riprendi tutto",
    quit: "Esci",
    completed: "Download completato",
    failed: "Download non riuscito",
    many_failed: "download non riusciti",
};

pub fn texts(language: Language) -> &'static Texts {
    match language {
        Language::En => &EN,
        Language::It => &IT,
    }
}

/// `message` in `language`, or as it is without a translation. Same rules as `errorText` in
/// `src/i18n/errors.ts`: a message has at most one `{placeholder}`.
pub fn error_text(message: &str, language: Language) -> Cow<'_, str> {
    if language == Language::En {
        return Cow::Borrowed(message);
    }
    if let Some(exact) = ITALIAN_ERRORS.get(message) {
        return Cow::Borrowed(exact);
    }
    ITALIAN_ERRORS
        .iter()
        .find_map(|(english, translation)| {
            let (start, end) = around_placeholder(english)?;
            let value = message.strip_prefix(start)?.strip_suffix(end)?;
            let (before, after) = around_placeholder(translation)?;
            Some(Cow::Owned(format!("{before}{value}{after}")))
        })
        .unwrap_or(Cow::Borrowed(message))
}

/// The text before and after the `{placeholder}`.
fn around_placeholder(text: &str) -> Option<(&str, &str)> {
    let (start, rest) = text.split_once('{')?;
    let (_, end) = rest.split_once('}')?;
    Some((start, end))
}

impl Texts {
    pub fn completed(&self, title: &str) -> String {
        format!("{}: {title}", self.completed)
    }

    pub fn failed(&self, title: &str) -> String {
        format!("{}: {title}", self.failed)
    }

    pub fn many_failed(&self, count: usize) -> String {
        format!("{count} {}", self.many_failed)
    }
}

#[cfg(test)]
mod tests {
    use dv_core::ErrorCode;
    use dv_extractor::errors::user_message;

    use super::*;

    #[test]
    fn errors_of_a_download_are_translated() {
        let network = user_message(ErrorCode::Network);
        assert_eq!(error_text(network, Language::En), network);
        assert!(error_text(network, Language::It).starts_with("Problema di rete"));
        assert_eq!(
            error_text(
                "The link contains 7 videos and only the first one was downloaded: use \"Analyze\" to \
                 choose the others.",
                Language::It
            ),
            "Il link contiene 7 video ed è stato scaricato solo il primo: usa \"Analizza\" per \
             scegliere gli altri."
        );
        assert_eq!(error_text("something new", Language::It), "something new");
    }
}
