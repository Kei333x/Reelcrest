import type { ReactNode, Ref } from "react";
import { Wordmark } from "@/components/ui/Wordmark";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/cn";
import { Captain } from "../captain/Captain";
import type { Situation } from "../captain/mood";
import { formatDuration, formatSpeed } from "./format";

interface StageHeaderProps {
  situation: Situation;
  /** `false` until the lists have been read: until then there is nothing true to say. */
  loaded: boolean;
  /** `true` if there is no download at all, not even a finished one. */
  empty: boolean;
  showCaptain: boolean;
  titleRef: Ref<HTMLHeadingElement>;
  children: ReactNode;
}

/** The top of the main window: how things are going, in words, with the Captain on his strip of film. */
export function StageHeader({
  situation,
  loaded,
  empty,
  showCaptain,
  titleRef,
  children,
}: StageHeaderProps) {
  const { headline, detail } = useWords(situation, empty);
  return (
    <header className="relative z-10 shrink-0">
      <div
        className={cn(
          "velvet flex flex-col gap-3 px-6 pt-4 pb-4 roomy:gap-4 roomy:pt-7",
          showCaptain && "roomy:pl-[236px]",
        )}
      >
        <div className="flex flex-wrap items-baseline gap-x-5 roomy:flex-nowrap">
          <h1
            ref={titleRef}
            tabIndex={-1}
            className={cn(
              "title-display text-[26px] leading-none",
              showCaptain && "roomy:absolute roomy:top-4 roomy:left-5",
            )}
          >
            <Wordmark />
          </h1>
          <div className="min-w-0">
            <p className="title-display text-lg leading-tight roomy:text-[33px]">
              {loaded ? headline : "\u00a0"}
            </p>
            <p className="tabular-nums text-sm text-stage-2 roomy:mt-1 roomy:text-[15px]">
              {loaded ? detail : "\u00a0"}
            </p>
          </div>
        </div>
        {children}
      </div>
      <div aria-hidden="true" className="film h-5">
        <div
          className="absolute top-[7px] left-0 h-1.5 bg-crest transition-[width] duration-500"
          style={{ width: `${situation.progress * 100}%` }}
        />
      </div>
      {showCaptain ? (
        // 42px under the header: the feet are on the film, the tail hangs over the side bar.
        <Captain
          mood={situation.mood}
          className="absolute bottom-[-42px] left-6 hidden h-[232px] w-[167px] roomy:block"
        />
      ) : null}
    </header>
  );
}

function useWords(
  { mood, running, waiting, failed, speedBps, etaS }: Situation,
  empty: boolean,
): { headline: string; detail: string } {
  const { t } = useTranslation();
  if (mood === "look") return { headline: t("captain.looking"), detail: t("captain.lookingHint") };
  const needsYou = t("captain.needsYou", { count: failed });
  if (mood === "work") {
    const onTheWay = t("captain.onTheWay", { count: running });
    return {
      headline: failed > 0 ? `${onTheWay}, ${needsYou}` : onTheWay,
      detail:
        speedBps === null
          ? t("captain.finishing")
          : [
              formatSpeed(speedBps),
              etaS === null ? null : t("captain.timeLeft", { time: formatDuration(etaS) }),
            ]
              .filter(Boolean)
              .join(" · "),
    };
  }
  if (mood === "need") return { headline: needsYou, detail: t("captain.needsYouHint") };
  if (waiting > 0) {
    return { headline: t("captain.holding"), detail: t("captain.waiting", { count: waiting }) };
  }
  if (empty) return { headline: t("captain.ready"), detail: t("captain.readyHint") };
  return { headline: t("captain.allHome"), detail: t("captain.allHomeHint") };
}
