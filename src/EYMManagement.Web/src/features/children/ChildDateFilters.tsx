import { useId, useState } from "react";
import { FormField } from "@/components/forms/FormField";
import { DateField } from "@/components/ui/date-field";
import { formatDisplayDate, parseDisplayDate } from "@/lib/date-only";

type Bounds = { bornFrom: string | null; bornTo: string | null };
type Field = keyof Bounds;
const labels = { bornFrom: "Sinh từ ngày", bornTo: "Sinh đến ngày" };
const invalidDate = "Nhập ngày hợp lệ theo dd/MM/yyyy.";

function boundsKey({ bornFrom, bornTo }: Bounds) {
  return `${bornFrom ?? ""}/${bornTo ?? ""}`;
}

export function ChildDateFilters({
  bornFrom,
  bornTo,
  onChange,
}: Bounds & { onChange: (bounds: Bounds) => void }) {
  const id = useId();
  const applied = { bornFrom, bornTo };
  const key = boundsKey(applied);
  const initial = {
    bornFrom: formatDisplayDate(bornFrom ?? ""),
    bornTo: formatDisplayDate(bornTo ?? ""),
  };
  const [state, setState] = useState({ key, applied, draft: initial });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  if (state.key !== key) {
    if (boundsKey(state.applied) === key) setState({ ...state, key });
    else {
      setState({ key, applied, draft: initial });
      setErrors({});
    }
  }
  function apply(next: Bounds, draft: Record<Field, string>) {
    if (boundsKey(next) === boundsKey(state.applied)) return;
    // A second commit can arrive before the router renders the first URL update.
    setState({ ...state, applied: next, draft });
    onChange(next);
  }
  function commit(field: Field, text: string) {
    const draft = { ...state.draft, [field]: text };
    if (text === "") {
      const opposite = field === "bornFrom" ? "bornTo" : "bornFrom";
      setErrors(
        draft[opposite] && !parseDisplayDate(draft[opposite])
          ? { [opposite]: invalidDate }
          : {},
      );
      apply({ ...state.applied, [field]: null }, draft);
      return;
    }
    const next = {
      bornFrom: parseDisplayDate(draft.bornFrom),
      bornTo: parseDisplayDate(draft.bornTo),
    };
    const issues: Partial<Record<Field, string>> = {};
    for (const name of ["bornFrom", "bornTo"] as const) {
      if (draft[name] && !next[name]) issues[name] = invalidDate;
    }
    if (next.bornFrom && next.bornTo && next.bornFrom > next.bornTo)
      issues[field] = "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
    setErrors(issues);
    if (Object.keys(issues).length === 0) {
      apply(next, draft);
    }
  }
  return (["bornFrom", "bornTo"] as const).map((field) => {
    const fieldId = `${id}-${field}`;
    return (
      <FormField
        key={field}
        id={fieldId}
        label={labels[field]}
        error={errors[field]}
      >
        <DateField
          id={fieldId}
          value={state.draft[field]}
          onChange={(text) =>
            setState((current) => ({
              ...current,
              draft: { ...current.draft, [field]: text },
            }))
          }
          onCommit={(text) => commit(field, text)}
          aria-invalid={Boolean(errors[field]) || undefined}
          aria-describedby={errors[field] ? `${fieldId}-error` : undefined}
        />
      </FormField>
    );
  });
}
