import { Badge, Group, Stack, Text, Title, Tooltip } from "@mantine/core";
import type { ReactNode } from "react";
import { formatTime } from "../lib/format";

export function PageHeader({
  title,
  subtitle,
  actions,
  lastUpdated,
  stale,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  lastUpdated?: Date | null;
  stale?: boolean;
}) {
  return (
    <Group justify="space-between" align="flex-end" mb="lg" wrap="wrap" gap="sm">
      <Stack gap={2}>
        <Title order={2}>{title}</Title>
        {subtitle && (
          <Text c="dimmed" size="sm">
            {subtitle}
          </Text>
        )}
      </Stack>
      <Group gap="sm">
        {lastUpdated !== undefined && (
          <Tooltip label="Data refreshes automatically every 2.5 seconds">
            <Badge variant="light" color={stale ? "red" : "teal"} data-testid="live-indicator">
              {stale ? "Connection problem" : `Live · ${formatTime(lastUpdated ?? null)}`}
            </Badge>
          </Tooltip>
        )}
        {actions}
      </Group>
    </Group>
  );
}
