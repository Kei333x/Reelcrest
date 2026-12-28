import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DownloadFilter, DownloadRow_Serialize } from "@/bindings";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/cn";
import { useLoginRequest } from "../accounts/store";
import { AnalyzeDialog } from "../analyze/AnalyzeDialog";
import { situationOf } from "../captain/mood";
import { useFlightLog } from "../captain/store";
import { useSettings, useSmartMode } from "../settings/api";
import { formatQuality } from "../subscriptions/format";
import { useDownloadActions, useDownloads, useImportUrlList, useSubmitUrl } from "./api";
import { flattenRows } from "./cache";
import { DownloadsList } from "./DownloadsList";
import type { RowAction } from "./format";
import { RemoveDialog } from "./RemoveDialog";
import { StageHeader } from "./StageHeader";
import { useAnalyzeTarget } from "./store";
import { UrlBar } from "./UrlBar";
import { isLikelyUrl } from "./url";

const FILTERS: DownloadFilter[] = ["all", "active", "completed", "failed"];

interface DownloadsPageProps {
  onOpenSettings: () => void;
  onOpenSubscriptions: () => void;
}

const TEXT_INPUTS = ["text", "search", "url", "email", "tel", "password", "number"];

/** `true` if a paste on the target inserts text there. */
function isEditable(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement) return TEXT_INPUTS.includes(target.type);
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === "TEXTAREA";
}

function navItem(selected: boolean): string {
  return cn(
    "flex min-h-9 items-center justify-between gap-2 rounded-lg px-3 text-left text-sm hover:bg-hover",
    "disabled:cursor-not-allowed disabled:opacity-50",
    selected ? "bg-hover font-bold text-fg" : "text-fg-2",
  );
}

