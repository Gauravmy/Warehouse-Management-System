import { Alert, Badge, Button, Grid, Group, Paper, Progress, ScrollArea, Skeleton, Stack, Table, Text, Title } from "@mantine/core";
import { IconBuildingWarehouse, IconChartAreaLine, IconTruckDelivery } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Movement } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/PageHeader";
import { StatCards } from "../components/StatCards";
import { usePolling } from "../hooks/usePolling";
import { formatDateTime, roleLabel } from "../lib/format";

export function DashboardPage() {
  const { user, can } = useAuth();
  const { data, error, lastUpdated } = usePolling(api.dashboard);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Welcome back, ${user?.username}. You are signed in as ${user ? roleLabel[user.role] : ""}.`}
        lastUpdated={lastUpdated}
        stale={Boolean(error && data)}
        actions={
          <Button component={Link} to="/warehouse" leftSection={<IconBuildingWarehouse size={16} />}>
            Open warehouse map
          </Button>
        }
      />
      {error && !data && (
        <Alert color="red" mb="md" role="alert">
          {error.message}
        </Alert>
      )}
      {!data ? (
        <Skeleton h={120} />
      ) : (
        <Stack gap="lg">
          <StatCards summary={data.summary} />
          <Grid gutter="lg">
            <Grid.Col span={{ base: 12, md: data.shuttle ? 8 : 12 }}>
              <Paper withBorder p="md" radius="md">
                <Group justify="space-between" mb="sm">
                  <Title order={4}>Recent stock movements</Title>
                  {can("view_auditor_dashboard") && (
                    <Button component={Link} to="/auditor" variant="subtle" size="xs" leftSection={<IconChartAreaLine size={14} />}>
                      Auditor dashboard
                    </Button>
                  )}
                </Group>
                <MovementsTable movements={data.recent_movements} />
              </Paper>
            </Grid.Col>
            {data.shuttle && (
              <Grid.Col span={{ base: 12, md: 4 }}>
                <Paper withBorder p="md" radius="md" h="100%">
                  <Group justify="space-between" mb="sm">
                    <Title order={4}>Shuttle</Title>
                    <Button component={Link} to="/shuttle" variant="subtle" size="xs" leftSection={<IconTruckDelivery size={14} />}>
                      Details
                    </Button>
                  </Group>
                  <Text fw={700}>{data.shuttle.identifier}</Text>
                  <Badge mt={4}>{data.shuttle.status}</Badge>
                  <Text size="sm" mt="md">
                    Battery {data.shuttle.battery_percent}%
                  </Text>
                  <Progress value={data.shuttle.battery_percent} color={data.shuttle.battery_percent < 25 ? "red" : "teal"} mt={4} />
                  <Text size="sm" mt="md" c="dimmed">
                    Position: <b>{data.shuttle.current_location}</b>
                  </Text>
                </Paper>
              </Grid.Col>
            )}
          </Grid>
        </Stack>
      )}
    </>
  );
}

export function MovementsTable({ movements }: { movements: Movement[] }) {
  if (!movements.length) return <Text c="dimmed" size="sm">No stock movements yet.</Text>;
  return (
    <ScrollArea>
      <Table striped highlightOnHover miw={560} data-testid="movements-table">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Time</Table.Th>
            <Table.Th>Type</Table.Th>
            <Table.Th>Pallet</Table.Th>
            <Table.Th>Route</Table.Th>
            <Table.Th>By</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {movements.map((m) => (
            <Table.Tr key={m.id}>
              <Table.Td>{formatDateTime(m.created_at)}</Table.Td>
              <Table.Td>
                <Badge color={m.movement_type === "LOAD" ? "green" : "orange"} variant="light">
                  {m.movement_type === "LOAD" ? "Load" : "Unload"}
                </Badge>
              </Table.Td>
              <Table.Td>
                <Text size="sm" fw={600}>
                  {m.pallet_number}
                </Text>
                <Text size="xs" c="dimmed">
                  {m.product_name} · qty {m.quantity}
                </Text>
              </Table.Td>
              <Table.Td>
                {m.from_location} → {m.to_location}
              </Table.Td>
              <Table.Td>{m.performed_by_username || "—"}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}
