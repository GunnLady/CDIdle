import { useId, type ReactNode } from "react";
import { classNames } from "../classNames";

export type PanelProps = {
  title: string;
  subtitle?: string;
  testId?: string;
  className?: string;
  contentClassName?: string;
  contentTestId?: string;
  variant?: "default" | "strong";
  typography?: "default" | "large";
  /** Title and subtitle on one line, with thinner margins. */
  compact?: boolean;
  titleAs?: "h2" | "h3" | "h4";
  children: ReactNode;
};

export default function Panel({ title, subtitle, testId, className, contentClassName, contentTestId, variant = "default", typography = "default", compact = false, titleAs: Title = "h3", children }: PanelProps) {
  const strong = variant === "strong";
  const largeTypography = typography === "large";
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} data-testid={testId} data-panel-variant={variant} className={classNames("ui-panel-skin min-w-0 rounded-ui-panel border-ui-border shadow-ui-panel", compact ? "p-2" : "p-4", strong ? "border-2 bg-ui-panel-strong" : "border bg-ui-panel", className)}>
      <header className={classNames("shrink-0", compact ? "mb-2 flex flex-wrap items-baseline gap-x-3" : strong ? "mb-3" : "mb-4")}>
        <Title id={titleId} className={classNames("font-serif font-bold uppercase tracking-widest", largeTypography ? "text-[15px]" : "text-sm", strong ? "text-ui-accent-strong" : "text-ui-accent")}>{title}</Title>
        {subtitle && <p className={classNames(!compact && "mt-1", "text-ui-text-muted", largeTypography || compact ? "text-[13px]" : "text-xs")}>{subtitle}</p>}
        <div className={classNames("ui-panel-title-separator", compact ? "mt-1 w-full" : "mt-2")} aria-hidden="true" />
      </header>
      <div data-testid={contentTestId} className={contentClassName}>{children}</div>
    </section>
  );
}