export function DownloadsPage({ onOpenSettings, onOpenSubscriptions }: DownloadsPageProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<DownloadFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<DownloadRow_Serialize | null>(null);
  const analyzeUrl = useAnalyzeTarget((s) => s.url);
  const setAnalyzeUrl = useAnalyzeTarget((s) => s.setUrl);
  const { smart, submit } = useSubmitUrl();
  const smartMode = useSmartMode();
  const settings = useSettings();
  const importList = useImportUrlList();
  const requestLogin = useLoginRequest((s) => s.request);

  const query = useDownloads(filter);
  const actions = useDownloadActions();
  const rows = useMemo(() => flattenRows(query.data), [query.data]);
  // The header tells about the unfinished downloads whatever filter is shown.
  const active = useDownloads("active");
  const all = useDownloads("all");
  const activeRows = useMemo(() => flattenRows(active.data), [active.data]);
  const failed = useFlightLog((s) => s.failed.size);
  const situation = situationOf(activeRows, failed, analyzeUrl !== null);
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage, refetch } = query;

  // Ctrl+V outside text fields: with Smart Mode it downloads right away, otherwise it opens the analysis.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isEditable(e.target) || analyzeUrl !== null) return;
      // An open modal dialog (removal, settings…) takes precedence.
      if (document.querySelector("dialog[open]")) return;
      const text = e.clipboardData?.getData("text")?.trim() ?? "";
      if (isLikelyUrl(text)) {
        e.preventDefault();
        submit(text);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [analyzeUrl, submit]);

  const loadMore = useCallback(() => {
    // Not while the list is being read (the next page would cancel the re-read), and not after a
    // failure (it would be requested forever): then only "Retry" goes on.
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);

  // Removing the last download unmounts the list together with the focused button.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousCount = useRef(rows.length);
  const focusInList = useRef(false);
  useEffect(() => {
    const active = document.activeElement;
    if (
      focusInList.current &&
      previousCount.current > 0 &&
      rows.length === 0 &&
      !query.isPending &&
      (active === null || active === document.body) &&
      !document.querySelector("dialog[open]")
    ) {
      headingRef.current?.focus();
    }
    previousCount.current = rows.length;
  }, [rows.length, query.isPending]);

  const onAction = (action: RowAction, row: DownloadRow_Serialize) => {
    if (action === "remove") setRemoveTarget(row);
    else if (action === "open") actions.open(row.id);
    else if (action === "reveal") actions.reveal(row.id);
    else actions.run(action, row.id);
  };

  return (
    <main className="flex h-screen flex-col bg-app">
      <StageHeader
        situation={situation}
        loaded={active.data !== undefined && all.data !== undefined}
        empty={flattenRows(all.data).length === 0}
        showCaptain={settings.data?.showCaptain ?? true}
        titleRef={headingRef}
      >
        <div>
          <UrlBar onSubmit={submit} smart={smart} />
          <div className="mt-2 flex flex-wrap items-center gap-x-3 text-[13px] text-stage-2">
            <label className="flex min-h-6 shrink-0 items-center gap-2 font-semibold text-on-stage">
              <input
                type="checkbox"
                role="switch"
                className="h-[17px] w-[17px] accent-accent"
                checked={smartMode.enabled}
                disabled={!smartMode.loaded || smartMode.pending}
                onChange={smartMode.toggle}
              />
              {t("downloads.smartMode")}
            </label>
            {settings.data ? (
              <span>
                {smart
                  ? t("downloads.smartOn", { quality: formatQuality(settings.data.smartRequest) })
                  : t("downloads.smartOff")}
              </span>
            ) : null}
          </div>
        </div>
      </StageHeader>

      <div className="flex min-h-0 flex-1 flex-col wide:flex-row">
        <nav
          aria-label={t("downloads.navLabel")}
          className={cn(
            "flex shrink-0 flex-wrap items-center gap-1 px-6 pt-3",
            "wide:w-[212px] wide:flex-col wide:flex-nowrap wide:items-stretch wide:gap-0.5 wide:overflow-auto wide:pr-3 wide:pb-3 wide:pl-5",
            (settings.data?.showCaptain ?? true) ? "roomy:pt-[84px]" : "wide:pt-6",
          )}
        >
          <div
            role="group"
            aria-label={t("downloads.filtersLabel")}
            className="flex gap-1 wide:flex-col wide:gap-0.5"
          >
            {FILTERS.map((value) => (
              <button
                type="button"
                key={value}
                aria-pressed={filter === value}
                className={navItem(filter === value)}
                onClick={() => setFilter(value)}
              >
                {t(`downloads.filters.${value}`)}
                {value === "active" && activeRows.length > 0 ? (
                  <span aria-hidden="true" className="tabular-nums text-[13px] text-muted">
                    {activeRows.length}
                    {active.hasNextPage ? "+" : ""}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <hr className="mx-1 h-5 border-l border-line wide:mx-0 wide:my-2 wide:h-0 wide:border-t wide:border-l-0" />
          <button
            type="button"
            className={navItem(false)}
            onClick={() => importList.mutate()}
            disabled={importList.isPending}
          >
            {t("downloads.importList")}
          </button>
          <button
            type="button"
            data-nav="subscriptions"
            className={navItem(false)}
            onClick={onOpenSubscriptions}
          >
            {t("subscriptions.nav")}
          </button>
          <button
            type="button"
            data-nav="settings"
            className={navItem(false)}
            onClick={onOpenSettings}
          >
            {t("downloads.settings")}
          </button>
        </nav>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 px-6 pt-3 pb-4">
          <div className="-ml-3 flex gap-1">
            <Button size="sm" variant="ghost" onClick={actions.pauseAll}>
              {t("downloads.pauseAll")}
            </Button>
            <Button size="sm" variant="ghost" onClick={actions.resumeAll}>
              {t("downloads.resumeAll")}
            </Button>
          </div>

          {query.isError ? (
            <div className="flex items-center gap-3">
              <ErrorMessage message={t("downloads.readError")} className="flex-1" />
              <Button onClick={() => void (isFetchNextPageError ? fetchNextPage() : refetch())}>
                {t("common.retry")}
              </Button>
            </div>
          ) : null}

          {rows.length === 0 && query.isError ? null : rows.length === 0 && !query.isPending ? (
            <div className="flex max-w-[50ch] flex-1 flex-col gap-1.5 pt-6 text-muted">
              <p className="title-display text-2xl text-fg">{t("downloads.emptyTitle")}</p>
              <p className="text-[15px]">{t("downloads.emptyHint")}</p>
            </div>
          ) : (
            <div
              className="contents"
              onFocus={() => {
                focusInList.current = true;
              }}
              onBlur={(e) => {
                // Unmounted, or lent to the removal dialog: the focus is still the list's.
                const target = e.target;
                queueMicrotask(() => {
                  if (target.isConnected && !document.querySelector("dialog[open]")) {
                    focusInList.current = false;
                  }
                });
              }}
            >
              <DownloadsList
                rows={rows}
                selectedId={selectedId}
                hasMore={Boolean(hasNextPage)}
                onLoadMore={loadMore}
                onSelect={setSelectedId}
                onAction={onAction}
                onLogin={(domain) => {
                  requestLogin(domain);
                  onOpenSettings();
                }}
              />
            </div>
          )}
        </div>
      </div>

      {analyzeUrl !== null ? (
        <AnalyzeDialog url={analyzeUrl} onClose={() => setAnalyzeUrl(null)} />
      ) : null}
      {removeTarget ? (
        <RemoveDialog
          row={removeTarget}
          onClose={() => setRemoveTarget(null)}
          onConfirm={(deleteFile) => {
            actions.remove(removeTarget.id, deleteFile);
            setRemoveTarget(null);
          }}
        />
      ) : null}
    </main>
  );
}
