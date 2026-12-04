import { useAuth } from "@/providers/auth-provider";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  Ticket,
  Users,
  BellRing,
  CalendarDays,
  Stethoscope,
  FileText,
  Activity,
  PlusCircle,
  Building2,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { formatTime, useQueue, formatDate } from "@/lib/queue-store";
import { PatientStatus } from "@/components/queue-feedback";
import { Btn, Label, LiveDot, StatusPill, TonePill } from "@/components/qc";
import { useClinicalData } from "@/data/use-clinical-data";
import { PrescriptionPreview } from "@/components/prescription-preview";
import { appointmentTimeLabel } from "@/lib/appointment-time";
import type { PatientVisit } from "@/types/clinical";
import type { Appointment } from "@/types/local";

export function QueueHero() {
  const { mine, serving, ahead, eta, waiting, avgMin, clinic, open } = useQueue();

  if (!mine) {
    return (
      <section
        className="surface overflow-hidden p-6 md:p-8 bg-gradient-to-br from-card via-card to-primary/5 border border-primary/20 shadow-soft"
        aria-label="Active queue status"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
              <Activity className="size-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Active Queue Status
              </h2>
              <p className="text-xs text-muted-foreground">Real-time clinic waiting line monitor</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
              open
                ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                : "bg-muted text-muted-foreground border border-border"
            }`}
          >
            <span
              className={`size-2 rounded-full ${open ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground"}`}
            />
            {open ? "Queue is Active & Calling" : "Queue Currently Closed"}
          </span>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border/80 bg-background/80 backdrop-blur-sm p-6 shadow-sm">
            <span className="inline-block rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Your Position
            </span>
            <p className="mt-3 text-2xl font-extrabold tracking-tight text-foreground">
              No active queue token today
            </p>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              Join the live clinic queue to get your sequential token number and follow your
              position in line.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {open ? (
                <Link to="/patient/get-token">
                  <Btn>
                    <PlusCircle className="size-4" /> Join clinic queue
                  </Btn>
                </Link>
              ) : (
                <Btn type="button" disabled title="The clinic queue is closed right now.">
                  <PlusCircle className="size-4" /> Book an appointment to join the queue
                </Btn>
              )}
              <Link to="/patient/appointments">
                <Btn variant="secondary">View appointments</Btn>
              </Link>
            </div>
            {!open && (
              <p className="mt-3 text-xs text-muted-foreground">
                The clinic queue is closed right now. Book an appointment, then join the live queue
                when it opens.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-border/80 bg-background/80 backdrop-blur-sm p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="inline-block rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Running Queue · {clinic.name}
              </span>
              <span className="text-xs text-muted-foreground font-medium">Updated live</span>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-card p-3.5 border border-border/70 text-center shadow-xs">
                <dt className="text-[11px] font-medium text-muted-foreground">Now Serving</dt>
                <dd className="tabular mt-1 text-2xl font-black text-primary">
                  {serving?.token ?? "—"}
                </dd>
              </div>
              <div className="rounded-xl bg-card p-3.5 border border-border/70 text-center shadow-xs">
                <dt className="text-[11px] font-medium text-muted-foreground">Waiting</dt>
                <dd className="tabular mt-1 text-2xl font-black text-foreground">
                  {waiting.length}
                </dd>
              </div>
              <div className="rounded-xl bg-card p-3.5 border border-border/70 text-center shadow-xs">
                <dt className="text-[11px] font-medium text-muted-foreground">Est. Wait</dt>
                <dd className="tabular mt-1 text-2xl font-black text-foreground">
                  ~{waiting.length * (avgMin || 5)}m
                </dd>
              </div>
            </dl>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Building2 className="size-3.5 text-primary" /> {clinic.department} · Dr.{" "}
              {clinic.doctor}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const isServing = mine.status === "serving";
  const total = Math.max(waiting.length + (serving ? 1 : 0), 1);
  const progress = isServing ? 100 : Math.round(((total - ahead) / (total + 1)) * 100);

  return (
    <section
      className="surface overflow-hidden bg-gradient-to-br from-card via-card to-primary/5 border border-primary/30 shadow-soft"
      aria-label="Active queue status"
    >
      <div className="grid md:grid-cols-[1.15fr_1fr]">
        <div className="border-b border-border p-7 md:border-b-0 md:border-r md:p-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
                <Activity className="size-4" />
              </div>
              <Label>Active Queue Token</Label>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 border border-emerald-500/20">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" /> Live Tracking
            </span>
          </div>

          <div
            key={mine.token}
            className="token-in tabular mt-4 text-[68px] font-black leading-none tracking-[-0.04em] text-foreground md:text-[90px]"
          >
            {mine.token}
          </div>

          <div className="mt-4 flex items-center gap-3">
            <StatusPill status={mine.status} />
            <span className="text-sm font-semibold text-foreground">
              {isServing
                ? "Your turn! Please enter consultation room"
                : ahead === 0
                  ? "You are next in line"
                  : `Position in line: #${ahead + 1}`}
            </span>
          </div>

          <p className="mt-3 text-[13px] text-muted-foreground">
            {clinic.name} · {clinic.department} · Dr. {clinic.doctor}
          </p>

          <div className="mt-6">
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-primary-hover transition-all duration-700 shadow-sm"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-2.5 flex justify-between text-xs font-medium text-muted-foreground">
              <span>Token issued: {mine.joinedAt}</span>
              <span>{isServing ? "Consulting now" : `${ahead} patients ahead`}</span>
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 md:grid-cols-1 md:divide-y bg-muted/10">
          {[
            {
              icon: Ticket,
              label: "Now serving",
              value: serving?.token ?? "—",
              hint: serving ? "In consultation" : "Paused",
              color: "text-primary",
            },
            {
              icon: Users,
              label: "Current queue position",
              value: isServing ? "Now" : `#${ahead + 1}`,
              hint: isServing ? "Active" : `${ahead} waiting ahead`,
              color: "text-foreground",
            },
            {
              icon: Clock,
              label: "Estimated wait time",
              value: isServing ? "Now" : `~${eta} min`,
              hint: `≈ ${avgMin} min per patient`,
              color: "text-foreground",
            },
          ].map((s, i) => (
            <div
              key={s.label}
              className={`flex items-center gap-4 p-5 sm:p-6 md:px-8 ${
                i === 2
                  ? "sm:col-span-2 sm:border-t sm:border-border md:col-span-1 md:border-t-0"
                  : ""
              } ${i === 0 ? "sm:border-r sm:border-border md:border-r-0" : ""}`}
            >
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-card border border-border shadow-xs text-primary">
                <s.icon className="size-5" />
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">{s.label}</dt>
                <dd className={`tabular mt-0.5 text-2xl font-extrabold tracking-tight ${s.color}`}>
                  {s.value}{" "}
                  <span className="text-xs font-normal text-muted-foreground">{s.hint}</span>
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function HomeVisitsSection() {
  const remote = useClinicalData<PatientVisit[]>("/patient/visits");
  const visits = remote.data ?? [];
  const recentVisits = visits.slice(0, 3);

  return (
    <section className="surface p-6 md:p-8" aria-label="My Visits">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
            <CalendarDays className="size-5 text-primary" /> My Visits & Prescriptions
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Complete records of your consultations, diagnosis, and medical prescriptions
          </p>
        </div>
        <Link
          to="/patient/visits"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          View all visits ({visits.length}) <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <div className="mt-5 space-y-4">
        {recentVisits.length > 0 ? (
          recentVisits.map((v) => (
            <article
              key={v.id}
              className="rounded-2xl border border-border bg-card/60 backdrop-blur-xs p-5 transition-all hover:border-primary/40 hover:shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-xs font-black text-primary">
                    {v.doctorName
                      ? v.doctorName
                          .split(" ")
                          .map((w) => w[0])
                          .slice(0, 2)
                          .join("")
                      : "Dr"}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground text-sm">{v.clinicName}</h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span>
                        {new Date(v.visitAt).toLocaleDateString("en-GB", {
                          timeZone: "Asia/Karachi",
                        })}
                        {v.visitAt.includes("T")
                          ? ` · ${appointmentTimeLabel(v.visitAt.slice(11, 16))}`
                          : ""}
                      </span>
                      <span>•</span>
                      <span>Dr. {v.doctorName || "Attending Doctor"}</span>
                    </p>
                  </div>
                </div>
                <TonePill tone={v.status === "completed" ? "success" : "info"}>
                  {v.status === "completed" ? "Completed" : "In Progress"}
                </TonePill>
              </div>

              {v.diagnosis && (
                <div className="mt-3.5 rounded-xl bg-muted/30 p-3 text-xs border border-border/80">
                  <span className="font-semibold text-foreground">Diagnosis: </span>
                  <span className="text-muted-foreground">{v.diagnosis}</span>
                  {v.patientSummary && (
                    <p className="mt-1 text-muted-foreground">{v.patientSummary}</p>
                  )}
                </div>
              )}

              {/* Medicine pills preview */}
              {v.prescription?.items?.length ? (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-muted-foreground mr-1">
                    Rx Meds:
                  </span>
                  {v.prescription.items.slice(0, 3).map((item, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-md bg-primary-soft/50 px-2 py-0.5 text-[11px] font-medium text-accent-foreground"
                    >
                      💊 {item.medicine}
                    </span>
                  ))}
                  {v.prescription.items.length > 3 && (
                    <span className="text-[11px] text-muted-foreground">
                      +{v.prescription.items.length - 3} more
                    </span>
                  )}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3.5">
                <Link
                  to="/patient/visit/$visitId"
                  params={{ visitId: v.id }}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  View full visit record →
                </Link>
                {v.prescription?.items?.length ? (
                  <>
                    <Link
                      to="/patient/prescription/$visitId"
                      params={{ visitId: v.id }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <FileText className="size-3.5" />
                      View prescription →
                    </Link>
                    <PrescriptionPreview visit={v} />
                  </>
                ) : null}
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-2xl border border-border bg-muted/10 p-8 text-center">
            <h3 className="font-semibold text-foreground">Book your next appointment</h3>
            <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
              No visits recorded yet. When you visit a clinic, consultation summaries, vital signs,
              and prescriptions will appear here.
            </p>
            <div className="mt-4">
              <Link to="/patient/appointments" search={{ book: 1 } as never}>
                <Btn>
                  <CalendarDays className="size-4" /> Book appointment
                </Btn>
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function HomeAppointmentsSection() {
  const remote = useClinicalData<Appointment[]>("/patient/appointments");
  const appointments = remote.data ?? [];
  return (
    <section className="surface p-6 md:p-8" aria-label="My appointments">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground">
            <CalendarDays className="size-5 text-primary" /> My Appointments
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Your booked appointments and tokens.
          </p>
        </div>
        <Link to="/patient/appointments" search={{ book: 1 } as never}>
          <Btn variant="secondary">Book appointment</Btn>
        </Link>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {appointments.map((a) => (
          <article key={a.id} className="rounded-xl border border-border bg-background/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-foreground">{a.clinicName}</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CalendarDays className="size-3.5" /> {a.scheduledAt.slice(0, 10)} ·
                  {appointmentTimeLabel(a.scheduledAt.slice(11))}
                </p>
              </div>
              <TonePill tone={a.status === "cancelled" ? "danger" : "primary"}>
                {a.status.replace("_", " ")}
              </TonePill>
            </div>
            {a.reason && <p className="mt-2 text-sm text-muted-foreground">{a.reason}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {a.token?.tokenCode && (
                <span className="tabular font-semibold text-primary">
                  Token {a.token.tokenCode}
                </span>
              )}
              <Link
                to="/patient/appointment/$appointmentId"
                params={{ appointmentId: a.id }}
                className="ml-auto text-xs font-medium text-primary hover:underline"
              >
                Manage appointment →
              </Link>
            </div>
          </article>
        ))}
        {!appointments.length && (
          <p className="sm:col-span-2 p-6 text-center text-sm text-muted-foreground">
            No appointments booked yet.
          </p>
        )}
      </div>
    </section>
  );
}

export function Dashboard() {
  const { mine, clinic, open } = useQueue();
  const { profile } = useAuth();

  return (
    <div className="space-y-8">
      {/* Top Header & Glance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-tight md:text-[34px] text-foreground">
            Good morning, {profile?.fullName.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your appointments, visits and prescriptions — all in one place.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-xs">
          <Building2 className="size-3.5 text-primary" />
          <span>Active Clinic: </span>
          <strong className="text-foreground">{clinic.name}</strong>
        </div>
      </div>
      {/* Appointments */}
      <HomeAppointmentsSection />
      {/* My Visits */}
      <HomeVisitsSection />
      {/* Quick actions */} {/* Structured Info Cards Grid */}
      <div className="grid gap-6 md:grid-cols-3">
        <aside className="surface p-6 rounded-2xl">
          <h2 className="text-base font-bold tracking-tight text-foreground flex items-center gap-2">
            <Building2 className="size-4 text-primary" /> Clinic Details
          </h2>
          <div className="mt-4 space-y-3.5 text-sm">
            <div className="font-semibold text-foreground">{clinic.name}</div>
            <div className="flex gap-2.5 text-xs text-muted-foreground leading-relaxed">
              <MapPin className="size-4 shrink-0 text-primary" /> {clinic.address}
            </div>
            <div className="flex gap-2.5 text-xs text-muted-foreground">
              <Clock className="size-4 shrink-0 text-primary" /> Today ·{" "}
              {formatTime(clinic.opening)} – {formatTime(clinic.closing)}
            </div>
            <div className="flex gap-2.5 text-xs text-muted-foreground">
              <Phone className="size-4 shrink-0 text-primary" /> {clinic.phone}
            </div>
          </div>
        </aside>

        <div className="surface p-6 md:col-span-2 rounded-2xl">
          <h2 className="text-base font-bold tracking-tight text-foreground flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> Quick actions
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Book a consultation or review your visit history and prescriptions in one place.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-4">
            <Link to="/patient/appointments" search={{ book: 1 } as never}>
              <Btn>
                <CalendarDays className="size-4" /> Book appointment
              </Btn>
            </Link>
            <Link to="/patient/visits">
              <Btn variant="secondary">Visit history & prescriptions</Btn>
            </Link>
            <Link to="/patient/profile">
              <Btn variant="ghost">My profile</Btn>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
