import { SimpleGrid, Text } from "@mantine/core";
import type { Pallet } from "../api/types";
import { formatDateTime } from "../lib/format";

export function PalletFacts({ pallet, compact = false }: { pallet: Pallet; compact?: boolean }) {
  const rows: [string, string | number][] = [
    ["Pallet number", pallet.pallet_number],
    ["Barcode", pallet.barcode],
    ["Product", pallet.product_name],
    ["Quantity", pallet.quantity],
    ["Location", pallet.location ?? `— (last: ${pallet.last_location_code || "?"})`],
    ["Status", pallet.status === "STORED" ? "In stock" : "Unloaded"],
  ];
  if (!compact) {
    rows.push(["Loaded", `${formatDateTime(pallet.loaded_at)}${pallet.loaded_by ? ` by ${pallet.loaded_by}` : ""}`]);
    if (pallet.unloaded_at) rows.push(["Unloaded", `${formatDateTime(pallet.unloaded_at)}${pallet.unloaded_by ? ` by ${pallet.unloaded_by}` : ""}`]);
  }
  return (
    <SimpleGrid cols={2} spacing="xs" verticalSpacing={6} data-testid="pallet-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
            {k}
          </Text>
          <Text size="sm" fw={600} data-testid={`pallet-${k.toLowerCase().replace(/\s+/g, "-")}`} style={{ wordBreak: "break-word" }}>
            {v}
          </Text>
        </div>
      ))}
    </SimpleGrid>
  );
}
