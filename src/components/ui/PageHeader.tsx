import type { ReactNode, Ref } from "react";
import { useTranslation } from "@/i18n";
import { Button } from "./Button";

interface PageHeaderProps {
  title: string;
  onBack: () => void;
  titleRef?: Ref<HTMLHeadingElement>;
  /** Main action of the page. */
  children?: ReactNode;
}

/** Header of the pages opened from Downloads. */
export function PageHeader({ title, onBack, titleRef, children }: PageHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="shrink-0">
      <div className="velvet py-4">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4">
          <Button onClick={onBack}>{t("settings.back")}</Button>
          <h1 ref={titleRef} tabIndex={-1} className="title-display flex-1 text-2xl">
            {title}
          </h1>
          {children}
        </div>
      </div>
      <div aria-hidden="true" className="film h-4" />
    </header>
  );
}
