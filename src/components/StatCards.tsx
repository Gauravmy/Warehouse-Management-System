import { Paper, RingProgress, SimpleGrid, Text } from "@mantine/core";
import type { Summary } from "../api/types";

export function StatCards({ summary, showPercentages = true }: { summary: Summary; showPercentages?: boolean }) {
  const cards = [
    { key: "capacity", label: "Total capacity", value: summary.capacity, hint: "storage locations (A1 excluded)", color: "#334155" },
    { key: "occupied", label: "Occupied", value: summary.occupied, hint: "locations holding a pallet", color: "#dc2626" },
    { key: "free", label: "Free", value: summary.free, hint: "locations available", color: "#16a34a" },
  ];
  return (
    <SimpleGrid cols={showPercentages ? { base: 2, sm: 3, lg: 5 } : { base: 3 }} spacing={{ base: "xs", sm: "md" }}>
      {cards.map((c) => (
        <Paper key={c.key} withBorder p="md" radius="md" data-testid={`stat-${c.key}`}>
          <Text size="xs" tt="uppercase" fw={700} c="dimmed">
            {c.label}
          </Text>
          <Text fz={32} fw={800} c={c.color} lh={1.2} data-testid={`stat-${c.key}-value`}>
            {c.value}
          </Text>
          <Text size="xs" c="dimmed">
            {c.hint}
          </Text>
        </Paper>
      ))}
      {showPercentages && (
        <>
          <PercentCard testId="occupancy" label="Occupancy" value={summary.occupancy_percent} color="red" />
          <PercentCard testId="free-capacity" label="Free capacity" value={summary.free_percent} color="green" />
        </>
      )}
    </SimpleGrid>
  );
}

function PercentCard({ label, value, color, testId }: { label: string; value: number; color: string; testId: string }) {
  return (
    <Paper withBorder p="md" radius="md" data-testid={`stat-${testId}`} style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <RingProgress size={64} thickness={7} roundCaps sections={[{ value, color }]} aria-hidden />
      <div>
        <Text size="xs" tt="uppercase" fw={700} c="dimmed">
          {label}
        </Text>
        <Text fz={24} fw={800} lh={1.2} data-testid={`stat-${testId}-value`}>
          {value}%
        </Text>
      </div>
    </Paper>
  );
}
