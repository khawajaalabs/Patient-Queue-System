import { useState } from "react";
import { FilePenLine, Loader2 } from "lucide-react";
import { api } from "@/api/client";
import { Btn } from "@/components/qc";
import { friendlyError } from "@/services/errors";
import type { ClinicalVisit } from "@/types/clinical";

/**
 * Opens (or reuses) the patient's consultation where the existing structured
 * prescription editor lives. No new API or data model — the visit's
 * prescriptions are saved with the consultation exactly as before.
 */
export function PrescribeButton({ patientId, clinicId }: { patientId: string; clinicId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const visit = await api<ClinicalVisit>(
        `/admin/patients/${encodeURIComponent(patientId)}/visits`,
        { method: "POST", body: { clinicId } },
      );
      window.dispatchEvent(new Event("queuecare:refresh"));
      window.location.assign("/admin/visits/" + encodeURIComponent(visit.id));
    } catch (e) {
      setError(friendlyError(e));
      setBusy(false);
    }
  };
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Btn type="button" variant="secondary" disabled={busy} onClick={() => void start()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <FilePenLine className="size-4" />}
        {busy ? "Opening…" : "Write prescription"}
      </Btn>
      {error && (
        <span role="alert" className="max-w-[220px] text-xs text-destructive">
          {error}
        </span>
      )}
    </span>
  );
}
