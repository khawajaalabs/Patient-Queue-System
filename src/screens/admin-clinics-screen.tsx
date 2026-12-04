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
import { Building2, CalendarClock, CheckCircle2, MapPin, SlidersHorizontal } from "lucide-react";
import { friendlyError } from "@/services/errors";
import { DoctorScheduleEditor } from "@/components/doctor-schedule-editor";
import { SelectField } from "@/components/form-controls";
import { toast } from "sonner";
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
    [newCity, setNewCity] = useState(""),
    [query, setQuery] = useState(""),
    [statusFilter, setStatusFilter] = useState("all"),
    [focusForm, setFocusForm] = useState(0),
    [action, setAction] = useState<{
      clinic: ManagedClinic;
      mode: "delete" | "inactive" | "active";
    } | null>(null);
  const remote = useClinicalData<ManagedClinic[]>("/admin/clinics", { staleTime: 0 });
  const clinics = remote.data ?? [];
  const load = () => remote.reload();
  useEffect(() => {
    if (editing === undefined) return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById("clinic-form")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [editing, focusForm]);
  const filteredClinics = clinics.filter((c) => {
    const needle = query.trim().toLowerCase();
    const matches =
      !needle ||
      [c.name, c.city, c.doctorName, c.phone, c.address]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    if (!matches) return false;
    if (statusFilter === "active") return c.active && c.hasSchedule !== false;
    if (statusFilter === "inactive") return !c.active;
    if (statusFilter === "setup") return c.hasSchedule === false;
    return true;
  });
  const cityGroups = groupClinicLocations(filteredClinics).map((g) => ({
    city: g.city,
    clinics: g.areas.flatMap((a) => a.clinics),
  }));
  const activeCount = clinics.filter((c) => c.active && c.hasSchedule !== false).length;
  const cityCount = new Set(clinics.map((c) => normalizeLocation(c.city || "")).filter(Boolean))
    .size;
  const readyCount = clinics.filter((c) => c.hasSchedule !== false).length;
  const readyPercent = clinics.length ? Math.round((readyCount / clinics.length) * 100) : 0;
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
      toast.success(
        editing ? "Clinic updated." : "Clinic created. Set the doctor schedule to finish setup.",
      );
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
      mode === "active"
        ? "/admin/clinics/" + clinic.id
        : mode === "delete"
          ? "/admin/clinics/" + clinic.id
          : "/admin/clinics/" + clinic.id + "?archive=1";
    const body =
      mode === "active"
        ? {
            city: clinic.city ?? "",
            area: clinic.area ?? "",
            name: clinic.name,
            publicName: clinic.publicDisplayName,
            address: clinic.address,
            phone: clinic.phone,
            department: clinic.department,
            doctor: clinic.doctorName,
            opening: clinic.openingTime,
            closing: clinic.closingTime,
            showNext: clinic.publicDisplayShowNext,
            active: true,
            consultationFee: clinic.consultationFee,
          }
        : undefined;
    setAction(null);
    void api(url, { method: mode === "active" ? "PUT" : "DELETE", ...(body ? { body } : {}) })
      .then(() => {
        void load();
        window.dispatchEvent(new Event("queuecare:refresh"));
        toast.success(
          mode === "delete"
            ? "Clinic deleted."
            : mode === "inactive"
              ? "Clinic deactivated."
              : "Clinic activated.",
        );
      })
      .catch((e) => {
        setError(friendlyError(e));
        toast.error(friendlyError(e));
      });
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
                  setFocusForm((n) => n + 1);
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
                toast.success("Doctor schedule saved. Clinic is ready for patients.");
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
        <form
          id="clinic-form"
          onSubmit={save}
          key={editing?.id ?? "new"}
          className="surface mb-8 scroll-mt-24 overflow-hidden"
        >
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
                {!fixedCity && (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[180px] flex-1">
                      <Field
                        label="Or add a new city"
                        placeholder="Type a city name"
                        value={newCity}
                        onChange={(e) => setNewCity(e.target.value)}
                      />
                    </div>
                    <Btn
                      type="button"
                      variant="secondary"
                      disabled={!newCity.trim()}
                      onClick={() => {
                        setCity(newCity.trim());
                        setNewCity("");
                        setArea("");
                      }}
                    >
                      Use this city
                    </Btn>
                  </div>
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
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: "Total clinics",
            value: clinics.length,
            icon: Building2,
            tone: "bg-primary-soft text-primary",
          },
          {
            label: "Active clinics",
            value: activeCount,
            icon: CheckCircle2,
            tone: "bg-success-soft text-success",
          },
          {
            label: "Cities covered",
            value: cityCount,
            icon: MapPin,
            tone: "bg-info-soft text-info",
          },
          {
            label: "Schedule ready",
            value: `${readyPercent}%`,
            icon: CalendarClock,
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
      <div className="surface mb-6 flex flex-wrap items-end gap-4 p-4">
        <div className="min-w-[220px] flex-1">
          <Field
            label="Search clinics"
            placeholder="Name, city, doctor or phone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <label className="text-sm">
          <span className="mb-1.5 block font-medium">Status</span>
          <SelectField
            aria-label="Clinic status"
            className="h-11 w-full min-w-[180px] rounded-lg border border-input bg-card px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All clinics</option>
            <option value="active">Active & ready</option>
            <option value="inactive">Inactive</option>
            <option value="setup">Setup required</option>
          </SelectField>
        </label>
        <p className="flex items-center gap-2 pb-3 text-xs text-muted-foreground">
          <SlidersHorizontal className="size-3.5" />
          {filteredClinics.length} of {clinics.length} clinics
        </p>
      </div>
      <div className="space-y-6">
        {!cityGroups.length && (
          <div className="surface p-8 text-center text-sm text-muted-foreground">
            {clinics.length
              ? "No clinics match your search."
              : "Add your first clinic to start scheduling patients."}
          </div>
        )}
        {cityGroups.map((g) => (
          <section key={normalizeLocation(g.city)} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MapPin className="size-4 text-primary" />
                <h2 className="text-lg font-semibold">{g.city}</h2>
                <TonePill tone="neutral">
                  {g.clinics.length} clinic{g.clinics.length === 1 ? "" : "s"}
                </TonePill>
              </div>
              <Btn
                variant="secondary"
                onClick={() => {
                  setEditing(null);
                  setFixedCity(g.city !== "Location not yet specified");
                  setCity(g.city === "Location not yet specified" ? "" : g.city);
                  setArea("");
                  setCreated(null);
                  setFocusForm((n) => n + 1);
                }}
              >
                + Add clinic here
              </Btn>
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              {g.clinics.map((c) => (
                <article key={c.id} className="surface space-y-4 p-5">
                  <div className="flex flex-wrap items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-sm font-bold text-primary">
                      {c.name
                        .split(" ")
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">{c.name}</h3>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" /> {c.city}
                        </span>
                        <span>
                          {c.openingTime} – {c.closingTime}
                        </span>
                      </p>
                    </div>
                    <TonePill
                      tone={c.hasSchedule === false ? "warning" : c.active ? "success" : "neutral"}
                    >
                      {c.hasSchedule === false
                        ? "Setup incomplete"
                        : c.active
                          ? "Active"
                          : "Inactive"}
                    </TonePill>
                  </div>
                  <dl className="grid gap-3 rounded-xl border border-border/70 bg-muted/20 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">Doctor</dt>
                      <dd className="mt-1 font-medium">{c.doctorName}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Phone</dt>
                      <dd className="mt-1">{c.phone}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-muted-foreground">Address</dt>
                      <dd className="mt-1">{c.address}</dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap items-center gap-2">
                    <Btn
                      variant="secondary"
                      onClick={() => {
                        setFixedCity(false);
                        setEditing(c);
                        setCity(c.city || "");
                        setArea(c.area || "");
                        setCreated(null);
                        setFocusForm((n) => n + 1);
                      }}
                    >
                      Edit clinic
                    </Btn>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Btn variant="secondary">{c.active ? "Delete / Inactive" : "Delete"}</Btn>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="start"
                        onCloseAutoFocus={(e) => e.preventDefault()}
                      >
                        <DropdownMenuItem
                          onSelect={() =>
                            setTimeout(() => setAction({ clinic: c, mode: "delete" }), 0)
                          }
                        >
                          Delete clinic
                        </DropdownMenuItem>
                        {c.active ? (
                          <DropdownMenuItem
                            onSelect={() =>
                              setTimeout(() => setAction({ clinic: c, mode: "inactive" }), 0)
                            }
                          >
                            Make inactive
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onSelect={() =>
                              setTimeout(() => setAction({ clinic: c, mode: "active" }), 0)
                            }
                          >
                            Make active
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
                  </div>
                  {c.hasSchedule === false && (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-warning-soft/60 px-4 py-3 text-sm">
                      <span className="font-medium text-warning">
                        Setup incomplete — doctor schedule required.
                      </span>
                      <span className="text-muted-foreground">
                        This clinic will not be ready for patients until the weekly doctor hours are
                        saved.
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
                </article>
              ))}
            </div>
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
              {action?.mode === "delete"
                ? "Delete this clinic?"
                : action?.mode === "inactive"
                  ? "Make this clinic inactive?"
                  : "Activate this clinic?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {action?.mode === "delete"
                ? "A clinic with only setup/schedule data can be deleted. A clinic with patient records must be made inactive to preserve its history."
                : action?.mode === "inactive"
                  ? "Existing records will be preserved. This clinic will no longer accept bookings or queue actions."
                  : "This clinic will accept appointments and queue actions again."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={runAction}>
              {action?.mode === "delete"
                ? "Delete clinic"
                : action?.mode === "inactive"
                  ? "Make inactive"
                  : "Make active"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
