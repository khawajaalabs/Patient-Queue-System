import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { Field, Btn } from "@/components/qc";
import { SelectField } from "@/components/form-controls";
import { friendlyError } from "@/services/errors";
import { Check, Sun, Sunset, Clock } from "lucide-react";
import { clinicToday, defaultBookingDate } from "@/lib/appointment-time";

export function AppointmentSlotPicker({
  clinicId,
  exclude,
  defaultValue = "",
  refresh = 0,
}: {
  clinicId: string;
  exclude?: string | undefined;
  defaultValue?: string;
  refresh?: number;
}) {
  const [day, setDay] = useState(defaultValue.slice(0, 10) || defaultBookingDate());
  const [value, setValue] = useState("");
  const [slots, setSlots] = useState<{ value: string; label: string }[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [nextSlot, setNextSlot] = useState<{ date: string; label: string; time: string } | null>(
    null,
  );

  useEffect(() => {
    if (day === clinicToday() && defaultBookingDate() !== clinicToday()) {
      setDay(defaultBookingDate());
    }
  }, [clinicId]);

  const slotUrl = (date: string) =>
    `/appointments/available-slots?clinicId=${encodeURIComponent(clinicId)}&date=${encodeURIComponent(date)}` +
    (exclude ? `&exclude=${encodeURIComponent(exclude)}` : "");

  useEffect(() => {
    const controller = new AbortController();
    setSlots(null);
    setNextSlot(null);
    setValue("");
    setError("");
    if (!clinicId || clinicId === "all" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    void api<{ slots: { value: string; label: string }[] }>(
      `/appointments/available-slots?clinicId=${encodeURIComponent(clinicId)}&date=${encodeURIComponent(day)}${exclude ? "&exclude=" + encodeURIComponent(exclude) : ""}`,
      { signal: controller.signal },
    )
      .then(async (data) => {
        if (controller.signal.aborted) return;
        setSlots(data.slots);
        if (data.slots.some((s) => s.value === defaultValue)) setValue(defaultValue);
        if (data.slots.length) return;
        // Suggest the next actual open date instead of leaving the patient stuck.
        const base = new Date(day + "T12:00:00Z");
        const candidates = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(base);
          d.setUTCDate(d.getUTCDate() + i + 1);
          return d.toISOString().slice(0, 10);
        });
        const results = await Promise.all(
          candidates.map(async (date) => {
            try {
              const r = await api<{ slots: { value: string; label: string }[] }>(slotUrl(date), {
                signal: controller.signal,
              });
              return { date, slots: r.slots };
            } catch {
              return { date, slots: [] as { value: string; label: string }[] };
            }
          }),
        );
        const found = results.find((r) => r.slots.length > 0);
        if (found && !controller.signal.aborted)
          setNextSlot({
            date: found.date,
            label: new Date(found.date + "T12:00:00Z").toLocaleDateString("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "short",
            }),
            time: found.slots[0]!.label,
          });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(friendlyError(e));
      });
    return () => controller.abort();
  }, [clinicId, day, exclude, defaultValue, refresh, attempt]);

  const morningSlots =
    slots?.filter((s) => {
      const hour = parseInt(s.value.slice(11, 13), 10);
      return hour < 12;
    }) ?? [];

  const afternoonSlots =
    slots?.filter((s) => {
      const hour = parseInt(s.value.slice(11, 13), 10);
      return hour >= 12;
    }) ?? [];

  return (
    <div className="space-y-4">
      <Field
        required
        label="Appointment Date"
        type="date"
        min={clinicToday()}
        value={day}
        onChange={(e) => setDay(e.target.value)}
      />

      <label className="block space-y-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Select Time Slot
        <SelectField
          className="w-full mt-1.5"
          name="scheduledAt"
          aria-label="Available times"
          required
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={!slots?.length}
        >
          <option value="">
            {slots?.length
              ? `Choose a time slot (${slots.length} available)`
              : "Choose a time slot"}
          </option>
          {slots?.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </SelectField>
      </label>

      {/* Interactive Visual Slot Chips Grid */}
      {slots && slots.length > 0 && (
        <div className="space-y-3.5 pt-1">
          {morningSlots.length > 0 && (
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sun className="size-3.5 text-amber-500" /> Morning Slots
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {morningSlots.map((s) => {
                  const isSelected = value === s.value;
                  return (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setValue(s.value)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border py-2.5 px-2 text-xs font-medium transition-all ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground shadow-sm scale-[1.02]"
                          : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-muted/40"
                      }`}
                    >
                      {isSelected && <Check className="size-3 shrink-0" />}
                      {s.label.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {afternoonSlots.length > 0 && (
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sunset className="size-3.5 text-indigo-400" /> Afternoon & Evening Slots
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {afternoonSlots.map((s) => {
                  const isSelected = value === s.value;
                  return (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setValue(s.value)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border py-2.5 px-2 text-xs font-medium transition-all ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground shadow-sm scale-[1.02]"
                          : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-muted/40"
                      }`}
                    >
                      {isSelected && <Check className="size-3 shrink-0" />}
                      {s.label.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {!error && slots === null && (
        <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
          <Clock className="size-3.5 animate-spin text-primary" /> Loading open doctor slots…
        </p>
      )}

      {!error && slots?.length === 0 && (
        <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2">
          <p role="status" className="text-xs text-muted-foreground">
            {day === clinicToday()
              ? "All consultation slots for today are filled or past operating hours. Please select tomorrow or a later date."
              : "No doctor availability found on this date."}
          </p>
          {nextSlot && (
            <div className="rounded-lg border border-primary/20 bg-primary-soft/50 p-3 text-xs">
              <p className="font-medium text-foreground">
                Next available: {nextSlot.label} at {nextSlot.time}
              </p>
              <Btn
                type="button"
                variant="secondary"
                className="mt-2"
                onClick={() => setDay(nextSlot.date)}
              >
                Book on {nextSlot.label} →
              </Btn>
            </div>
          )}
          <Btn
            type="button"
            variant="secondary"
            onClick={() => {
              const d = new Date(day + "T12:00:00Z");
              d.setUTCDate(d.getUTCDate() + 1);
              setDay(d.toISOString().slice(0, 10));
            }}
          >
            Check next available date →
          </Btn>
        </div>
      )}

      {error && (
        <div>
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
          <Btn type="button" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Btn>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">Clinic timezone: Asia/Karachi (PKT)</p>
      <input
        type="text"
        tabIndex={-1}
        aria-label="Selected appointment time"
        className="sr-only"
        required
        value={value}
        onChange={() => {}}
      />
    </div>
  );
}
