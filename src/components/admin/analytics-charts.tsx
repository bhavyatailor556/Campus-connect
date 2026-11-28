"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Analytics } from "@/lib/analytics";

const BRAND = ["#0b3d91", "#f47b20", "#d4a017", "#5a8bd6", "#64748b", "#16a34a", "#dc2626"];

/**
 * Recharts visualisations of the exact analytics definitions. The numbers
 * come from the database-facing analytics module, never recomputed here.
 */
export function AnalyticsCharts({ analytics }: { analytics: Analytics }) {
  const branchData = analytics.branchStats.map((row) => ({
    branch: row.branch.split(" — ")[0],
    Students: row.students,
    Applications: row.applications,
    Placed: row.placed,
  }));
  const hasBranchData = branchData.some((row) => row.Students > 0 || row.Applications > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-lg border p-4">
        <p className="mb-3 text-sm font-medium">Applications by status</p>
        {analytics.applicationsByStatus.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No applications yet.</p>
        ) : (
          <div className="h-64" role="img" aria-label="Bar chart of applications grouped by status">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.applicationsByStatus.map((row) => ({
                status: row.status.replaceAll("_", " "),
                count: row.count,
              }))}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Applications">
                  {analytics.applicationsByStatus.map((row, index) => (
                    <Cell key={row.status} fill={BRAND[index % BRAND.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-lg border p-4">
        <p className="mb-3 text-sm font-medium">Branch-wise results</p>
        {!hasBranchData ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No student data by branch yet.
          </p>
        ) : (
          <div className="h-64" role="img" aria-label="Bar chart of students, applications and placed students per branch">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="branch" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Students" fill={BRAND[0]} />
                <Bar dataKey="Applications" fill={BRAND[1]} />
                <Bar dataKey="Placed" fill={BRAND[2]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {analytics.totalApplications > 0 ? (
        <div className="rounded-lg border p-4 lg:col-span-2">
          <p className="mb-3 text-sm font-medium">Application status share</p>
          <div className="h-64" role="img" aria-label="Pie chart of applications by status">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.applicationsByStatus.map((row) => ({
                    name: row.status.replaceAll("_", " "),
                    value: row.count,
                  }))}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={90}
                  label
                >
                  {analytics.applicationsByStatus.map((row, index) => (
                    <Cell key={row.status} fill={BRAND[index % BRAND.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : null}
    </div>
  );
}
