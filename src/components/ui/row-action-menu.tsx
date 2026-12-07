"use client";

import { Fragment } from "react";
import Link from "next/link";
import { CountPill } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

export type RowActionItem = {
  id: string;
  label: string;
  badge?: string | number | undefined;
  href?: string;
  external?: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  busy?: boolean;
  title?: string;
  tone?: "default" | "danger";
};

type RowActionMenuProps = {
  items: readonly RowActionItem[];
  label: string;
  className?: string;
};

function InlineSpinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="size-3.5 shrink-0 animate-spin"
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2"
      />
      <path
        d="M14 8a6 6 0 0 0-6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Renders row actions inline inside a sticky Actions column or mobile card:
 * `"—"` when none apply, or concise underlined text links/buttons separated
 * by quiet vertical hairline dividers (`|`).
 */
export function RowActionMenu({ items, label, className }: RowActionMenuProps) {
  if (items.length === 0) {
    return <span className="text-xs text-muted-foreground">&mdash;</span>;
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex flex-nowrap items-center justify-end gap-2.5 whitespace-nowrap",
        className,
      )}
    >
      {items.map((item, index) => {
        const isDanger = item.tone === "danger";
        const isDisabled = Boolean(item.disabled || item.busy);
        const actionClasses = cn(
          "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-1 py-1 text-sm font-medium whitespace-nowrap underline decoration-current/70 underline-offset-4 transition-colors duration-(--duration-control) ease-(--ease-control) hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:min-h-8",
          isDanger
            ? "text-danger hover:text-danger-hover"
            : "text-info hover:text-foreground",
        );

        const content = (
          <>
            {item.busy && <InlineSpinner />}
            <span>{item.label}</span>
            {item.badge !== undefined && <CountPill>{item.badge}</CountPill>}
          </>
        );

        return (
          <Fragment key={item.id}>
            {index > 0 && (
              <span
                aria-hidden="true"
                className="h-3.5 w-px shrink-0 bg-control-border/75"
              />
            )}
            {item.href && !isDisabled ? (
              item.external ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={item.title}
                  className={actionClasses}
                >
                  {content}
                </a>
              ) : (
                <Link
                  href={item.href}
                  title={item.title}
                  className={actionClasses}
                >
                  {content}
                </Link>
              )
            ) : (
              <button
                type="button"
                disabled={isDisabled}
                aria-busy={item.busy || undefined}
                title={item.title}
                onClick={item.onSelect}
                className={cn(
                  actionClasses,
                  "cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 disabled:no-underline",
                )}
              >
                {content}
              </button>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
