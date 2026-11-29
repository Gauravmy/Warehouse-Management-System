import { Alert, Badge, Button, Grid, Group, NativeSelect, Paper, Progress, Skeleton, Stack, Text, TextInput, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconBattery2, IconMapPin, IconRoute } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { ApiError, api } from "../api/client";
import type { Shuttle, ShuttleStatus } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/PageHeader";
import { usePolling } from "../hooks/usePolling";
import { formatDateTime } from "../lib/format";

const STATUS_COLOR: Record<ShuttleStatus, string> = {
  IDLE: "teal",
  MOVING: "blue",
  CHARGING: "yellow",
  MAINTENANCE: "orange",
  ERROR: "red",
};

export function ShuttlePage() {
  const { can } = useAuth();
  const { data, error, lastUpdated, refresh } = usePolling(api.shuttles);

  return (
    <>
      <PageHeader
        title="Shuttle status"
        subtitle="Values are stored in the database and shared by all sessions"
        lastUpdated={lastUpdated}
        stale={Boolean(error && data)}
      />
      {error && !data && (
        <Alert color="red" role="alert">
          {error.message}
        </Alert>
      )}
      {!data && !error && <Skeleton h={240} />}
      {data?.length === 0 && <Alert color="gray">No shuttle is configured.</Alert>}
      <Stack gap="lg">
        {data?.map((s) => (
          <Grid key={s.id} gutter="lg">
            <Grid.Col span={{ base: 12, md: can("manage_shuttle") ? 7 : 12 }}>
              <ShuttleCard shuttle={s} />
              {!can("manage_shuttle") && (
                <Text size="xs" c="dimmed" mt="xs" data-testid="shuttle-readonly-note">
                  Read-only: only administrators can change the shuttle status or battery value.
                </Text>
              )}
            </Grid.Col>
            {can("manage_shuttle") && (
              <Grid.Col span={{ base: 12, md: 5 }}>
                <ShuttleEditor shuttle={s} onSaved={refresh} />
              </Grid.Col>
            )}
          </Grid>
        ))}
      </Stack>
    </>
  );
}

function ShuttleCard({ shuttle }: { shuttle: Shuttle }) {
  const battery = shuttle.battery_percent;
  return (
    <Paper withBorder p="lg" radius="md" data-testid="shuttle-card">
      <Group justify="space-between" mb="md">
        <div>
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
            Identifier
          </Text>
          <Title order={3} data-testid="shuttle-identifier">
            {shuttle.identifier}
          </Title>
        </div>
        <Badge size="lg" color={STATUS_COLOR[shuttle.status]} data-testid="shuttle-status">
          {shuttle.status}
        </Badge>
      </Group>
      <Group gap={6}>
        <IconBattery2 size={18} />
        <Text fw={600}>Battery</Text>
        <Text fw={800} data-testid="shuttle-battery">
          {battery}%
        </Text>
      </Group>
      <Progress
        value={battery}
        size="xl"
        radius="xl"
        mt={6}
        color={battery < 20 ? "red" : battery < 50 ? "yellow" : "teal"}
        aria-label={`Battery ${battery} percent`}
      />
      <Grid mt="lg">
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Group gap={6}>
            <IconMapPin size={16} />
            <Text size="sm" c="dimmed">
              Position
            </Text>
          </Group>
          <Text fw={700}>{shuttle.current_location}</Text>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Group gap={6}>
            <IconRoute size={16} />
            <Text size="sm" c="dimmed">
              Completed moves
            </Text>
          </Group>
          <Text fw={700}>{shuttle.total_moves}</Text>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Text size="sm" c="dimmed">
            Last updated
          </Text>
          <Text fw={700}>{formatDateTime(shuttle.updated_at)}</Text>
        </Grid.Col>
      </Grid>
      <Text size="sm" mt="md" c="dimmed">
        Last task: <b>{shuttle.last_task || "none yet"}</b>
      </Text>
    </Paper>
  );
}

function ShuttleEditor({ shuttle, onSaved }: { shuttle: Shuttle; onSaved: () => void }) {
  const [status, setStatus] = useState<ShuttleStatus>(shuttle.status);
  const [battery, setBattery] = useState(String(shuttle.battery_percent));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) {
      setStatus(shuttle.status);
      setBattery(String(shuttle.battery_percent));
    }
  }, [shuttle, dirty]);

  const save = async () => {
    const value = Number(battery);
    if (!/^\d+$/.test(battery) || value < 0 || value > 100) {
      setError("Battery must be a whole number between 0 and 100.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.updateShuttle(shuttle.id, { status, battery_percent: value });
      notifications.show({ color: "green", title: "Shuttle updated", message: `${shuttle.identifier} saved.` });
      setDirty(false);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Paper withBorder p="lg" radius="md">
      <Title order={4} mb="sm">
        Admin: update shuttle
      </Title>
      <Stack gap="sm">
        {error && (
          <Alert color="red" role="alert">
            {error}
          </Alert>
        )}
        <NativeSelect
          label="Status"
          value={status}
          onChange={(e) => {
            setStatus(e.currentTarget.value as ShuttleStatus);
            setDirty(true);
          }}
          data={Object.keys(STATUS_COLOR)}
        />
        <TextInput
          label="Battery percentage"
          inputMode="numeric"
          value={battery}
          onChange={(e) => {
            setBattery(e.currentTarget.value);
            setDirty(true);
          }}
        />
        <Group justify="flex-end">
          <Button
            variant="default"
            disabled={!dirty || saving}
            onClick={() => {
              setDirty(false);
              setError(null);
            }}
          >
            Reset
          </Button>
          <Button onClick={save} loading={saving} disabled={!dirty}>
            Save
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
