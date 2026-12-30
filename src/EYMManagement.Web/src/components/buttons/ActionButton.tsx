import { Button, type ButtonProps } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import {
  actionPresets,
  type Action,
  type ActionDisplay,
} from "./actionPresets";

interface ActionButtonProps extends Omit<ButtonProps, "children"> {
  action: Action;
  display?: ActionDisplay;
  label?: string;
}

const iconTones: Partial<Record<Action, string>> = {
  edit: "text-widget-blue",
  view: "text-widget-violet",
  delete: "text-danger",
  import: "text-widget-teal",
  export: "text-widget-orange",
};

export function ActionButton({
  action,
  display = "icon-label",
  label,
  variant,
  ...props
}: ActionButtonProps) {
  const preset = actionPresets[action];
  const text = label ?? preset.label;
  const Icon = preset.icon;
  const resolvedVariant = variant ?? preset.variant;
  const isFilled =
    resolvedVariant === "primary" || resolvedVariant === "destructive";
  const iconTone = isFilled ? undefined : iconTones[action];
  const button = (
    <Button
      {...props}
      variant={resolvedVariant}
      size={display === "icon" ? "icon" : props.size}
      aria-label={text}
      className={cn("shrink-0", props.className)}
    >
      {display !== "label" && !props.loading && (
        <Icon
          aria-hidden
          className={cn(
            "shrink-0",
            props.size === "sm" ? "size-3" : "size-3.5",
            iconTone,
          )}
        />
      )}
      {display === "responsive" && (
        <span className="hidden lg:inline">{text}</span>
      )}
      {(display === "label" || display === "icon-label") && text}
    </Button>
  );
  return display === "icon" || display === "responsive" ? (
    <Tooltip label={text}>{button}</Tooltip>
  ) : (
    button
  );
}
