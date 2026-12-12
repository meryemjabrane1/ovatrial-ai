"use client";

import { Dna, FileText, Pencil, Quote, RotateCcw, Stethoscope, X } from "lucide-react";
import { useState } from "react";
import type { PatientProfile } from "@/lib/types";

interface Props {
  profile?: PatientProfile;
  sourceName?: string;
  busy: boolean;
  onRerun: (p: PatientProfile) => void;
}

const TRI = { yes: "Yes", no: "No", unknown: "Unknown" } as const;

export default function ProfilePanel({ profile, sourceName, busy, onRerun }: Props) {
  const [editing, setEditing] = useState(false);

  if (!profile) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">Patient profile</h2>
        <div className="space-y-3">
          {[80, 60, 90, 70, 50, 75].map((w, i) => (
            <div key={i} className="shimmer h-4 rounded" style={{ width: `${w}%` }} />
          ))}
        </div>
      </section>
    );
  }

  const quote = (field: string) =>
    profile.evidence.find((e) => e.field.toLowerCase() === field.toLowerCase())?.quote ??
    profile.evidence.find((e) => e.field.toLowerCase().includes(field.toLowerCase()))?.quote;

  return (
    <section className="animate-rise rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Patient profile</h2>
          <p className="mt-1 text-[15px] font-medium leading-snug text-slate-800">{profile.patientLabel}</p>
          {sourceName && (
            <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500">
              <FileText className="size-3.5 shrink-0" /> {sourceName}
            </p>
          )}
        </div>
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            disabled={busy}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-600/25 hover:bg-brand-50 disabled:opacity-40"
          >
            <Pencil className="size-3.5" /> Correct
          </button>
        )}
      </div>

      {editing ? (
        <ProfileEditor
          profile={profile}
          onCancel={() => setEditing(false)}
          onSave={(p) => {
            setEditing(false);
            onRerun(p);
          }}
        />
      ) : (
        <div className="space-y-5 p-5">
          <p className="text-sm leading-relaxed text-slate-600">{profile.currentSituation}</p>

          <div>
            <SectionTitle icon={<Stethoscope className="size-3.5" />}>Disease and treatment</SectionTitle>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <Fact label="Histology" value={profile.histology} quote={quote("histology")} wide />
              <Fact label="FIGO stage" value={profile.figoStageAtDiagnosis ?? "—"} />
              <Fact label="Diagnosed" value={profile.diagnosisDate ?? "—"} />
              <Fact
                label="Platinum status"
                value={profile.platinumStatus.replace("platinum-", "Platinum-")}
                quote={quote("platinum")}
                tone={profile.platinumStatus === "unknown" ? "warn" : "brand"}
              />
              <Fact
                label="Platinum-free interval"
                value={profile.platinumFreeIntervalMonths != null ? `${profile.platinumFreeIntervalMonths} months` : "Unknown"}
                tone={profile.platinumFreeIntervalMonths == null ? "warn" : undefined}
              />
              <Fact label="Prior lines" value={profile.priorLinesOfTherapy != null ? String(profile.priorLinesOfTherapy) : "Unknown"} quote={quote("prior")} />
              <Fact label="ECOG" value={profile.ecog != null ? String(profile.ecog) : "Unknown"} quote={quote("ecog")} tone={profile.ecog == null ? "warn" : undefined} />
              <Fact label="Prior PARP inhibitor" value={TRI[profile.priorParpInhibitor]} quote={quote("parp")} tone={profile.priorParpInhibitor === "unknown" ? "warn" : undefined} />
              <Fact label="Prior bevacizumab" value={TRI[profile.priorBevacizumab]} quote={quote("bevacizumab")} tone={profile.priorBevacizumab === "unknown" ? "warn" : undefined} />
              <Fact label="Measurable (RECIST)" value={TRI[profile.measurableDisease]} quote={quote("measurable")} tone={profile.measurableDisease === "unknown" ? "warn" : undefined} />
              <Fact label="Brain metastases" value={TRI[profile.brainMetastases]} tone={profile.brainMetastases === "unknown" ? "warn" : undefined} />
            </dl>
          </div>

          {profile.biomarkers.length > 0 && (
            <div>
              <SectionTitle icon={<Dna className="size-3.5" />}>Biomarkers</SectionTitle>
              <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
                {profile.biomarkers.map((b, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm">
                    <span className="shrink-0 font-medium text-slate-700">{b.name}</span>
                    <span className="text-right text-slate-600">{b.result}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {profile.priorTherapies.length > 0 && (
            <div>
              <SectionTitle>Treatment history</SectionTitle>
              <ol className="space-y-2.5">
                {profile.priorTherapies.map((t, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                      {i + 1}
                    </span>
                    <div>
                      <div className="font-medium text-slate-800">{t.regimen}</div>
                      <div className="text-xs text-slate-500">
                        {t.setting}
                        {t.outcome ? ` · ${t.outcome}` : ""}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {profile.missingKeyData.length > 0 && (
            <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-inset ring-amber-600/15">
              <div className="mb-1.5 text-xs font-semibold text-amber-900">Not found in the record</div>
              <div className="flex flex-wrap gap-1.5">
                {profile.missingKeyData.map((m) => (
                  <span key={m} className="rounded-md bg-white/70 px-2 py-0.5 text-xs text-amber-900 ring-1 ring-inset ring-amber-600/15">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function SectionTitle({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <h3 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
      {icon}
      {children}
    </h3>
  );
}

function Fact({
  label,
  value,
  quote,
  tone,
  wide,
}: {
  label: string;
  value: string;
  quote?: string;
  tone?: "warn" | "brand";
  wide?: boolean;
}) {
  return (
    <div className={`group relative ${wide ? "col-span-2" : ""}`}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd
        className={`mt-0.5 flex items-center gap-1 text-sm font-medium ${
          tone === "warn" ? "text-amber-700" : tone === "brand" ? "text-brand-700" : "text-slate-900"
        }`}
      >
        <span className="first-letter:uppercase">{value}</span>
        {quote && <Quote className="size-3 shrink-0 text-slate-300 group-hover:text-brand-500" />}
      </dd>
      {quote && (
        <div className="pointer-events-none absolute left-0 top-full z-20 mt-1 hidden w-72 rounded-lg bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-100 shadow-lg group-hover:block">
          <span className="text-slate-400">From the record: </span>&ldquo;{quote}&rdquo;
        </div>
      )}
    </div>
  );
}

function ProfileEditor({
  profile,
  onCancel,
  onSave,
}: {
  profile: PatientProfile;
  onCancel: () => void;
  onSave: (p: PatientProfile) => void;
}) {
  const [draft, setDraft] = useState<PatientProfile>(profile);
  const [biomarkers, setBiomarkers] = useState(profile.biomarkers.map((b) => `${b.name}: ${b.result}`).join("\n"));
  const set = <K extends keyof PatientProfile>(k: K, v: PatientProfile[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const num = (v: string) => (v.trim() === "" ? null : Number(v));

  const save = () => {
    const parsed = biomarkers
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [name, ...rest] = l.split(":");
        return { name: name.trim(), result: rest.join(":").trim() || "reported" };
      });
    onSave({
      ...draft,
      biomarkers: parsed,
      evidence: [...draft.evidence, { field: "clinician", quote: "Profile corrected by the reviewing clinician." }],
    });
  };

  return (
    <div className="space-y-4 p-5">
      <p className="text-xs text-slate-500">
        Correct what the AI extracted, then re-run the matching. The corrected profile is used as is.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Platinum status" wide>
          <select className={inputCls} value={draft.platinumStatus} onChange={(e) => set("platinumStatus", e.target.value as PatientProfile["platinumStatus"])}>
            <option value="platinum-sensitive">Platinum-sensitive</option>
            <option value="platinum-resistant">Platinum-resistant</option>
            <option value="platinum-refractory">Platinum-refractory</option>
            <option value="unknown">Unknown</option>
          </select>
        </Field>
        <Field label="PFI (months)">
          <input className={inputCls} type="number" step="0.1" value={draft.platinumFreeIntervalMonths ?? ""} onChange={(e) => set("platinumFreeIntervalMonths", num(e.target.value))} />
        </Field>
        <Field label="Prior lines">
          <input className={inputCls} type="number" min={0} value={draft.priorLinesOfTherapy ?? ""} onChange={(e) => set("priorLinesOfTherapy", num(e.target.value))} />
        </Field>
        <Field label="ECOG">
          <select className={inputCls} value={draft.ecog ?? ""} onChange={(e) => set("ecog", num(e.target.value))}>
            <option value="">Unknown</option>
            {[0, 1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </Field>
        <TriField label="Measurable disease" value={draft.measurableDisease} onChange={(v) => set("measurableDisease", v)} />
        <TriField label="Prior PARP inhibitor" value={draft.priorParpInhibitor} onChange={(v) => set("priorParpInhibitor", v)} />
        <TriField label="Prior bevacizumab" value={draft.priorBevacizumab} onChange={(v) => set("priorBevacizumab", v)} />
        <TriField label="Brain metastases" value={draft.brainMetastases} onChange={(v) => set("brainMetastases", v)} />
        <Field label="Biomarkers (one per line, name: result)" wide>
          <textarea className={`${inputCls} h-28 font-mono text-xs`} value={biomarkers} onChange={(e) => setBiomarkers(e.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
          <X className="size-4" /> Cancel
        </button>
        <button onClick={save} className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">
          <RotateCcw className="size-4" /> Re-run matching
        </button>
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border-0 bg-white px-2.5 py-1.5 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-brand-500 focus:outline-none";

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${wide ? "col-span-2" : ""}`}>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

function TriField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: "yes" | "no" | "unknown";
  onChange: (v: "yes" | "no" | "unknown") => void;
}) {
  return (
    <Field label={label}>
      <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value as "yes" | "no" | "unknown")}>
        <option value="yes">Yes</option>
        <option value="no">No</option>
        <option value="unknown">Unknown</option>
      </select>
    </Field>
  );
}
