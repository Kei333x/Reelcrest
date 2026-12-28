import { RemoteImage } from "@/features/settings/RemoteImage";
import { cn } from "@/lib/cn";

interface FilmStripProps {
  /** From 0 to 1; `null` = unknown. */
  value: number | null;
  label: string;
  /** Picture that fills the frames; without it they fill with colour. */
  image: string | null;
  /** The value is not moving forward (paused): the frames lose their colour. */
  still?: boolean;
  className?: string;
}

const FRAMES = [0, 1, 2, 3, 4, 5, 6, 7];

/** Progress as a strip of film: the frames fill one after the other. */
export function FilmStrip({ value, label, image, still = false, className }: FilmStripProps) {
  const known = value === null ? null : Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={known === null ? undefined : Math.round(known * 100)}
      className={cn(
        "film grid h-[34px] grid-cols-8 gap-0.5 overflow-hidden rounded px-[3px] py-[7px]",
        known === null && "film-running",
        className,
      )}
    >
      {FRAMES.map((i) => {
        const filled = known === null ? 0 : Math.min(1, Math.max(0, known * FRAMES.length - i));
        return (
          <div
            key={i}
            className={cn(
              "overflow-hidden rounded-[1px]",
              known === null ? "bg-film-empty/40" : "bg-film-empty",
            )}
          >
            {filled > 0 ? (
              <div
                className={cn(
                  "relative h-full bg-crest transition-[clip-path] duration-500 ease-linear",
                  still && "brightness-75 grayscale",
                )}
                style={{ clipPath: `inset(0 ${100 - filled * 100}% 0 0)` }}
              >
                {image ? (
                  <RemoteImage
                    src={image}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
