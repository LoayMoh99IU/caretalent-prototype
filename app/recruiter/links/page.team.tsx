import { RecruiterShell } from "@/components/proto/Shell";
import Links from "@/components/proto/Links";

export default function Page() {
  return (
    <RecruiterShell active="/recruiter/links">
      <Links />
    </RecruiterShell>
  );
}
