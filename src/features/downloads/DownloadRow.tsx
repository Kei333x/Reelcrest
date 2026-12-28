import { useLayoutEffect, useRef } from "react";
import type { DownloadRow_Serialize } from "@/bindings";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { FilmStrip } from "@/components/ui/FilmStrip";
import { Icon, type IconName } from "@/components/ui/Icon";
import { RemoteImage } from "@/features/settings/RemoteImage";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/cn";
import { loginSiteFor, needsLogin } from "../accounts/domain";
import {
  formatBytes,
  formatDuration,
  formatSpeed,
  type RowAction,
  rowActions,
  statusLabel,
} from "./format";

interface DownloadRowProps {
  row: DownloadRow_Serialize;
  selected: boolean;
  /** Position (1-based) and total, for screen readers: the list is virtualized. */
  position?: number;
  total?: number;
  onSelect: (id: string) => void;
  onAction: (action: RowAction, row: DownloadRow_Serialize) => void;
  /** "Sign in to <domain>" action for errors that require signing in. */
  onLogin?: (domain: string) => void;
}

// Actions shown as an icon; the others (Open, Show in folder) stay textual.
const ICON_ACTIONS: Partial<Record<RowAction, IconName>> = {
  pause: "pause",
  resume: "resume",
  retry: "retry",
  cancel: "cancel",
  remove: "remove",
};

/** Content duration as "9:56" or "1:02:03". */
function clock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function DownloadRow({
  row,
  selected,
  position,
  total,
  onSelect,
  onAction,
  onLogin,
}: DownloadRowProps) {
  const { t } = useTranslation();
  const actionsRef = useRef<HTMLDivElement>(null);
  const hadFocus = useRef(false);
  const loginDomain =
    row.status === "error" && row.error && needsLogin(row.error.code)
      ? loginSiteFor(row.extractor, row.url)
      : null;
  const title = row.title ?? row.url;
  const running = row.status === "downloading";
  const showProgress =
    row.status === "downloading" || row.status === "postprocessing" || row.status === "paused";
  const sizeText =
    row.status === "done"
      ? formatBytes(row.bytesTotal ?? row.bytesDone)
      : row.bytesTotal !== null
        ? `${formatBytes(row.bytesDone ?? 0)} / ${formatBytes(row.bytesTotal)}`
        : null;

  // If the focused action disappears (Cancel, Retry…), the focus moves to the first remaining action.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (hadFocus.current && (active === null || active === document.body)) {
      actionsRef.current?.querySelector("button")?.focus();
    }
  }, [row.status]);

  return (
    <div
      role="listitem"
      aria-current={selected ? "true" : undefined}
      aria-posinset={position}
      aria-setsize={total}
      onClick={() => onSelect(row.id)}
      onDoubleClick={row.status === "done" ? () => onAction("open", row) : undefined}
      className={cn(
        "flex min-h-[72px] items-center gap-4 border-t border-line py-2.5 pr-1 pl-3",
        // Accent bar on the left: the background alone does not reach 3:1 (WCAG 1.4.11).
        selected && "bg-selected shadow-[inset_4px_0_0_0_var(--color-accent)]",
      )}
    >
      <div className="relative h-[54px] w-24 shrink-0 overflow-hidden rounded-md bg-thumb">
        {row.thumbnailUrl ? (
          <RemoteImage src={row.thumbnailUrl} className="h-full w-full object-cover" />
        ) : null}
        {row.durationS !== null ? (
          <span className="tabular-nums absolute right-1 bottom-1 rounded-sm bg-black/80 px-1 text-xs text-white">
            {clock(row.durationS)}
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-x-5 gap-y-1.5 min-[1060px]:flex-row min-[1060px]:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-baseline gap-2">
            <span className="truncate text-[15px] font-semibold text-fg" title={title}>
              {title}
            </span>
            {row.qualityLabel ? (
              <span className="shrink-0 text-[13px] text-muted">{row.qualityLabel}</span>
            ) : null}
          </div>
          {row.playlist ? (
            <p className="truncate text-[13px] text-muted">
              {row.playlist.title} · {row.playlist.index}/{row.playlist.count}
            </p>
          ) : null}
          {row.status === "error" && row.error ? (
            <div className="flex flex-col items-start gap-1">
              <ErrorMessage
                message={row.error.message}
                detail={row.error.detail}
                live={false}
                className="border-0 bg-transparent p-0 text-[13px]"
              />
              {loginDomain && onLogin ? (
                <Button
                  variant="primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLogin(loginDomain);
                  }}
                >
                  {t("downloads.signIn", { domain: loginDomain })}
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="tabular-nums flex flex-wrap gap-x-2.5 text-[13px] text-muted">
              <span className={cn(row.status === "done" && "text-success")}>
                {statusLabel(row.status)}
              </span>
              {sizeText ? <span>{sizeText}</span> : null}
              {running ? <span>{formatSpeed(row.speedBps)}</span> : null}
              {row.subtitles ? (
                <span>
                  {t("downloads.subtitlesOf", { languages: row.subtitles.languages.join(", ") })}
                </span>
              ) : null}
            </div>
          )}
          {row.status === "done" && row.notice ? (
            <p className="truncate text-[13px] text-muted" title={t(`downloads.${row.notice}`)}>
              {t(`downloads.${row.notice}`)}
            </p>
          ) : null}
        </div>
        {showProgress ? (
          <div className="flex shrink-0 items-center gap-2.5">
            <FilmStrip
              value={row.status === "postprocessing" ? null : row.progress}
              label={t("downloads.progressOf", { title })}
              image={row.thumbnailUrl}
              still={row.status === "paused"}
              className="flex-1 min-[1060px]:w-[168px]"
            />
            <div className="tabular-nums w-[68px] text-right text-xs text-muted">
              {row.status !== "postprocessing" && row.progress !== null ? (
                <span aria-hidden="true" className="block text-sm font-bold text-fg">
                  {`${Math.floor(row.progress * 100)}%`}
                </span>
              ) : null}
              {running ? formatDuration(row.etaS) : null}
            </div>
          </div>
        ) : null}
      </div>
      <div
        ref={actionsRef}
        onDoubleClick={(e) => e.stopPropagation()}
        onFocus={() => {
          hadFocus.current = true;
        }}
        onBlur={(e) => {
          // The focus is ours only if the element was unmounted, not if the user moved elsewhere.
          const target = e.target;
          queueMicrotask(() => {
            if (target.isConnected) hadFocus.current = false;
          });
        }}
        className="flex shrink-0 items-center gap-0.5 [&>button:not([class*=w-10])]:mr-1"
      >
        {rowActions(row.status).map((action) => {
          const icon = ICON_ACTIONS[action];
          return (
            <Button
              key={action === "pause" || action === "resume" ? "toggle" : action}
              size={icon ? "icon" : "sm"}
              variant={icon ? "ghost" : "secondary"}
              aria-label={`${t(`actions.${action}`)}: ${title}`}
              title={t(`actions.${action}`)}
              onClick={(e) => {
                e.stopPropagation();
                onAction(action, row);
              }}
            >
              {icon ? <Icon name={icon} /> : null}
              <span className={icon ? "sr-only" : undefined}>{t(`actions.${action}`)}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
