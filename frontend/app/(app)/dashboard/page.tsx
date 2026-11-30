import type { Metadata } from "next";

import { ComplianceChecklist } from "./compliance-checklist";

export const metadata: Metadata = {
  title: "Checklist Kepatuhan Regulasi | Legalyst",
};

export default function DashboardPage() {
  return <ComplianceChecklist />;
}
