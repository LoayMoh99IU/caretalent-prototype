import { RecruiterShell } from "@/components/proto/Shell";
import Review from "@/components/proto/Review";

export default function Page() {
  return (
    <RecruiterShell active="/recruiter/review">
      <Review />
    </RecruiterShell>
  );
}
