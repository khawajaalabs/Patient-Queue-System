import { groupClinicLocations, normalizeLocation } from "@/domain/locations";
import { useState, useEffect } from "react";
import { SearchableChoice } from "@/components/searchable-choice";
import { useClinicContext } from "@/providers/clinic-provider";
import { CheckCircle2, Building2 } from "lucide-react";

const legacy = "Location not yet specified";

export function ClinicLocationPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const { clinics } = useClinicContext();
  // Strictly filter to approved and registered active clinics
  const active = clinics.filter((c) => c.active !== false);
  const selected = active.find((c) => c.id === value);
  const [city, setCity] = useState(selected?.city || (selected ? legacy : ""));

  useEffect(() => {
    if (!value) return;
    const c = active.find((item) => item.id === value);
    if (c) setCity(c.city || legacy);
  }, [value, clinics]);

  const cities = groupClinicLocations(active).map((g) => g.city);
  const relevant = active.filter(
    (c) => normalizeLocation(c.city || legacy) === normalizeLocation(city),
  );

  return (
    <div className="space-y-4">
      <SearchableChoice
        label="City / Region"
        options={cities}
        value={city}
        onChange={(v) => {
          setCity(v);
          const inCity = active.filter(
            (c) => normalizeLocation(c.city || legacy) === normalizeLocation(v),
          );
          onChange(inCity.length === 1 && inCity[0] ? inCity[0].id : "");
        }}
      />
      <SearchableChoice
        label="Registered Clinic"
        options={relevant.map((c) => c.id)}
        labels={Object.fromEntries(
          relevant.map((c) => [
            c.id,
            `${c.name}${c.area && c.area !== c.city ? ` (${c.area})` : ""}`,
          ]),
        )}
        value={value}
        disabled={!city}
        onChange={onChange}
      />

      {selected && (
        <div className="flex items-center gap-2.5 rounded-lg border border-primary/20 bg-primary-soft/40 px-3 py-2 text-xs text-accent-foreground">
          <CheckCircle2 className="size-4 shrink-0 text-primary" />
          <span>
            <strong>{selected.name}</strong> is an approved and registered healthcare clinic on QueueCare.
          </span>
        </div>
      )}

      {city === legacy && (
        <p className="text-xs text-muted-foreground">
          These existing clinics remain available while location details are updated.
        </p>
      )}
    </div>
  );
}
