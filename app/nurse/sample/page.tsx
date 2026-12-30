import { NurseShell } from "@/components/proto/Shell";
import { SampleStatus } from "@/components/proto/StatusView";

export default function Sample() {
  return (
    <NurseShell>
      <SampleStatus />
    </NurseShell>
  );
}
