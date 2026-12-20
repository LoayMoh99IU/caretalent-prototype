import { RecruiterShell } from "@/components/proto/Shell";
import Dashboard from "@/components/proto/Dashboard";

export default function Page() {
  return (
    <RecruiterShell active="/recruiter">
      <Dashboard />
    </RecruiterShell>
  );
}
