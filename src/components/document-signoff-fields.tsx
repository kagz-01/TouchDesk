import { Field, TextInput } from "./ui";

export function DocumentSignoffFields({
  preparedBy,
  approvedByName,
  onChange,
  onSave,
  disabled = false,
}: {
  preparedBy: string;
  approvedByName: string;
  onChange: (field: "preparedBy" | "approvedByName", value: string) => void;
  onSave?: (field: "preparedBy" | "approvedByName", value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="no-print sm:col-span-2 rounded-xl border border-line/70 bg-background/40 p-3.5">
      <div className="mb-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Document sign-off</p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          These names appear on the document. Entering an approver name does not change its approval status.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Prepared by">
          <TextInput
            value={preparedBy}
            onChange={(event) => onChange("preparedBy", event.target.value.slice(0, 120))}
            onBlur={(event) => onSave?.("preparedBy", event.currentTarget.value)}
            disabled={disabled}
            maxLength={120}
            placeholder="Name"
          />
        </Field>
        <Field label="Approved by">
          <TextInput
            value={approvedByName}
            onChange={(event) => onChange("approvedByName", event.target.value.slice(0, 120))}
            onBlur={(event) => onSave?.("approvedByName", event.currentTarget.value)}
            disabled={disabled}
            maxLength={120}
            placeholder="Name"
          />
        </Field>
      </div>
    </div>
  );
}
