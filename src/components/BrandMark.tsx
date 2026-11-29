import { Box, Group, Text } from "@mantine/core";

const PATTERN = ["#3b82f6", "#22c55e", "#ef4444", "#22c55e", "#22c55e"];

export function BrandMark({ size = "md", compact = false }: { size?: "md" | "lg"; compact?: boolean }) {
  const cell = size === "lg" ? 9 : 7;
  return (
    <Group gap={10} wrap="nowrap">
      <div
        aria-hidden
        style={{ display: "grid", gridTemplateColumns: `repeat(3, ${cell}px)`, gap: 2, padding: 4, background: "#0f172a", borderRadius: 6 }}
      >
        {[0, 1, 2, 3, 4, 2, 1, 3, 4].map((i, idx) => (
          <span key={idx} style={{ width: cell, height: cell, borderRadius: 2, background: PATTERN[i] }} />
        ))}
      </div>
      <Box visibleFrom={compact ? "xs" : undefined}>
        <Text fw={800} size={size === "lg" ? "xl" : "md"} lh={1} c="inherit">
          ShuttleStore WMS
        </Text>
        <Text size="xs" c="dimmed" lh={1.2}>
          5×5 automated storage
        </Text>
      </Box>
    </Group>
  );
}
