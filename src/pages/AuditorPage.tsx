import { Alert, Badge, Grid, Group, Paper, ScrollArea, SegmentedControl, Skeleton, Stack, Table, Text, Title } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from "recharts";
import { api } from "../api/client";
import type { HistoryPoint } from "../api/types";
import { PageHeader } from "../components/PageHeader";
import { StatCards } from "../components/StatCards";
import { usePolling } from "../hooks/usePolling";
import { formatDateTime, formatDay } from "../lib/format";

const SOURCE_LABEL: Record<HistoryPoint["source"], string> = {
  live: "Live (current stock)",
  recorded: "Recorded by stock operations",
  synthetic: "Synthetic demo data",
  carried_forward: "Carried forward (no operations that day)",
  no_data: "No data",
};

export function AuditorPage() {
  const { data, error, lastUpdated } = usePolling(api.auditor);
  const [view, setView] = useState<"chart" | "table">("chart");

  return (
    <>
      <PageHeader
        title="Auditor dashboard"
        subtitle="Read-only view of current stock and the last seven days of occupancy"
        lastUpdated={lastUpdated}
        stale={Boolean(error && data)}
      />
      {error && !data && (
        <Alert color="red" role="alert">
          {error.message}
        </Alert>
      )}
      {!data && !error && <Skeleton h={400} />}
      {data && (
        <Stack gap="lg">
          <StatCards summary={data.summary} />

          <Group justify="space-between">
            <Title order={4}>Seven-day history</Title>
            <SegmentedControl
              size="xs"
              value={view}
              onChange={(v) => setView(v as "chart" | "table")}
              data={[
                { label: "Charts", value: "chart" },
                { label: "Table", value: "table" },
              ]}
              aria-label="History view"
            />
          </Group>

          {view === "chart" ? (
            <Grid gutter="lg">
              <Grid.Col span={{ base: 12, md: 6 }}>
                <HistoryChart
                  testId="occupancy-chart"
                  title="Occupied locations"
                  data={data.history}
                  dataKey="occupied"
                  percentKey="occupancy_percent"
                  color="#dc2626"
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <HistoryChart
                  testId="free-capacity-chart"
                  title="Free capacity"
                  data={data.history}
                  dataKey="free"
                  percentKey="free_percent"
                  color="#16a34a"
                />
              </Grid.Col>
            </Grid>
          ) : (
            <HistoryTable history={data.history} />
          )}

          <Alert color="gray" variant="light" icon={<IconInfoCircle size={18} />} title="How the history is built">
            <Text size="sm">{data.history_definition}</Text>
            <Text size="sm" mt={6}>
              Hollow points on the charts are synthetic demo values, not real operations.
            </Text>
          </Alert>

          <Paper withBorder p="md" radius="md">
            <Title order={4} mb="sm">
              Pallets in stock ({data.pallets.length})
            </Title>
            {data.pallets.length === 0 ? (
              <Text c="dimmed" size="sm">
                The warehouse is empty.
              </Text>
            ) : (
              <ScrollArea>
                <Table striped highlightOnHover miw={680} data-testid="auditor-pallets-table">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Location</Table.Th>
                      <Table.Th>Pallet</Table.Th>
                      <Table.Th>Barcode</Table.Th>
                      <Table.Th>Product</Table.Th>
                      <Table.Th ta="right">Qty</Table.Th>
                      <Table.Th>Loaded</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {data.pallets.map((p) => (
                      <Table.Tr key={p.id}>
                        <Table.Td>
                          <Badge color="red" variant="light">
                            {p.location}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <Text component={Link} to={`/pallets/${p.id}`} fw={600} size="sm" c="indigo">
                            {p.pallet_number}
                          </Text>
                        </Table.Td>
                        <Table.Td>{p.barcode}</Table.Td>
                        <Table.Td>{p.product_name}</Table.Td>
                        <Table.Td ta="right">{p.quantity}</Table.Td>
                        <Table.Td>
                          {formatDateTime(p.loaded_at)}
                          {p.loaded_by ? ` · ${p.loaded_by}` : ""}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            )}
          </Paper>
        </Stack>
      )}
    </>
  );
}

function HistoryChart({
  title,
  data,
  dataKey,
  percentKey,
  color,
  testId,
}: {
  title: string;
  data: HistoryPoint[];
  dataKey: "occupied" | "free";
  percentKey: "occupancy_percent" | "free_percent";
  color: string;
  testId: string;
}) {
  const latest = data[data.length - 1];
  const gradientId = `grad-${testId}`;
  return (
    <Paper withBorder p="md" radius="md" data-testid={testId}>
      <Group justify="space-between" mb="xs" align="flex-start">
        <div>
          <Text fw={700}>{title}</Text>
          <Text size="xs" c="dimmed">
            Storage locations out of 24, last 7 days
          </Text>
        </div>
        {latest && latest[dataKey] !== null && (
          <div style={{ textAlign: "right" }}>
            <Text fz={22} fw={800} lh={1}>
              {latest[dataKey]}
            </Text>
            <Text size="xs" c="dimmed">
              today · {latest[percentKey]}%
            </Text>
          </div>
        )}
      </Group>
      <div style={{ width: "100%", height: 240 }} role="img" aria-label={`${title} over the last seven days`}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="0" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(v: string) => formatDay(v).split(",")[0]}
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={{ stroke: "#cbd5e1" }}
              tickLine={false}
            />
            <YAxis domain={[0, 24]} ticks={[0, 6, 12, 18, 24]} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
            <Tooltip content={<HistoryTooltip dataKey={dataKey} percentKey={percentKey} label={title} />} cursor={{ stroke: "#94a3b8" }} />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              connectNulls={false}
              isAnimationActive={false}
              dot={(props: any) => {
                const synthetic = props.payload?.source === "synthetic";
                if (props.value === null || props.value === undefined) return <g key={props.key} />;
                return (
                  <circle
                    key={props.key}
                    cx={props.cx}
                    cy={props.cy}
                    r={4.5}
                    stroke={synthetic ? color : "#ffffff"}
                    strokeWidth={2}
                    fill={synthetic ? "#ffffff" : color}
                  />
                );
              }}
              activeDot={{ r: 6, stroke: "#ffffff", strokeWidth: 2, fill: color }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Paper>
  );
}

function HistoryTooltip({
  active,
  payload,
  dataKey,
  percentKey,
  label,
}: TooltipProps<number, string> & { dataKey: "occupied" | "free"; percentKey: "occupancy_percent" | "free_percent"; label: string }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as HistoryPoint;
  return (
    <Paper withBorder shadow="sm" p="xs" radius="sm">
      <Text size="xs" fw={700}>
        {formatDay(point.date)}
      </Text>
      <Text size="sm">
        {label}: <b>{point[dataKey] ?? "—"}</b> / 24 ({point[percentKey] ?? "—"}%)
      </Text>
      <Text size="xs" c="dimmed">
        {SOURCE_LABEL[point.source]}
      </Text>
    </Paper>
  );
}

function HistoryTable({ history }: { history: HistoryPoint[] }) {
  return (
    <Paper withBorder p="md" radius="md">
      <ScrollArea>
        <Table striped miw={560} data-testid="history-table">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Day</Table.Th>
              <Table.Th ta="right">Occupied</Table.Th>
              <Table.Th ta="right">Occupancy</Table.Th>
              <Table.Th ta="right">Free</Table.Th>
              <Table.Th ta="right">Free capacity</Table.Th>
              <Table.Th>Source</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {history.map((h) => (
              <Table.Tr key={h.date}>
                <Table.Td>{formatDay(h.date)}</Table.Td>
                <Table.Td ta="right">{h.occupied ?? "—"}</Table.Td>
                <Table.Td ta="right">{h.occupancy_percent ?? "—"}%</Table.Td>
                <Table.Td ta="right">{h.free ?? "—"}</Table.Td>
                <Table.Td ta="right">{h.free_percent ?? "—"}%</Table.Td>
                <Table.Td>
                  <Badge variant="light" color={h.source === "synthetic" ? "gray" : h.source === "live" ? "teal" : "indigo"}>
                    {SOURCE_LABEL[h.source]}
                  </Badge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </ScrollArea>
    </Paper>
  );
}
