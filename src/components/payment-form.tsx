import { useState } from "react";
import { checkMpesa, recordPayment } from "@/lib/touchline/api";
import { formatKes, parseKes, todayNairobi } from "@/lib/touchline/money";
import { Button, Field, Money, Panel, Select, TextInput, run } from "./ui";

const METHODS = [
  ["mpesa", "M-Pesa"],
  ["bank", "Bank"],
  ["cheque", "Cheque"],
  ["cash", "Cash"],
] as const;

/** Record a payment against one invoice. Used on invoice detail and payments. */
export function PaymentForm({
  invoiceId,
  balanceCents,
  clientName,
  onPaid,
  currencyCode = "KES",
  currencySymbol = "",
}: {
  invoiceId: string;
  balanceCents: number;
  clientName?: string;
  onPaid?: () => void;
  currencyCode?: string;
  currencySymbol?: string;
}) {
  const [amount, setAmount] = useState(balanceCents > 0 ? formatKes(balanceCents) : "");
  const [method, setMethod] = useState<string>("mpesa");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState(todayNairobi);
  const [note, setNote] = useState("");

  const pay = () =>
    run("Payment recorded", async () => {
      const cents = parseKes(amount);
      if (!cents || cents <= 0) throw new Error("Enter the amount received.");
      const result = await recordPayment({
        data: { invoiceId, amountCents: cents, method, reference: reference || undefined, paidOn: paidOn || undefined },
      });
      setAmount("");
      setReference("");
      setNote(result.overpaid ? "Overpaid — balance is now in the client's favour." : "");
      onPaid?.();
      return result;
    });

  const mpesaCheck = () =>
    run("", async () => {
      const result = await checkMpesa({ data: reference });
      setNote(result.note);
      return result;
    });

  return (
    <Panel title={clientName ? `Record payment — ${clientName}` : "Record payment"}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={`Amount ${currencyCode}`}>
          <TextInput value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
        </Field>
        <Field label="Method">
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={method === "mpesa" ? "M-Pesa code" : method === "cheque" ? "Cheque number" : "Reference"}>
          <TextInput value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <Field label="Paid on">
          <TextInput type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value || todayNairobi())} />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button onClick={() => void pay()}>Record payment</Button>
        {method === "mpesa" && reference ? (
          <Button variant="ghost" onClick={() => void mpesaCheck()}>
            Check M-Pesa code
          </Button>
        ) : null}
        <p className="text-sm text-muted">
          Balance <Money cents={balanceCents} currencyCode={currencyCode} currencySymbol={currencySymbol} />
        </p>
      </div>
      {note ? <p className="mt-2 text-sm text-pretty text-muted">{note}</p> : null}
    </Panel>
  );
}
