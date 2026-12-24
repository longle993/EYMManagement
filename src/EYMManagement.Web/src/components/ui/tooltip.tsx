import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

interface Anchor {
  x: number;
  y: number;
  below: boolean;
}

function isOutsideViewport(bounds: DOMRect): boolean {
  return (
    bounds.bottom <= 0 ||
    bounds.top >= window.innerHeight ||
    bounds.right <= 0 ||
    bounds.left >= window.innerWidth
  );
}

function position(bounds: DOMRect): Anchor {
  const below = bounds.top < 38;
  return {
    x: Math.min(
      window.innerWidth - 70,
      Math.max(70, (bounds.left + bounds.right) / 2),
    ),
    y: below ? bounds.bottom + 6 : bounds.top - 6,
    below,
  };
}

export function Tooltip({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactElement<{ "aria-describedby"?: string }>;
}) {
  const id = useId();
  const trigger = useRef<HTMLSpanElement>(null);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [location, setLocation] = useState<Anchor | null>(null);
  const active = focused || hovered;
  const anchor = active ? location : null;
  useEffect(() => {
    if (!active) return;
    const updatePosition = () => {
      const bounds = trigger.current?.getBoundingClientRect();
      if (bounds) {
        setLocation(isOutsideViewport(bounds) ? null : position(bounds));
      }
    };
    window.addEventListener("scroll", updatePosition, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [active]);
  return (
    <span
      ref={trigger}
      className={cn("inline-flex", className)}
      onFocus={(event) => {
        setLocation(position(event.currentTarget.getBoundingClientRect()));
        setFocused(true);
      }}
      onBlur={() => setFocused(false)}
      onMouseEnter={(event) => {
        setLocation(position(event.currentTarget.getBoundingClientRect()));
        setHovered(true);
      }}
      onMouseLeave={() => setHovered(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setFocused(false);
          setHovered(false);
        }
      }}
    >
      {cloneElement(children, {
        "aria-describedby":
          [children.props["aria-describedby"], anchor && id]
            .filter(Boolean)
            .join(" ") || undefined,
      })}
      {anchor &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            className="pointer-events-none fixed z-70 -translate-x-1/2 whitespace-nowrap rounded-field bg-foreground px-2.5 py-1.5 text-xs text-surface shadow-sm"
            style={{
              left: anchor.x,
              top: anchor.y,
              translate: anchor.below ? undefined : "0 -100%",
            }}
          >
            {label}
          </span>,
          document.body,
        )}
    </span>
  );
}
