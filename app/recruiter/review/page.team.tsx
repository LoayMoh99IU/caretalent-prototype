import { RecruiterShell } from "@/components/proto/Shell";
import Review from "@/components/proto/Review";
import RoleVideos from "@/components/proto/RoleVideos";

export default function Page() {
  return (
    <RecruiterShell active="/recruiter/review">
      <Review />
      <RoleVideos />
    </RecruiterShell>
  );
}
