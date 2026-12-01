import { useApi, type OrganizersData } from "../api";
import { BarChart, Card, DataTable, ErrorBox, Loading, PageHeader, num, time } from "../ui";

export function Organizers() {
  const { data, error, reload } = useApi<OrganizersData>("/organizers");
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const maxDept = Math.max(1, ...data.departments.map((d) => d.organizers));

  return (
    <>
      <PageHeader title="Organizers & Shifts" description="Organizers belong to a department and work shifts in rooms on event day (times in UTC)." />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card title="Shift coverage" subtitle="Organizers on shift during each hour of event day" className="xl:col-span-3">
          <BarChart data={data.coverage.map((c) => ({ label: `${c.hour}:00`, value: c.on_shift }))} height={200} color="#22A354" />
        </Card>
        <Card title="Departments" flush className="xl:col-span-2">
          <ul className="m-0 list-none p-0">
            {data.departments.map((d) => (
              <li key={d.department_id} className="border-b border-line-soft px-5 py-2.5 last:border-b-0">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-ink">{d.department_name}</span>
                  <span className="text-ink-muted tabular">{d.organizers}</span>
                </div>
                <div className="mt-1.5 h-1 bg-line-soft">
                  <div className="h-full bg-action" style={{ width: `${(d.organizers / maxDept) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 2xl:grid-cols-2">
        <Card title={`${num(data.organizers.length)} organizers`} subtitle="Sorted by hours scheduled" flush>
          <DataTable
            rows={data.organizers}
            rowKey={(o) => o.account_id}
            maxHeight={520}
            columns={[
              { key: "name", label: "Name", render: (o) => <span className="font-medium">{o.name}</span> },
              { key: "department_name", label: "Department" },
              { key: "position", label: "Position", render: (o) => <span className="text-ink-muted">{o.position ?? "—"}</span> },
              { key: "shifts", label: "Shifts", align: "right" },
              { key: "hours", label: "Hours", align: "right", render: (o) => num(o.hours, 1) },
            ]}
          />
        </Card>
        <Card title="Shifts" subtitle="First 200 by start time" flush>
          <DataTable
            rows={data.shifts}
            rowKey={(s) => s.shift_id}
            maxHeight={520}
            columns={[
              { key: "time", label: "Time", render: (s) => <span className="tabular text-ink-muted">{time(s.start_time)}–{time(s.end_time)}</span> },
              { key: "shift_role", label: "Role", render: (s) => s.shift_role ?? "—" },
              { key: "organizer", label: "Organizer", render: (s) => <span className="font-medium">{s.organizer}</span> },
              { key: "room", label: "Room", render: (s) => <span className="text-ink-muted">{s.room}</span> },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
