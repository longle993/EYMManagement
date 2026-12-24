import { Button, type ButtonProps } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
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
  const button = (
    <Button
      {...props}
      variant={variant ?? preset.variant}
      size={display === "icon" ? "icon" : props.size}
      aria-label={text}
    >
      {display !== "label" && !props.loading && (
        <Icon aria-hidden className="size-4 shrink-0" />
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
