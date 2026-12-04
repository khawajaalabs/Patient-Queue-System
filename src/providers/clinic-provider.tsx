import { SelectField } from "@/components/form-controls";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useClinicalData } from "@/data/use-clinical-data";
import { useAuth } from "./auth-provider";
import type { ManagedClinic } from "@/types/local";
export type ClinicOption = Pick<ManagedClinic, "id" | "name" | "city" | "area"> & {
  active?: boolean;
};
let commandClinic = "northstar";
export function currentCommandClinic() {
  return commandClinic;
}
function readSavedClinic(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
type ContextValue = {
  selected: string;
  clinics: ClinicOption[];
  select: (id: string) => void;
  error: string;
};
const Context = createContext<ContextValue>({
  selected: "northstar",
  clinics: [],
  select: () => {},
  error: "",
});
export const useClinicContext = () => useContext(Context);
export function ClinicProvider({
  children,
  publicOnly = false,
  enabled = true,
}: {
  children: ReactNode;
  publicOnly?: boolean;
  enabled?: boolean;
}) {
  const { profile, loading } = useAuth();
  const key = `queuecare:clinic:${profile?.id ?? "guest"}`;
  // Read the saved/URL clinic during the first render. Previously the hardcoded
  // default was used for the first request, then corrected in an effect —
  // every page fetched its data twice on boot.
  const [selected, setSelected] = useState(() => {
    if (typeof window === "undefined") return "northstar";
    const urlClinic = new URLSearchParams(window.location.search).get("clinicId");
    return urlClinic ?? (publicOnly ? "northstar" : (readSavedClinic(key) ?? "northstar"));
  });
  const [clinics, setClinics] = useState<ClinicOption[]>([]);
  const [error, setError] = useState("");
  const listPath =
    !publicOnly && profile?.role === "admin"
      ? "/admin/clinics"
      : !publicOnly && (profile?.role === "nurse" || profile?.role === "receptionist")
        ? "/staff/clinics"
        : "/clinics";
  // Shared TanStack Query cache: the Clinics screen reads the same endpoint
  // through useClinicalData, so opening it no longer issues a second request.
  const remote = useClinicalData<ClinicOption[]>(enabled && !loading ? listPath : null);
  useEffect(() => {
    setError(remote.error);
    const list = remote.data;
    if (!list) return;
    setClinics(list);
    setSelected((previous) => {
      if (publicOnly) return previous;
      const next =
        (previous === "all" && profile?.role === "admin") || list.some((c) => c.id === previous)
          ? previous
          : (list[0]?.id ?? "northstar");
      commandClinic = next;
      return next;
    });
  }, [remote.data, remote.error, profile?.role, publicOnly]);
  useEffect(() => {
    const urlClinic = new URLSearchParams(window.location.search).get("clinicId");
    const saved = urlClinic ?? (publicOnly ? "northstar" : (readSavedClinic(key) ?? "northstar"));
    setSelected(saved);
    commandClinic = saved;
  }, [key, publicOnly]);
  useEffect(() => {
    const onRefresh = () => remote.reload();
    window.addEventListener("queuecare:refresh", onRefresh);
    return () => window.removeEventListener("queuecare:refresh", onRefresh);
  }, [remote.reload]);
  const select = (id: string) => {
    if (!(id === "all" && profile?.role === "admin") && !clinics.some((c) => c.id === id)) return;
    setSelected(id);
    commandClinic = id;
    try {
      localStorage.setItem(key, id);
    } catch {
      /* Storage can be unavailable in private browsing. */
    }
  };
  return (
    <Context.Provider value={{ selected, clinics, select, error }}>{children}</Context.Provider>
  );
}
export function ClinicSwitcher({ all = false }: { all?: boolean }) {
  const c = useClinicContext();
  const { profile } = useAuth();
  const isPatient = profile?.role === "patient";
  const visibleClinics = isPatient
    ? c.clinics.filter((clinic) => clinic.active !== false)
    : c.clinics;

  return (
    <label className="block min-w-0 text-xs text-muted-foreground">
      <span className="sr-only">Current clinic</span>
      <SelectField
        aria-label="Current clinic"
        className="max-w-full rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium text-foreground outline-none focus:border-primary"
        value={c.selected}
        onChange={(e) => c.select(e.target.value)}
      >
        {all && !isPatient && <option value="all">All Clinics</option>}
        {!visibleClinics.length && <option value="northstar">Loading clinics…</option>}
        {visibleClinics.map((clinic) => (
          <option key={clinic.id} value={clinic.id}>
            {clinic.name}
            {!isPatient && clinic.active === false ? " (inactive)" : ""}
          </option>
        ))}
      </SelectField>
      {c.error && (
        <span role="alert" className="mt-1 block text-destructive">
          {c.error}
        </span>
      )}
    </label>
  );
}
