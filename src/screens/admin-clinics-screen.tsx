import { groupClinicLocations, normalizeLocation } from "@/domain/locations";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SearchableChoice } from "@/components/searchable-choice";

import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { useAuth } from "@/providers/auth-provider";
import { useClinicContext } from "@/providers/clinic-provider";
import { PageHeader, Btn, Field, TonePill } from "@/components/qc";
import { Building2, CalendarClock, CheckCircle2 } from "lucide-react";
import { friendlyError } from "@/services/errors";
import { DoctorScheduleEditor } from "@/components/doctor-schedule-editor";
import { useClinicalData } from "@/data/use-clinical-data";
import type { ManagedClinic } from "@/types/local";

export function Clinics() {
  const { profile } = useAuth(),
    { select } = useClinicContext();
  const [editing, setEditing] = useState<ManagedClinic | null | undefined>(undefined),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [fixedCity, setFixedCity] = useState(false),
    [city, setCity] = useState(""),
    [area, setArea] = useState(""),
    [created, setCreated] = useState<ManagedClinic | null>(null),
    [setupClinic, setSetupClinic] = useState<ManagedClinic | null>(null),
    [action, setAction] = useState<{
      clinic: ManagedClinic;
      mode: "delete" | "inactive";
    } | null>(null);
  const remote = useClinicalData<ManagedClinic[]>("/admin/clinics", { staleTime: 0 });
  const clinics = remote.data ?? [];
  const load = () => remote.reload();
  useEffect(() => {
    if (!remote.data || editing !== undefined) return;
    const pending = remote.data.find((c) => c.hasSchedule === false);
    if (pending) setSetupClinic((current) => current ?? pending);
    setError(remote.error);
  }, [remote.data, remote.error, editing]);
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "");
    if (!editing && !city.trim()) {
      setError("Select or enter a city before creating this clinic.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api<ManagedClinic>(`/admin/clinics${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: {
          city,
          area: area || city,
          name: value("name"),
          publicName: editing?.publicDisplayName ?? value("name"),
          address: value("address"),
          phone: value("phone"),
          department: editing?.department ?? "General",
          doctor: editing?.doctorName ?? profile?.fullName ?? "Doctor",
          opening: value("opening"),
          closing: value("closing"),
          showNext: editing?.publicDisplayShowNext ?? true,
          active: data.get("active") === "on",
          consultationFee: value("fee") === "" ? null : Number(value("fee")),
        },
      });
      if (!editing) {
        setCreated(result);
        setSetupClinic(result);
      }
      setEditing(undefined);
      load();
      window.dispatchEvent(new Event("queuecare:refresh"));
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  const runAction = () => {
    if (!action) return;
    const { clinic, mode } = action;
    const url =
      mode === "delete"
        ? "/admin/clinics/" + clinic.id
        : "/admin/clinics/" + clinic.id + "?archive=1";
    setAction(null);
    void api(url, { method: "DELETE" })
      .then(() => {
        void load();
        window.dispatchEvent(new Event("queuecare:refresh"));
      })
      .catch((e) => setError(friendlyError(e)));
  };
  return (
    <>
      <PageHeader
        title="Clinics"
        sub="Manage your clinic locations. Patient profiles stay shared across clinics."
        right={
          <div className="flex flex-wrap gap-2">
            <Btn variant="secondary" onClick={() => remote.reload()}>
              Refresh
            </Btn>
            {editing === undefined && (
              <Btn
                onClick={() => {
                  setFixedCity(false);
                  setEditing(null);
                  setCity("");
                  setArea("");
                  setCreated(null);
                }}
              >
                Add clinic
              </Btn>
            )}
          </div>
        }
      />
      {setupClinic && (
        <section className="surface mb-6 space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-primary-soft/40 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                <CalendarClock className="size-5" />
              </span>
              <div>
                <h2 className="font-semibold">Doctor schedule for {setupClinic.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  This clinic becomes ready for patients once the weekly doctor hours are saved.
                </p>
              </div>
            </div>
            <TonePill tone="warning">Setup required</TonePill>
          </div>
          <div className="p-6">
            <DoctorScheduleEditor
              clinicId={setupClinic.id}
              clinicName={setupClinic.name}
              requireWindow
              onSaved={() => {
                const done = setupClinic;
                setSetupClinic(null);
                setCreated(done);
                void load();
                window.dispatchEvent(new Event("queuecare:refresh"));
              }}
            />
          </div>
        </section>
      )}
      {created && !setupClinic && (
        <div className="surface mb-6 p-5">
          <p className="font-medium">Clinic created with doctor schedule saved.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {created.name} is now ready for patient bookings.
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="mb-5 text-sm text-destructive">
          {error}
        </p>
      )}
      {editing !== undefined && (
        <form onSubmit={save} key={editing?.id ?? "new"} className="surface mb-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                <Building2 className="size-5" />
              </span>
              <div>
                <h2 className="font-semibold">{editing ? "Edit clinic" : "New clinic"}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {editing
                    ? "Update the clinic details below."
                    : "Add a clinic, then set its doctor schedule."}
                </p>
              </div>
            </div>
            <TonePill tone={editing ? "primary" : "neutral"}>
              {editing ? "Editing" : "New clinic"}
            </TonePill>
          </div>
          <div className="space-y-6 p-6">
            <section className="space-y-4">
              <h3 className="text-sm font-semibold">Location</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {fixedCity ? (
                  <Field label="City" value={city} readOnly />
                ) : (
                  <SearchableChoice
                    label="City"
                    value={city}
                    allowCreate
                    options={clinics.map((c) => c.city || "")}
                    onChange={(v) => {
                      setCity(v);
                      setArea("");
                    }}
                  />
                )}
              </div>
            </section>
            <section className="space-y-4 border-t border-border pt-6">
              <h3 className="text-sm font-semibold">Clinic information</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Clinic name"
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={editing?.name ?? ""}
                />
                <Field
                  label="Address"
                  name="address"
                  required
                  maxLength={250}
                  defaultValue={editing?.address ?? ""}
                />
                <Field
                  label="Phone"
                  name="phone"
                  required
                  maxLength={30}
                  defaultValue={editing?.phone ?? ""}
                />
              </div>
            </section>
            <section className="space-y-4 border-t border-border pt-6">
              <h3 className="text-sm font-semibold">Timings & fees</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Opening time"
                  name="opening"
                  type="time"
                  required
                  defaultValue={editing?.openingTime ?? "09:00"}
                />
                <Field
                  label="Closing time"
                  name="closing"
                  type="time"
                  required
                  defaultValue={editing?.closingTime ?? "17:00"}
                />
                <Field
                  label="Consultation fee (optional)"
                  name="fee"
                  type="number"
                  min={0}
                  max={10000000}
                  defaultValue={editing?.consultationFee ?? ""}
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={editing?.active ?? true}
                  className="size-4 accent-primary"
                />
                Active clinic
              </label>
              <p className="text-xs text-muted-foreground">
                Deactivating stops new tokens and queue openings. Existing records remain available.
              </p>
            </section>
            <div className="flex flex-wrap gap-3 border-t border-border pt-6">
              <Btn disabled={busy}>
                {busy ? "Saving…" : editing ? "Save clinic" : "Create clinic"}
              </Btn>
              <Btn
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => setEditing(undefined)}
              >
                Cancel
              </Btn>
            </div>
          </div>
        </form>
      )}
      <div className="surface divide-y divide-border">
        {!clinics.length && (
          <p className="p-6 text-sm text-muted-foreground">
            Add your first clinic to start scheduling patients.
          </p>
        )}
        {groupClinicLocations(clinics).map((g) => (
          <section key={normalizeLocation(g.city)} className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{g.city}</h2>
              <Btn
                variant="secondary"
                onClick={() => {
                  setEditing(null);
                  setFixedCity(g.city !== "Location not yet specified");
                  setCity(g.city === "Location not yet specified" ? "" : g.city);
                  setArea("");
                  setCreated(null);
                }}
              >
                + Add clinic here
              </Btn>
            </div>
            {g.areas.map((a) => (
              <section key={normalizeLocation(a.area)} className="rounded-lg border border-border">
                <h3 className="px-5 pt-4 font-medium">{a.area}</h3>
                {a.clinics.map((c) => (
                  <article key={c.id} className="p-5">
                    <div className="flex justify-between gap-3">
                      <h2 className="font-semibold">{c.name}</h2>
                      <span
                        className={
                          c.hasSchedule === false
                            ? "text-xs text-warning"
                            : c.active
                              ? "text-xs text-success"
                              : "text-xs text-muted-foreground"
                        }
                      >
                        {c.hasSchedule === false
                          ? "Setup incomplete"
                          : c.active
                            ? "Active"
                            : "Inactive"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {c.city
                        ? c.area && normalizeLocation(c.area) !== normalizeLocation(c.city)
                          ? `${c.area} · ${c.city}`
                          : c.city
                        : "Location details incomplete"}
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">{c.address}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {c.department} · {c.phone}
                    </p>
                    <p className="mt-3 text-sm">
                      {c.openingTime} – {c.closingTime}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <Btn
                        variant="secondary"
                        onClick={() => {
                          setFixedCity(false);
                          setEditing(c);
                          setCity(c.city || "");
                          setArea(c.area || "");
                          setCreated(null);
                        }}
                      >
                        Edit clinic
                      </Btn>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Btn variant="secondary">{c.active ? "Delete / Inactive" : "Delete"}</Btn>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          <DropdownMenuItem
                            onSelect={() => setAction({ clinic: c, mode: "delete" })}
                          >
                            Delete clinic
                          </DropdownMenuItem>
                          {c.active && (
                            <DropdownMenuItem
                              onSelect={() => setAction({ clinic: c, mode: "inactive" })}
                            >
                              Make inactive
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <Btn
                        variant="ghost"
                        disabled={c.hasSchedule === false}
                        onClick={() => select(c.id)}
                      >
                        Select clinic
                      </Btn>
                      <a
                        className="inline-flex items-center px-3 text-sm text-primary hover:underline"
                        target="_blank"
                        rel="noreferrer"
                        href={`/public-display?clinicId=${encodeURIComponent(c.id)}`}
                      >
                        Public display
                      </a>
                      {c.hasSchedule === false && (
                        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg bg-muted/60 px-4 py-3 text-sm">
                          <span className="font-medium text-warning">
                            Setup incomplete — doctor schedule required.
                          </span>
                          <span className="text-muted-foreground">
                            This clinic will not be ready for patients until the weekly doctor hours
                            are saved.
                          </span>
                          <Btn
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              setSetupClinic(c);
                            }}
                          >
                            Set doctor schedule
                          </Btn>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </section>
            ))}
          </section>
        ))}
      </div>
      <AlertDialog
        open={Boolean(action)}
        onOpenChange={(open) => {
          if (!open) setAction(null);
        }}
      >
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {action?.mode === "delete" ? "Delete this clinic?" : "Make this clinic inactive?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {action?.mode === "delete"
                ? "An empty clinic can be deleted. A clinic with records or schedules must be made inactive to preserve its history."
                : "Existing records will be preserved. This clinic will no longer accept bookings or queue actions."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={runAction}>
              {action?.mode === "delete" ? "Delete clinic" : "Make inactive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
