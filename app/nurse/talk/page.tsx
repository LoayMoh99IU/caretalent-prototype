import { NurseShell } from "@/components/proto/Shell";
import SkillMatch from "@/components/proto/SkillMatch";

export default function TalkPage() {
  return (
    <NurseShell>
      <SkillMatch talk />
    </NurseShell>
  );
}
