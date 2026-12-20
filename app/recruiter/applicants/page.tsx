import { RecruiterShell } from "@/components/proto/Shell";
import Applicants from "@/components/proto/Applicants";

export default function Page() {
  return (
    <RecruiterShell active="/recruiter/applicants">
      <Applicants />
    </RecruiterShell>
  );
}
