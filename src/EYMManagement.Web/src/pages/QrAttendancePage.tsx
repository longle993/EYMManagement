import { useAccessState } from "@/features/access";
import { QrAttendanceWorkspace } from "@/features/qr-attendance";

export function QrAttendancePage() {
  const { generation } = useAccessState();
  return <QrAttendanceWorkspace key={generation} />;
}
