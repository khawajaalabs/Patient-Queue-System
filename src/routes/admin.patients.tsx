import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  MapPin,
  Search,
  SlidersHorizontal,
  Tags,
  Users,
  Stethoscope,
} from "lucide-react";
import { useClinicalData, ClinicalLoading } from "@/data/use-clinical-data";
import { useClinicContext } from "@/providers/clinic-provider";
import { PageHeader, Btn, Field, TonePill, PanelSkeleton } from "@/components/qc";
import { SelectField } from "@/components/form-controls";
import { DocumentsPanel } from "@/components/documents-panel";
import { PrescribeButton } from "@/components/prescribe-button";
import { cn } from "@/lib/utils";
import type { Condition, PatientSearchRow } from "@/types/workflow";

export const Route = createFileRoute("/admin/patients")({ component: Patients });

export function Patients() {
  const { selected, clinics } = useClinicContext();
  const [q, setQ] = useState(""),
    [clinic, setClinic] = useState(selected),
    [group, setGroup] = useState(""),
    [tab, setTab] = useState<"patients" | "documents">("patients");

  useEffect(() => {
    setClinic(selected);
    setGroup("");
  }, [selected]);

  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(timer);
  }, [q]);

  const groups = useClinicalData<Condition[]>(
    "/admin/conditions?clinicId=" + encodeURIComponent(clinic),
  );
  const remote = useClinicalData<PatientSearchRow[]>(
    "/admin/patients/search?" +
      new URLSearchParams({ q: debounced, clinicId: clinic, conditionId: group }),
  );

  const rows = remote.data ?? [];
  const withVisits = rows.filter((p) => Boolean(p.last_visit)).length;
  const withConditions = rows.filter((p) => p.conditions?.length).length;
  const seenThisMonth = rows.filter((p) => {
    if (!p.last_visit) return false;
    const d = new Date(p.last_visit);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;

  return (
    <>
      <PageHeader
        title="Patients"
        right={
          tab === "patients" ? (
            <Btn
              variant="secondary"
              onClick={() => {
                remote.reload();
                groups.reload();
              }}
            >
              Refresh
            </Btn>
          ) : undefined
        }
        sub="Find a patient, open their record, and start a consultation."
      />

      <div
        role="tablist"
        aria-label="Patient sections"
        className="mb-6 flex flex-wrap gap-1 rounded-xl border border-border bg-muted/30 p-1 text-sm"
      >
        {(
          [
            ["patients", "Patients", Users],
            ["documents", "Scans & Documents", Stethoscope],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 font-medium transition-all",
              tab === id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tab === "documents" ? (
        <DocumentsPanel />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: "Patients found",
                value: rows.length,
                icon: Users,
                tone: "bg-primary-soft text-primary",
              },
              {
                label: "With visits",
                value: withVisits,
                icon: CalendarDays,
                tone: "bg-success-soft text-success",
              },
              {
                label: "With condition tags",
                value: withConditions,
                icon: Tags,
                tone: "bg-info-soft text-info",
              },
              {
                label: "Seen this month",
                value: seenThisMonth,
                icon: Stethoscope,
                tone: "bg-warning-soft text-warning",
              },
            ].map((k) => (
              <section className="surface flex items-start justify-between gap-3 p-5" key={k.label}>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {k.label}
                  </p>
                  <p className="tabular mt-2 text-2xl font-semibold">{k.value}</p>
                </div>
                <span className={`grid size-9 place-items-center rounded-xl ${k.tone}`}>
                  <k.icon className="size-4" />
                </span>
              </section>
            ))}
          </div>

          <div className="surface mb-5 flex flex-wrap items-end gap-4 p-4">
            <div className="min-w-[220px] flex-1">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Field
                  label="Search patients"
                  placeholder="Name, email or phone"
                  className="pl-10"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
            </div>
            <label className="text-sm">
              <span className="mb-1.5 block font-medium">Clinic</span>
              <SelectField
                aria-label="Patient clinic"
                className="h-11 min-w-[180px] rounded-lg border border-input bg-card px-3 text-sm"
                value={clinic}
                onChange={(e) => {
                  setClinic(e.target.value);
                  setGroup("");
                }}
              >
                <option value="all">All clinics</option>
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectField>
            </label>
            {(q || group || clinic !== "all") && (
              <Btn
                type="button"
                variant="ghost"
                onClick={() => {
                  setQ("");
                  setGroup("");
                  setClinic(selected);
                }}
              >
                Clear filters
              </Btn>
            )}
            <p className="flex items-center gap-2 pb-3 text-xs text-muted-foreground">
              <SlidersHorizontal className="size-3.5" /> {rows.length} patients
            </p>
          </div>

          <section className="mb-5">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Tags className="size-4 text-primary" /> Condition groups
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGroup("")}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition",
                  group
                    ? "border-border bg-muted/50 text-muted-foreground hover:text-foreground"
                    : "border-primary bg-primary text-primary-foreground shadow-sm",
                )}
              >
                All patients
              </button>
              {groups.data
                ?.filter((c) => Number(c.count) > 0)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setGroup(c.id)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition",
                      group === c.id
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-muted/50 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Tags className="size-3.5" aria-hidden="true" />
                    {c.name} · {c.count}
                  </button>
                ))}
            </div>
            {groups.data && !groups.data.some((c) => Number(c.count) > 0) && (
              <p className="mt-2 text-xs text-muted-foreground">
                Condition groups appear after you add conditions to patient records.
              </p>
            )}
            {groups.error && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {groups.error}
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Group counts use explicit tags only, taken from patient records.
            </p>
          </section>

          {remote.error && remote.data && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {remote.error}
            </div>
          )}

          {!remote.data ? (
            <PanelSkeleton rows={5} />
          ) : (
            <div className="surface overflow-hidden">
              <div className="hidden gap-4 border-b border-border bg-muted/30 px-5 py-3 text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground lg:grid lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                <span>Patient</span>
                <span>Last visit</span>
                <span>Clinic</span>
                <span>Conditions</span>
                <span>Action</span>
              </div>
              {rows.map((p) => (
                <div
                  key={p.id}
                  className="grid items-center gap-3 border-b border-border px-5 py-4 text-sm last:border-0 transition-colors hover:bg-muted/30 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-xs font-bold text-primary">
                      {p.full_name
                        .split(" ")
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium">{p.full_name}</p>
                      <p className="break-words text-xs text-muted-foreground">
                        {p.email} · {p.phone}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    {p.last_visit?.slice(0, 10) || "No visits yet"}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0">{p.clinic_name || "—"}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.conditions?.length ? (
                      p.conditions.map((c) => (
                        <TonePill tone="primary" key={c.name}>
                          {c.name}
                        </TonePill>
                      ))
                    ) : (
                      <span className="text-muted-foreground">No tags</span>
                    )}
                  </div>
                  <div className="flex flex-col items-start gap-2">
                    <a
                      className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                      href={
                        "/admin/patient-record/" + p.id + "?clinicId=" + encodeURIComponent(clinic)
                      }
                    >
                      Open record →
                    </a>
                    {clinic !== "all" && <PrescribeButton patientId={p.id} clinicId={clinic} />}
                  </div>
                </div>
              ))}
              {!rows.length && (
                <div className="p-10 text-center">
                  <Search className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    No patients match. Try another name, clinic or condition.
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
