import { useState } from "react";
import { Columns3 } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";

export function ColumnVisibilityControl({
  columns,
  onVisibilityChange,
}: {
  columns: readonly { id: string; label: string; visible: boolean }[];
  onVisibilityChange: (id: string, visible: boolean) => void;
}) {
  const [showColumns, setShowColumns] = useState(false);
  return (
    <Popover.Root open={showColumns} onOpenChange={setShowColumns}>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="sm" aria-expanded={showColumns}>
          <Columns3 aria-hidden className="size-3.5 text-widget-blue" />
          Hiển thị cột
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          inert={!showColumns}
          aria-label="Hiển thị cột"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="eym-popup panel z-50 grid min-w-40 gap-1 p-2 shadow-md"
        >
          {columns.map(({ id, label, visible }) => (
            <label
              key={id}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-field px-2 text-sm hover:bg-accent"
            >
              <input
                type="checkbox"
                checked={visible}
                onChange={(event) =>
                  onVisibilityChange(id, event.currentTarget.checked)
                }
                className="accent-primary"
              />
              {label}
            </label>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
