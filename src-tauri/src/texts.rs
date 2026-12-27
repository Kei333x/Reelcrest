//! Texts shown outside the window (tray menu, Windows notifications) in the language of the
//! settings. Those of the window are in `src/i18n/`.

use dv_core::settings::Language;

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
