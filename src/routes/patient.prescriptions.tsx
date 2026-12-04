import { createFileRoute } from "@tanstack/react-router";
import { Visits } from "@/screens/patient-visits-screen";

export const Route = createFileRoute("/patient/prescriptions")({
  component: PrescriptionsRoute,
});

function PrescriptionsRoute() {
  return <Visits initialTab="prescriptions" />;
}
