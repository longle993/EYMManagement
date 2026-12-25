import { EyeOff } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

export function WidgetFrame({
  name,
  hide,
  children,
}: {
  name: string;
  hide: () => void;
  children: ReactNode;
}) {
  const heading = useId();
  const label = `Ẩn ${name}`;
  return (
    <section
      aria-labelledby={heading}
      className="panel flex h-full min-h-0 flex-col p-3 lg:p-4"
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h2 id={heading} className="text-base font-semibold">
          {name}
        </h2>
        <Tooltip label={label}>
          <Button size="icon" variant="ghost" aria-label={label} onClick={hide}>
            <EyeOff aria-hidden className="size-4 text-muted" />
          </Button>
        </Tooltip>
      </div>
      <div className="mt-1 min-h-0 flex-1 md:overflow-y-auto">{children}</div>
    </section>
  );
}
