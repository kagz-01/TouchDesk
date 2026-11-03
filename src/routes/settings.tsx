import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Shell, useWorkspace } from "@/components/shell";
import { Button, Empty, Field, Panel, Pill, Select, TextArea, TextInput, run } from "@/components/ui";
import { getWorkspace, saveCompany, saveLogo, addTeammate, listTeam, listAudit } from "@/lib/touchline/api";
import type { Company, Role } from "@/lib/touchline/types";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

type Tab = "company" | "branding" | "team" | "activity";

type AuditRow = {
  action: string;
  entity: string;
  entityId: string;
  detail: string;
  at: string;
  userId: string;
};

const readAsDataURL = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });

function SettingsPage() {
  const { role, company } = useWorkspace();
  const [tab, setTab] = useState<Tab>("company");
  const [form, setForm] = useState<Partial<Company>>(companyForm(company));
  const [localCompany, setLocalCompany] = useState<Company>(company);
  const [team, setTeam] = useState<{ members: { userId: string; name: string; email: string; role: string }[]; allowed: { id: string; email: string; role: string }[] } | null>(null);
  const [teamLoaded, setTeamLoaded] = useState(false);
  const [activity, setActivity] = useState<AuditRow[] | null>(null);
  const [activityLoaded, setActivityLoaded] = useState(false);

  const saveCompanySettings = async () => {
    const saved = await run("Company saved", () => saveCompany({ data: form }));
    if (saved) {
      setLocalCompany(saved.company);
      setForm(companyForm(saved.company));
    }
  };

  const saveLogoSlot = async (slot: "company" | "branding" | "signage", input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (!file) return;
    const dataUrl = await readAsDataURL(file);
    await run("Logo saved", () => saveLogo({ data: { slot, dataUrl } }));
    setLocalCompany((await getWorkspace()).company);
  };

  const logoFor = (slot: "company" | "branding" | "signage"): string => {
    if (slot === "company") return localCompany.logoCompany;
    if (slot === "branding") return localCompany.logoBranding;
    return localCompany.logoSignage;
  };

  useEffect(() => {
    let mounted = true;
    listTeam()
      .then((next) => {
        if (mounted) setTeam(next);
      })
      .catch(() => {
        // Load failure is non-fatal.
      })
      .then(() => {
        if (mounted) setTeamLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    listAudit()
      .then((rows) => {
        if (mounted) setActivity(rows);
      })
      .catch(() => {
        // viewer throws — read-only, skip silently
      })
      .then(() => {
        if (mounted) setActivityLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const onAddTeammate = async (email: string, roleValue: Role) => {
    await run("Teammate added", () =>
      addTeammate({ data: { email, role: roleValue } }),
    );
    const next = await listTeam();
    setTeam(next);
  };

  const tabButton = (label: string, value: Tab) => (
    <button
      type="button"
      onClick={() => setTab(value)}
      className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
        tab === value ? "border-gold bg-gold/15 text-gold-deep" : "border-line bg-card text-muted hover:text-ink"
      }`}
    >
      {label}
    </button>
  );

  const writable = role !== "viewer";

  return (
    <Shell>
      <PageTitle title="Settings">
        <div className="flex flex-wrap gap-1">
          {tabButton("Company", "company")}
          {tabButton("Branding", "branding")}
          {tabButton("Team", "team")}
          {tabButton("Activity", "activity")}
        </div>
      </PageTitle>

      {tab === "company" ? (
        <Panel title="Company details">
          {!writable ? (
            <p className="text-sm text-muted">Read-only: ask the boss to change company settings.</p>
          ) : (
            <form onSubmit={(e) => {
              e.preventDefault();
              void saveCompanySettings();
            }} className="grid gap-3 sm:grid-cols-2">
              <Field label="Legal name"><TextInput value={form.legalName ?? ""} onChange={(e) => setForm({ ...form, legalName: e.target.value })} /></Field>
              <Field label="Trading name"><TextInput value={form.tradingName ?? ""} onChange={(e) => setForm({ ...form, tradingName: e.target.value })} /></Field>
              <Field label="Slogan"><TextInput value={form.slogan ?? ""} onChange={(e) => setForm({ ...form, slogan: e.target.value })} /></Field>
              <Field label="PO Box"><TextInput value={form.poBox ?? ""} onChange={(e) => setForm({ ...form, poBox: e.target.value })} /></Field>
              <Field label="City"><TextInput value={form.city ?? ""} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
              <Field label="Country"><TextInput value={form.country ?? ""} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
              <Field label="Phones"><TextInput value={form.phones ?? ""} onChange={(e) => setForm({ ...form, phones: e.target.value })} /></Field>
              <Field label="Email"><TextInput value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              <Field label="Website"><TextInput value={form.website ?? ""} onChange={(e) => setForm({ ...form, website: e.target.value })} /></Field>
              <Field label="KRA PIN"><TextInput value={form.kraPin ?? ""} onChange={(e) => setForm({ ...form, kraPin: e.target.value })} /></Field>
              <Field label="VAT number"><TextInput value={form.vatNumber ?? ""} onChange={(e) => setForm({ ...form, vatNumber: e.target.value })} /></Field>
              <Field label="VAT rate (bps)"><TextInput type="number" value={String(form.vatRateBps ?? "")} onChange={(e) => setForm({ ...form, vatRateBps: e.target.value === "" ? undefined : Number(e.target.value) || undefined })} /></Field>
              <Field label="Bank name"><TextInput value={form.bankName ?? ""} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></Field>
              <Field label="Bank branch"><TextInput value={form.bankBranch ?? ""} onChange={(e) => setForm({ ...form, bankBranch: e.target.value })} /></Field>
              <Field label="Bank PO Box"><TextInput value={form.bankPoBox ?? ""} onChange={(e) => setForm({ ...form, bankPoBox: e.target.value })} /></Field>
              <Field label="Bank account name"><TextInput value={form.bankAccountName ?? ""} onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })} /></Field>
              <Field label="Bank account number"><TextInput value={form.bankAccountNumber ?? ""} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} /></Field>
              <Field label="Bank code"><TextInput value={form.bankCode ?? ""} onChange={(e) => setForm({ ...form, bankCode: e.target.value })} /></Field>
              <Field label="M-Pesa paybill"><TextInput value={form.mpesaPaybill ?? ""} onChange={(e) => setForm({ ...form, mpesaPaybill: e.target.value })} /></Field>
              <Field label="M-Pesa account"><TextInput value={form.mpesaAccount ?? ""} onChange={(e) => setForm({ ...form, mpesaAccount: e.target.value })} /></Field>
              <Field label="M-Pesa business name"><TextInput value={form.mpesaBusinessName ?? ""} onChange={(e) => setForm({ ...form, mpesaBusinessName: e.target.value })} /></Field>
              <Field label="M-Pesa contact"><TextInput value={form.mpesaContact ?? ""} onChange={(e) => setForm({ ...form, mpesaContact: e.target.value })} /></Field>
              <Field label="Default terms"><TextArea value={form.defaultTerms ?? ""} onChange={(e) => setForm({ ...form, defaultTerms: e.target.value })} className="col-span-2 sm:col-span-2" /></Field>
              <Field label="Default validity (days)"><TextInput type="number" value={String(form.defaultValidityDays ?? "")} onChange={(e) => setForm({ ...form, defaultValidityDays: e.target.value === "" ? undefined : Number(e.target.value) || undefined })} /></Field>
              <Field label="Default deposit (%)"><TextInput type="number" value={String(form.defaultDepositPercent ?? "")} onChange={(e) => setForm({ ...form, defaultDepositPercent: e.target.value === "" ? undefined : Number(e.target.value) || undefined })} /></Field>
              <Field label="Session idle (minutes)"><TextInput type="number" value={String(form.sessionIdleMinutes ?? "")} onChange={(e) => setForm({ ...form, sessionIdleMinutes: e.target.value === "" ? undefined : Number(e.target.value) || undefined })} /></Field>
              <Field label="E-TIMS mode"><Select value={form.etimsMode ?? "mock"} onChange={(e) => setForm({ ...form, etimsMode: e.target.value as "mock" | "off" | "live" })}><option>mock</option><option>off</option><option>live</option></Select></Field>
              <Field label="Quote prefix (branding)"><TextInput value={form.quotePrefixBranding ?? ""} onChange={(e) => setForm({ ...form, quotePrefixBranding: e.target.value })} /></Field>
              <Field label="Quote prefix (signage)"><TextInput value={form.quotePrefixSignage ?? ""} onChange={(e) => setForm({ ...form, quotePrefixSignage: e.target.value })} /></Field>
              <Field label="Job prefix"><TextInput value={form.jobPrefix ?? ""} onChange={(e) => setForm({ ...form, jobPrefix: e.target.value })} /></Field>
              <Field label="Delivery note prefix"><TextInput value={form.dnPrefix ?? ""} onChange={(e) => setForm({ ...form, dnPrefix: e.target.value })} /></Field>
              <Field label="Invoice prefix"><TextInput value={form.invPrefix ?? ""} onChange={(e) => setForm({ ...form, invPrefix: e.target.value })} /></Field>
              <Field label="Receipt prefix"><TextInput value={form.rctPrefix ?? ""} onChange={(e) => setForm({ ...form, rctPrefix: e.target.value })} /></Field>
              <Field label="Credit note prefix"><TextInput value={form.cnPrefix ?? ""} onChange={(e) => setForm({ ...form, cnPrefix: e.target.value })} /></Field>
              <Field label="PO prefix"><TextInput value={form.poPrefix ?? ""} onChange={(e) => setForm({ ...form, poPrefix: e.target.value })} /></Field>
              <Field label="Public request token"><TextInput value={form.publicRequestToken ?? ""} readOnly className="text-muted" /></Field>
              <div className="col-span-2 sm:col-span-2">
                <Button type="submit" variant="primary">Save company settings</Button>
              </div>
            </form>
          )}
        </Panel>
      ) : null}

      {tab === "branding" ? (
        <Panel title="Branding & logos">
          {[["company", "Company"], ["branding", "Branding"], ["signage", "Signage"]] as const}.map(
            ([slotKey, label]) => {
              const slot = slotKey as "company" | "branding" | "signage";
              const dataUrl = logoFor(slot);
              return (
                <section key={slotKey} className="rounded-xl border border-line bg-card p-4">
                  <p className="text-sm text-muted">{label} logo</p>
                  {dataUrl ? (
                    <img src={dataUrl} alt={`${label} logo`} className="mt-2 max-h-24 w-auto rounded-xl border border-line" />
                  ) : (
                    <p className="mt-2 text-sm text-muted">No logo uploaded.</p>
                  )}
                  <div className="mt-3 flex gap-2">
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="hidden"
                      data-slot={slotKey}
                      onChange={(e) => {
                        const input = e.target as HTMLInputElement | null;
                        if (!input) return;
                        void saveLogoSlot(slot, input);
                      }}
                    />
                    <label
                      className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2 text-sm text-muted hover:bg-paper"
                      onClick={() => {
                        const el = document.querySelector<HTMLInputElement>(`input[data-slot="${slotKey}"]`);
                        el?.click();
                      }}
                    >
                      Choose file
                    </label>
                  </div>
                </section>
              );
            },
          )}
        </Panel>
      ) : null}

      {tab === "team" ? (
        <Panel title="Team">
          {!teamLoaded ? (
            <p className="text-sm text-muted">Loading the team…</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <section className="rounded-xl border border-line bg-card p-4">
                <p className="font-medium text-ink mb-3">Members</p>
                {team?.members.length ? (
                  <table className="w-full text-sm border-collapse">
                    <tbody>
                      {team.members.map((m) => (
                        <tr key={m.userId} className="border-b border-line/60">
                          <td className="py-2 pr-4">{m.name}</td>
                          <td className="py-2 text-right pr-4 text-muted">{m.email}</td>
                          <td className="py-2 text-right pr-4"><Pill tone={memberTone(m.role)}>{m.role}</Pill></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <Empty text="No members." />
                )}
              </section>
              <section className="rounded-xl border border-line bg-card p-4">
                <p className="font-medium text-ink mb-3">Invited / allowed</p>
                {team?.allowed.length ? (
                  <table className="w-full text-sm border-collapse">
                    <tbody>
                      {team.allowed.map((a) => (
                        <tr key={a.id} className="border-b border-line/60">
                          <td className="py-2 pr-4">{a.email}</td>
                          <td className="py-2 text-right pr-4"><Pill tone={memberTone(a.role)}>{a.role}</Pill></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <Empty text="No invitations." />
                )}
              </section>
            </div>
          )}
          {writable ? (
            <Panel title="Add teammate">
              <form onSubmit={(e) => {
                e.preventDefault();
                const email = (e.target as HTMLFormElement).elements.namedItem("email") as HTMLInputElement | null;
                const roleSelect = (e.target as HTMLFormElement).elements.namedItem("role") as HTMLSelectElement | null;
                if (!email || !roleSelect) return;
                void onAddTeammate(email.value, roleSelect.value as Role);
                (e.target as HTMLFormElement).reset();
              }}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Email"><input name="email" type="email" className={controlClass()} required /></Field>
                  <Field label="Role"><select name="role" className={controlClass()}><option>boss</option><option>admin</option><option>viewer</option></select></Field>
                  <div className="col-span-2 sm:col-span-2"><Button type="submit" variant="gold">Add teammate</Button></div>
                </div>
              </form>
            </Panel>
          ) : null}
        </Panel>
      ) : null}

      {tab === "activity" ? (
        <Panel title="Recent activity">
          {!activityLoaded ? (
            <p className="text-sm text-muted">Loading activity…</p>
          ) : (
            activity ? (
              activity.length ? (
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="text-left py-2 pr-4">Action</th>
                      <th className="text-left py-2 pr-4">Entity</th>
                      <th className="text-left py-2 pr-4">Detail</th>
                      <th className="text-right py-2 pr-4">At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.map((row) => (
                      <tr key={`${row.at}-${row.entityId}`} className="border-b border-line/60">
                        <td className="py-2 pr-4">{row.action}</td>
                        <td className="py-2 pr-4">{row.entity}</td>
                        <td className="py-2 text-pretty pr-4">{row.detail}</td>
                        <td className="py-2 text-right text-muted pr-4">{row.at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Empty text="No recent activity." />
              )
            ) : (
              <p className="text-sm text-muted">Activity is not available for this role.</p>
            )
          )}
        </Panel>
      ) : null}
    </Shell>
  );
}

function companyForm(company: Company): Partial<Company> {
  return {
    legalName: company.legalName,
    tradingName: company.tradingName,
    slogan: company.slogan,
    poBox: company.poBox,
    city: company.city,
    country: company.country,
    phones: company.phones,
    email: company.email,
    website: company.website,
    kraPin: company.kraPin,
    vatNumber: company.vatNumber,
    vatRateBps: company.vatRateBps,
    bankName: company.bankName,
    bankBranch: company.bankBranch,
    bankPoBox: company.bankPoBox,
    bankAccountName: company.bankAccountName,
    bankAccountNumber: company.bankAccountNumber,
    bankCode: company.bankCode,
    mpesaPaybill: company.mpesaPaybill,
    mpesaAccount: company.mpesaAccount,
    mpesaBusinessName: company.mpesaBusinessName,
    mpesaContact: company.mpesaContact,
    defaultTerms: company.defaultTerms,
    defaultValidityDays: company.defaultValidityDays,
    defaultDepositPercent: company.defaultDepositPercent,
    sessionIdleMinutes: company.sessionIdleMinutes,
    etimsMode: company.etimsMode,
    quotePrefixBranding: company.quotePrefixBranding,
    quotePrefixSignage: company.quotePrefixSignage,
    jobPrefix: company.jobPrefix,
    dnPrefix: company.dnPrefix,
    invPrefix: company.invPrefix,
    rctPrefix: company.rctPrefix,
    cnPrefix: company.cnPrefix,
    poPrefix: company.poPrefix,
    publicRequestToken: company.publicRequestToken,
  };
}

function memberTone(role: string): "muted" | "gold" | "ok" | "danger" {
  if (role === "boss") return "ok";
  if (role === "admin") return "gold";
  return "muted";
}

function controlClass(): string {
  return "min-h-11 w-full rounded-xl border border-line bg-card px-3 text-ink outline-none focus:border-gold";
}
