import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDays,
  FileText,
  MapPin,
  Stethoscope,
  Pill,
  Ticket,
  Clock,
  CalendarCheck2,
  Plus,
} from "lucide-react";
import { PageHeader, TonePill, StatusPill, Btn } from "@/components/qc";
import { PrescriptionPreview } from "@/components/prescription-preview";
import { useClinicalData, ClinicalLoading } from "@/data/use-clinical-data";
import { appointmentTimeLabel } from "@/lib/appointment-time";
import { useQueue, formatDate } from "@/lib/queue-store";
import type { PatientVisit } from "@/types/clinical";
import type { Appointment } from "@/types/local";

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1.5 whitespace-pre-wrap text-sm">{value || "Not recorded"}</dd>
    </div>
  );
}

export function Visits({ initialTab = "all" }: { initialTab?: "all" | "prescriptions" | "appointments" | "history" }) {
  const [activeTab, setActiveTab] = useState<"all" | "prescriptions" | "appointments" | "history">(initialTab);

  const visitsRemote = useClinicalData<PatientVisit[]>("/patient/visits");
  const appointmentsRemote = useClinicalData<Appointment[]>("/patient/appointments");
  const { history, clinic } = useQueue();

  if (!visitsRemote.data) {
    return <ClinicalLoading error={visitsRemote.error} retry={visitsRemote.reload} />;
  }

  const visits = visitsRemote.data;
  const prescriptions = visits.filter((v) => v.prescription?.items?.length);
  const appointments = appointmentsRemote.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <PageHeader
            title="My visits"
            sub="Consolidated hub for all your consultations, prescriptions, appointments, and visit history."
          />
        </div>
        <Link to="/patient/appointments" search={{ book: 1 } as never}>
          <Btn>
            <Plus className="size-4" /> Book New Appointment
          </Btn>
        </Link>
      </div>

      {/* Unified Section Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {[
          { id: "all", label: "Consultation Visits", count: visits.length, icon: Stethoscope },
          { id: "prescriptions", label: "Prescriptions", count: prescriptions.length, icon: Pill },
          { id: "appointments", label: "Booked Appointments", count: appointments.length, icon: CalendarCheck2 },
          { id: "history", label: "Queue Token History", count: history.length, icon: Ticket },
        ].map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                isSelected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="size-4" />
              {tab.label}
              <span
                className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                  isSelected ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: All Consultation Visits */}
      {activeTab === "all" && (
        <div className="space-y-5">
          {visits.map((v) => (
            <section className="surface overflow-hidden" key={v.id}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-4">
                <div>
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Stethoscope className="size-4 text-primary" /> {v.clinicName}
                  </h2>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3.5" />
                      {new Date(v.visitAt).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" })}
                      {v.visitAt.includes("T")
                        ? ` · ${appointmentTimeLabel(v.visitAt.slice(11, 16))}`
                        : ""}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" /> {v.clinicAddress || "Address not recorded"}
                    </span>
                  </p>
                </div>
                <TonePill tone={v.status === "completed" ? "success" : "info"}>
                  {v.status === "completed" ? "Completed" : "In progress"}
                </TonePill>
              </div>

              <div className="space-y-6 p-5">
                <dl className="grid gap-5 sm:grid-cols-2">
                  <Detail label="Doctor" value={v.doctorName} />
                  <Detail label="Visit summary" value={v.patientSummary} />
                  <Detail label="Diagnosis" value={v.diagnosis} />
                  <Detail label="Treatment plan" value={v.treatmentPlan} />
                  <Detail label="Follow-up date" value={v.followUpDate} />
                  <Detail label="Follow-up instructions" value={v.followUpInstructions} />
                </dl>

                {/* Prescription preview inside consultation */}
                <div className="border-t border-border pt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-semibold">
                      <FileText className="size-4 text-primary" /> Prescription
                    </h3>
                    {v.prescription?.items?.length ? (
                      <span className="text-xs text-muted-foreground">
                        {v.prescription.items.length} prescribed medication
                        {v.prescription.items.length === 1 ? "" : "s"}
                      </span>
                    ) : null}
                  </div>

                  {v.prescription?.items?.length ? (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            {["Medicine", "Dose", "Frequency", "Duration", "Instructions"].map(
                              (h) => (
                                <th key={h} className="p-2.5 font-medium">{h}</th>
                              ),
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {v.prescription.items.map((m, i) => (
                            <tr key={i}>
                              {[m.medicine, m.dose, m.frequency, m.duration, m.instructions].map(
                                (value, j) => (
                                  <td className="whitespace-pre-wrap p-2.5" key={j}>
                                    {value || "—"}
                                  </td>
                                ),
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No medicine prescribed for this visit.</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
                  <Link
                    className="text-sm font-medium text-primary hover:underline"
                    to="/patient/visit/$visitId"
                    params={{ visitId: v.id }}
                  >
                    Open full visit details →
                  </Link>
                  {v.prescription?.items?.length ? (
                    <>
                      <Link
                        className="text-sm font-medium text-primary hover:underline"
                        to="/patient/prescription/$visitId"
                        params={{ visitId: v.id }}
                      >
                        View prescription →
                      </Link>
                      <PrescriptionPreview visit={v} />
                    </>
                  ) : null}
                </div>
              </div>
            </section>
          ))}

          {!visits.length && (
            <p className="surface p-8 text-center text-sm text-muted-foreground">
              No visits recorded yet. Once you attend a consultation, its full record appears here.
            </p>
          )}
        </div>
      )}

      {/* Tab 2: Prescriptions Only */}
      {activeTab === "prescriptions" && (
        <div className="space-y-5">
          {prescriptions.map((v) => (
            <article className="surface p-5" key={v.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Pill className="size-4 text-primary" /> {v.clinicName}
                  </h2>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3.5" />
                      {new Date(v.visitAt).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" })}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Stethoscope className="size-3.5" /> Dr. {v.doctorName || "Attending Doctor"}
                    </span>
                    {v.prescription!.prescribedAt && (
                      <span>
                        Prescribed: {new Date(v.prescription!.prescribedAt).toLocaleDateString("en-GB")}
                      </span>
                    )}
                  </p>
                </div>
                <TonePill tone="primary">
                  {v.prescription!.items.length} medicine
                  {v.prescription!.items.length === 1 ? "" : "s"}
                </TonePill>
              </div>

              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {v.prescription!.items.map((m, i) => (
                  <li className="rounded-lg border border-border p-3 text-sm bg-muted/20" key={i}>
                    <p className="font-semibold text-foreground">{m.medicine || "Medicine"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {[m.dose, m.frequency, m.duration].filter(Boolean).join(" · ") || "As directed"}
                    </p>
                    {m.instructions && (
                      <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">
                        Instructions: {m.instructions}
                      </p>
                    )}
                  </li>
                ))}
              </ul>

              {v.prescription!.instructions && (
                <div className="mt-4 rounded-lg bg-background p-3 border border-border text-xs">
                  <span className="font-semibold text-foreground">Doctor's Advice: </span>
                  <span className="text-muted-foreground">{v.prescription!.instructions}</span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <Link
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  to="/patient/prescription/$visitId"
                  params={{ visitId: v.id }}
                >
                  <FileText className="size-4" /> Open full prescription →
                </Link>
                <PrescriptionPreview visit={v} />
              </div>
            </article>
          ))}

          {!prescriptions.length && (
            <p className="surface p-8 text-center text-sm text-muted-foreground">
              No prescriptions recorded yet. Prescriptions prescribed by your doctors appear here.
            </p>
          )}
        </div>
      )}

      {/* Tab 3: Booked Appointments */}
      {activeTab === "appointments" && (
        <div className="space-y-4">
          {appointments.map((a) => (
            <article key={a.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-foreground">{a.clinicName}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CalendarDays className="size-3.5" />
                    {a.scheduledAt.slice(0, 10)} · {appointmentTimeLabel(a.scheduledAt.slice(11))}
                  </p>
                  {a.reason && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">Reason: </span>
                      {a.reason}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <TonePill
                    tone={
                      a.status === "completed" || a.status === "confirmed"
                        ? "success"
                        : a.status === "cancelled" || a.status === "no_show"
                          ? "danger"
                          : "info"
                    }
                  >
                    {a.status.replace("_", " ")}
                  </TonePill>
                  {a.token?.tokenCode && (
                    <p className="tabular mt-2 text-xl font-bold text-primary">
                      Token: {a.token.tokenCode}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3">
                <Link
                  to="/patient/appointment/$appointmentId"
                  params={{ appointmentId: a.id }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Manage appointment details →
                </Link>
              </div>
            </article>
          ))}

          {!appointments.length && (
            <div className="surface p-8 text-center">
              <p className="text-sm text-muted-foreground">No booked appointments found.</p>
              <div className="mt-4">
                <Link to="/patient/appointments" search={{ book: 1 } as never}>
                  <Btn>Book an Appointment</Btn>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Queue Token History */}
      {activeTab === "history" && (
        <div className="surface overflow-hidden">
          <div className="border-b border-border bg-muted/20 px-6 py-4">
            <h3 className="font-semibold text-foreground">Queue Ticket History</h3>
            <p className="text-xs text-muted-foreground">Previous walk-in queue tokens and wait records</p>
          </div>
          <div className="hidden grid-cols-[1.5fr_1fr_90px_120px_90px_110px] gap-3 border-b border-border px-6 py-3 text-xs font-medium text-muted-foreground lg:grid">
            {["Clinic", "Department", "Token", "Date", "Wait time", "Status"].map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          {history.length ? (
            history.map((entry) => (
              <div
                key={entry.id ?? `${entry.clinicId}-${entry.date}-${entry.token}`}
                className="grid gap-3 border-b border-border px-5 py-4 last:border-0 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_90px_120px_90px_110px] lg:items-center lg:px-6"
              >
                <div>
                  <p className="text-sm font-medium">{entry.clinicName ?? clinic.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground lg:hidden">{entry.reason}</p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {entry.department ?? clinic.department}
                </p>
                <p className="tabular text-lg font-semibold text-primary lg:text-sm">{entry.token}</p>
                <p className="text-sm text-muted-foreground">{formatDate(entry.date ?? "")}</p>
                <p className="tabular text-sm text-muted-foreground">
                  <span className="lg:hidden">Waited </span>
                  {entry.waitMin ?? 0} min
                </p>
                <div>
                  <StatusPill status={entry.status} />
                </div>
              </div>
            ))
          ) : (
            <p className="p-10 text-center text-sm text-muted-foreground">No queue ticket history yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
