import { PatientDemographics } from "@/components/patient-demographics";
import {
  AttachmentFields,
  uploadAppointmentFiles,
  type SelectedAttachment,
} from "@/components/appointment-files";
import type { PatientProfile } from "@/types/clinical";
import { TokenActions } from "@/components/appointment-tokens";
import { ClinicLocationPicker } from "@/components/clinic-location-picker";
import { PageHeader, Btn, TonePill } from "@/components/qc";
import { useState } from "react";
import { appointmentTimeLabel } from "@/lib/appointment-time";
import { AppointmentSlotPicker } from "@/components/appointment-slot-picker";
import { useClinicContext } from "@/providers/clinic-provider";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { api } from "@/api/client";
import { friendlyError } from "@/services/errors";
import { useClinicalData, ClinicalLoading } from "@/data/use-clinical-data";
import type { Appointment } from "@/types/local";
import { QueuePage } from "@/screens/patient-queue-screen";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  Clock,
  MapPin,
  CheckCircle2,
  FileText,
  PlusCircle,
  HelpCircle,
} from "lucide-react";

export function Appointments() {
  const patient = useClinicalData<PatientProfile>("/patient/profile");
  const [files, setFiles] = useState<SelectedAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const progress = (key: string, state: string, error = "") =>
    setFiles((previous) => previous.map((f) => (f.key === key ? { ...f, state, error } : f)));
  const remote = useClinicalData<Appointment[]>("/patient/appointments");
  const { clinics, selected } = useClinicContext();

  const [booking, setBooking] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("book") === "1",
  );

  const activeClinics = clinics.filter((c) => c.active !== false);
  const defaultClinicId =
    selected !== "all" && activeClinics.some((c) => c.id === selected)
      ? selected
      : (activeClinics[0]?.id ?? "");

  const [clinicId, setClinicId] = useState(defaultClinicId);
  const [reason, setReason] = useState("");
  const [review, setReview] = useState<{
    scheduledAt: string;
    reason: string;
    fullName: string;
    dateOfBirth: string;
    gender: string;
  } | null>(null);

  const [confirmed, setConfirmed] = useState<{
    id: string;
    token: { id: string; tokenCode: string; status: string };
    scheduledAt: string;
  } | null>(null);

  const [tab, setTab] = useState<"appointments" | "queue">("appointments");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0);

  const selectedClinicObj = activeClinics.find((c) => c.id === clinicId);

  return (
    <>
      <PageHeader
        title="My appointments"
        sub="Book, track and manage your consultations and appointments."
      />
      <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Btn
            onClick={() => {
              setBooking(true);
              setError("");
              setReview(null);
              setReason("");
              setFiles([]);
              setConfirmed(null);
            }}
          >
            <PlusCircle className="size-4" /> Book new appointment
          </Btn>
          <span className="text-xs text-muted-foreground">
            Appointments include a priority queue token automatically
          </span>
        </div>

        {confirmed && (
          <section className="surface mb-6 p-6 md:p-8" role="status">
            <div className="flex items-center gap-3 text-success">
              <CheckCircle2 className="size-6 shrink-0" />
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Appointment Confirmed!
              </h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Scheduled for:{" "}
              <span className="font-semibold text-foreground">
                {confirmed.scheduledAt.replace("T", " at ")}
              </span>
            </p>
            <div className="mt-4 rounded-xl border border-primary/20 bg-primary-soft/30 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Your Clinic Token Number
              </p>
              <p className="tabular mt-1 text-4xl font-extrabold text-primary">
                {confirmed.token.tokenCode}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Please arrive 10 minutes prior to your time. Your token will be announced in the
                clinic lobby.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                className="text-sm font-semibold text-primary hover:underline"
                href={"/patient/appointment/" + confirmed.id}
              >
                View appointment details →
              </a>
              <TokenActions token={confirmed.token} onChanged={remote.reload} />
            </div>

            {files.length > 0 && (
              <div className="mt-6 border-t border-border pt-5 space-y-3">
                <p className="text-xs font-medium text-foreground">
                  {files.every((f) => f.state === "Uploaded")
                    ? "All supporting medical documents uploaded privately."
                    : "Retry any pending document uploads below:"}
                </p>
                <AttachmentFields files={files} onChange={setFiles} disabled={uploading} />
                <Btn
                  type="button"
                  disabled={uploading || files.every((f) => f.state === "Uploaded")}
                  onClick={() => {
                    setUploading(true);
                    void uploadAppointmentFiles(confirmed.id, files, progress).finally(() =>
                      setUploading(false),
                    );
                  }}
                >
                  Retry unfinished uploads
                </Btn>
              </div>
            )}
          </section>
        )}

        {!remote.data ? (
          <ClinicalLoading error={remote.error} retry={remote.reload} />
        ) : (
          <div className="surface divide-y divide-border">
            {remote.data.map((a) => (
              <article key={a.id} className="p-5 md:p-6 transition hover:bg-muted/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">{a.clinicName}</h2>
                    <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <CalendarDays className="size-3.5" />
                      {a.scheduledAt.slice(0, 10)} · <Clock className="size-3.5" />
                      {appointmentTimeLabel(a.scheduledAt.slice(11))}
                    </p>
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
                    {a.token && (
                      <p className="tabular mt-2 text-xl font-bold text-primary">
                        Token {a.token.tokenCode}
                      </p>
                    )}
                  </div>
                </div>

                {a.reason && (
                  <div className="mt-3 rounded-lg bg-muted/20 p-3 text-xs text-foreground border border-border">
                    <span className="font-semibold">Reason for Appointment: </span>
                    {a.reason}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <a
                    className="text-xs font-semibold text-primary hover:underline"
                    href={`/patient/appointment/${a.id}`}
                  >
                    Manage appointment →
                  </a>
                </div>
              </article>
            ))}
            {!remote.data.length && (
              <div className="p-10 text-center">
                <CalendarDays className="mx-auto size-8 text-muted-foreground/60" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  No appointments booked yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Click "Book new appointment" above to schedule a consultation with an approved
                  doctor.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Modern Appointment Booking Dialog */}
        <Dialog
          open={booking}
          onOpenChange={(open) => {
            if (!busy) setBooking(open);
          }}
        >
          <DialogContent className="max-h-[92dvh] overflow-y-auto max-w-2xl p-6 sm:p-8">
            <DialogTitle className="text-xl font-bold">
              {review ? "Review & Confirm Appointment" : "Book an Appointment"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {review
                ? "Please verify your appointment information before submitting."
                : "Select an approved clinic, available date & time slot, and reason for consultation."}
            </DialogDescription>

            <form
              className="mt-4 space-y-6"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                if (!review) {
                  setReview({
                    scheduledAt: String(f.get("scheduledAt") ?? ""),
                    reason: reason.trim(),
                    fullName: String(f.get("fullName") ?? patient.data?.fullName ?? ""),
                    dateOfBirth: String(f.get("dateOfBirth") ?? ""),
                    gender: String(f.get("gender") ?? ""),
                  });
                  return;
                }
                setBusy(true);
                setError("");
                void (async () => {
                  if (!patient.data)
                    throw Error("Your patient profile is still loading. Please try again.");
                  await api("/patient/profile", {
                    method: "PUT",
                    body: {
                      fullName: review.fullName,
                      phone: patient.data.phone,
                      address: patient.data.address,
                      dateOfBirth: review.dateOfBirth,
                      gender: review.gender,
                    },
                  });
                  const booked = await api<{
                    id: string;
                    token: { id: string; tokenCode: string };
                  }>("/patient/appointments", {
                    method: "POST",
                    body: {
                      clinicId,
                      scheduledAt: review.scheduledAt,
                      reason: review.reason,
                      patientNotes: review.reason,
                    },
                  });
                  setConfirmed({
                    ...booked,
                    token: { ...booked.token, status: "waiting" },
                    scheduledAt: review.scheduledAt,
                  });
                  if (files.length) {
                    await uploadAppointmentFiles(booked.id, files, progress);
                  }
                  patient.reload();
                  remote.reload();
                  window.dispatchEvent(new Event("queuecare:refresh"));
                  setBooking(false);
                })()
                  .catch((e) => {
                    setError(friendlyError(e));
                    setReview(null);
                    setRefresh((n) => n + 1);
                  })
                  .finally(() => setBusy(false));
              }}
            >
              <div hidden={!!review} className="space-y-6">
                {/* Step 1: Patient Details */}
                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                    Step 1: Patient Information
                  </h3>
                  {patient.data ? (
                    <PatientDemographics
                      key={patient.data.id}
                      patient={patient.data}
                      required
                      editableName
                    />
                  ) : (
                    <ClinicalLoading error={patient.error} retry={patient.reload} />
                  )}
                </div>

                {/* Step 2: Clinic & Slot Selection */}
                <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Step 2: Choose Registered Clinic & Time Slot
                  </h3>
                  <ClinicLocationPicker
                    value={clinicId}
                    onChange={(v) => {
                      setClinicId(v);
                      setError("");
                    }}
                  />

                  {clinicId && (
                    <div className="pt-2">
                      <AppointmentSlotPicker clinicId={clinicId} refresh={refresh} />
                    </div>
                  )}
                </div>

                {/* Step 3: Single Unified "Reason for Appointment" Field */}
                <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="appointment-reason"
                      className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
                    >
                      Step 3: Reason for Appointment
                    </label>
                    <span className="text-xs text-muted-foreground">{reason.length}/2000</span>
                  </div>

                  <textarea
                    id="appointment-reason"
                    name="reason"
                    aria-label="Reason for Appointment"
                    maxLength={2000}
                    rows={4}
                    className="w-full rounded-lg border border-input bg-background p-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary"
                    placeholder="Please describe your symptoms, primary reason for this appointment, and any medical background you want the doctor to know..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />

                  {/* Quick suggestion tags */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs text-muted-foreground mr-1">Quick reasons:</span>
                    {[
                      "General Consultation",
                      "Follow-up Visit",
                      "Routine Checkup",
                      "Prescription Refill",
                      "Flu / Fever Symptoms",
                      "Back & Neck Pain",
                      "Lab Results Review",
                    ].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setReason((prev) => (prev ? `${prev}, ${tag}` : tag))}
                        className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground transition hover:border-primary/40 hover:bg-primary-soft/30 hover:text-foreground"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Step 4: Supporting Documents (5 MB Max) */}
                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                    Step 4: Supporting Medical Documents (Max 5 MB)
                  </h3>
                  <AttachmentFields files={files} onChange={setFiles} disabled={busy} />
                </div>
              </div>

              {/* Review Stage */}
              {review && (
                <section className="space-y-4 rounded-xl border border-border bg-muted/20 p-5">
                  <div className="flex items-center gap-2 text-primary font-semibold text-sm">
                    <CheckCircle2 className="size-4" /> Please verify your booking details:
                  </div>

                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <div className="rounded-lg bg-background p-3 border border-border">
                      <span className="text-xs font-semibold text-muted-foreground block">
                        Clinic
                      </span>
                      <span className="font-medium text-foreground">{selectedClinicObj?.name}</span>
                    </div>
                    <div className="rounded-lg bg-background p-3 border border-border">
                      <span className="text-xs font-semibold text-muted-foreground block">
                        Scheduled Date & Time
                      </span>
                      <span className="font-medium text-foreground">
                        {review.scheduledAt.slice(0, 10)} at{" "}
                        {appointmentTimeLabel(review.scheduledAt.slice(11))}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg bg-background p-3.5 border border-border">
                    <span className="text-xs font-semibold text-muted-foreground block">
                      Reason for Appointment
                    </span>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-foreground break-words">
                      {review.reason || "General consultation (no specific notes provided)"}
                    </p>
                  </div>

                  {files.length > 0 && (
                    <div className="rounded-lg bg-background p-3 border border-border">
                      <span className="text-xs font-semibold text-muted-foreground block">
                        Attached Documents ({files.length})
                      </span>
                      <ul className="mt-1 list-disc pl-5 text-xs text-foreground">
                        {files.map((f) => (
                          <li key={f.key}>
                            {f.title} ({Math.round(f.file.size / 1024)} KB)
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-2">
                    <Btn
                      type="button"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => setReview(null)}
                    >
                      ← Back to edit booking
                    </Btn>
                  </div>
                </section>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive"
                >
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <Btn
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setBooking(false)}
                >
                  Cancel
                </Btn>
                <Btn disabled={busy || !clinicId || !patient.data}>
                  {busy ? "Booking…" : review ? "Confirm & Book Now" : "Review Booking Details →"}
                </Btn>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </>
    </>
  );
}
