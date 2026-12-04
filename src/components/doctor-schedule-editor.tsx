import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { appointmentTimeLabel } from "@/lib/appointment-time";
import { Btn, Field, TonePill } from "@/components/qc";
import { SelectField } from "@/components/form-controls";
import { useClinicalData, ClinicalLoading } from "@/data/use-clinical-data";
import { friendlyError } from "@/services/errors";
import { AlarmClock, Clock3, Plus, Power } from "lucide-react";
type Window = { weekday: number; startTime: string; endTime: string };
type Schedule = {
  windows: Window[];
  slotMinutes: number;
  openingTime: string;
  closingTime: string;
};
const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const shortDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekdays = [1, 2, 3, 4, 5, 6, 0];
export function DoctorScheduleEditor({
  clinicId,
  clinicName,
  requireWindow = false,
  onSaved,
}: {
  clinicId: string;
  clinicName?: string | undefined;
  requireWindow?: boolean | undefined;
  onSaved?: (() => void) | undefined;
}) {
  const remote = useClinicalData<Schedule>(
    clinicId ? "/admin/doctor-availability?clinicId=" + encodeURIComponent(clinicId) : null,
  );
  const [windows, setWindows] = useState<Window[]>([]),
    [duration, setDuration] = useState(15),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    if (remote.data) {
      setWindows(remote.data.windows);
      setDuration(remote.data.slotMinutes);
    }
    setSaved(false);
    setError("");
  }, [remote.data, clinicId]);
  const hasDay = (weekday: number) => windows.some((w) => w.weekday === weekday);
  const defaultWindow = (weekday: number): Window => ({
    weekday,
    startTime: remote.data?.openingTime ?? "09:00",
    endTime: remote.data?.closingTime ?? "17:00",
  });
  const change = (next: Window[]) => {
    setWindows(next);
    setSaved(false);
    setError("");
  };
  const toggleDay = (weekday: number) =>
    change(
      hasDay(weekday)
        ? windows.filter((w) => w.weekday !== weekday)
        : [...windows, defaultWindow(weekday)],
    );
  const applyPreset = () =>
    change(weekdays.filter((d) => d !== 0).map((weekday) => defaultWindow(weekday)));
  const addSlot = (weekday: number) => change([...windows, defaultWindow(weekday)]);
  const markDayOff = (weekday: number) => change(windows.filter((w) => w.weekday !== weekday));
  const update = (index: number, field: "startTime" | "endTime", value: string) =>
    change(windows.map((w, i) => (i === index ? { ...w, [field]: value } : w)));
  const save = () => {
    if (requireWindow && windows.length === 0) {
      setError("Select at least one working day before saving the doctor schedule.");
      return;
    }
    setBusy(true);
    setError("");
    setSaved(false);
    void api("/admin/doctor-availability?clinicId=" + encodeURIComponent(clinicId), {
      method: "PUT",
      body: { windows, slotMinutes: duration },
    })
      .then(() => {
        setSaved(true);
        window.dispatchEvent(new Event("queuecare:refresh"));
        onSaved?.();
      })
      .catch((e) => setError(friendlyError(e)))
      .finally(() => setBusy(false));
  };
  if (clinicId === "")
    return (
      <div className="surface p-6 text-sm text-muted-foreground">
        Select a clinic to configure doctor hours.
      </div>
    );
  if (!remote.data) return <ClinicalLoading error={remote.error} retry={remote.reload} />;
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {/* Alarm-style working-day selector */}
      <section className="rounded-xl border border-border bg-muted/25 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <AlarmClock className="size-5" />
            </span>
            <div>
              <h3 className="font-semibold">Working days</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tap a day to switch it on or off, just like setting an alarm.
              </p>
            </div>
          </div>
          <Btn type="button" variant="secondary" onClick={applyPreset}>
            Apply Mon–Sat {remote.data.openingTime}–{remote.data.closingTime}
          </Btn>
        </div>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Working days">
          {weekdays.map((weekday) => {
            const on = hasDay(weekday);
            return (
              <button
                key={weekday}
                type="button"
                aria-pressed={on}
                aria-label={`${days[weekday]} ${on ? "on" : "off"}`}
                onClick={() => toggleDay(weekday)}
                className={`grid size-11 place-items-center rounded-xl border text-xs font-semibold transition ${
                  on
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {shortDays[weekday]}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Hours must fit within clinic opening hours ({remote.data.openingTime} –{" "}
          {remote.data.closingTime}). Schedules cannot overlap across clinics.
        </p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
        <label
          className="flex items-center gap-2 text-sm font-medium"
          htmlFor="appointment-duration"
        >
          <Clock3 className="size-4 text-primary" /> Appointment duration
        </label>
        <SelectField
          id="appointment-duration"
          className="w-full max-w-[180px]"
          aria-label="Appointment duration"
          value={String(duration)}
          onChange={(e) => {
            setDuration(Number(e.target.value));
            setSaved(false);
          }}
        >
          {[...new Set([5, 10, 15, 20, 30, 45, 60, 90, 120, duration])]
            .sort((a, b) => a - b)
            .map((n) => (
              <option key={n} value={n}>
                {n} minutes
              </option>
            ))}
        </SelectField>
      </div>

      <div className="space-y-4">
        {weekdays.map((weekday) => {
          const dayWindows = windows.filter((w) => w.weekday === weekday);
          if (!dayWindows.length) return null;
          return (
            <section className="rounded-xl border border-border bg-card p-4" key={weekday}>
              <header className="flex flex-wrap items-center gap-3">
                <h4 className="font-semibold">{days[weekday]}</h4>
                <TonePill tone="success">On</TonePill>
                <div className="ml-auto flex flex-wrap gap-2">
                  <Btn type="button" variant="secondary" onClick={() => addSlot(weekday)}>
                    <Plus className="size-4" /> Add another time
                  </Btn>
                  <Btn type="button" variant="secondary" onClick={() => markDayOff(weekday)}>
                    <Power className="size-4" /> Mark day off
                  </Btn>
                </div>
              </header>
              <div className="mt-3 grid gap-3">
                {dayWindows.map((w) => {
                  const index = windows.indexOf(w);
                  const position = dayWindows.indexOf(w) + 1;
                  return (
                    <div
                      key={index}
                      className="grid gap-3 rounded-lg border border-border/70 bg-muted/20 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                    >
                      <Field
                        required
                        label={`${days[weekday]} start ${position}`}
                        type="time"
                        value={w.startTime}
                        onChange={(e) => update(index, "startTime", e.target.value)}
                      />
                      <Field
                        required
                        label={`${days[weekday]} end ${position}`}
                        type="time"
                        value={w.endTime}
                        onChange={(e) => update(index, "endTime", e.target.value)}
                      />
                      <Btn
                        type="button"
                        variant="secondary"
                        aria-label={`Remove ${days[weekday]} period ${position}`}
                        onClick={() => change(windows.filter((_, i) => i !== index))}
                      >
                        Remove
                      </Btn>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
        {!windows.length && (
          <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center text-sm text-muted-foreground">
            No working days yet. Tap a day above or apply the Mon–Sat preset.
          </div>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm font-medium text-primary">
          Patients can now book available appointment times.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <Btn disabled={busy}>
          {busy ? "Saving…" : requireWindow ? "Save schedule & finish setup" : "Save schedule"}
        </Btn>
        {saved && (
          <div className="flex flex-wrap gap-4 text-sm text-primary">
            <a href={"/admin/appointments?clinicId=" + clinicId}>View appointments</a>
            <a href="/admin">Back to dashboard</a>
          </div>
        )}
      </div>
    </form>
  );
}
