import { Group, Text } from "@mantine/core";
import type { Location, WarehouseState } from "../api/types";

const STATE_LABEL = { FREE: "Free", OCCUPIED: "Occupied", TRANSFER: "Transfer point" } as const;

interface Props {
  warehouse: WarehouseState;
  selected?: string | null;
  onSelect?: (location: Location) => void;
}

/**
 * The 5x5 grid. Rows run 1-5 top to bottom, columns A-E left to right.
 * Each cell carries colour AND a text label + dot, so state is not conveyed by colour alone.
 */
export function WarehouseGrid({ warehouse, selected, onSelect }: Props) {
  const byCode = new Map(warehouse.locations.map((l) => [l.code, l]));

  return (
    <div>
      <div className="wms-grid" role="grid" aria-label="Warehouse storage grid" data-testid="warehouse-grid">
        <div />
        {warehouse.columns.map((c) => (
          <div key={c} className="wms-axis" role="columnheader">
            {c}
          </div>
        ))}
        {warehouse.rows.map((r) => (
          <Row key={r} row={r} columns={warehouse.columns} byCode={byCode} selected={selected} onSelect={onSelect} />
        ))}
      </div>
      <Legend />
    </div>
  );
}

function Row({
  row,
  columns,
  byCode,
  selected,
  onSelect,
}: {
  row: number;
  columns: string[];
  byCode: Map<string, Location>;
  selected?: string | null;
  onSelect?: (location: Location) => void;
}) {
  return (
    <>
      <div className="wms-axis" role="rowheader">
        {row}
      </div>
      {columns.map((c) => {
        const loc = byCode.get(`${c}${row}`);
        if (!loc) return <div key={c} />;
        const label =
          loc.state === "OCCUPIED"
            ? `Location ${loc.code}, occupied by pallet ${loc.pallet?.pallet_number}`
            : loc.state === "FREE"
              ? `Location ${loc.code}, free`
              : `Location ${loc.code}, transfer point`;
        return (
          <button
            key={loc.code}
            type="button"
            role="gridcell"
            className="wms-cell"
            data-testid={`location-${loc.code}`}
            data-state={loc.state}
            data-selected={selected === loc.code}
            aria-label={label}
            aria-selected={selected === loc.code}
            onClick={() => onSelect?.(loc)}
          >
            <span className="wms-cell-code">{loc.code}</span>
            <span className="wms-cell-state">
              <span className="wms-cell-dot" aria-hidden />
              {loc.state === "TRANSFER" ? "Transfer" : STATE_LABEL[loc.state]}
            </span>
            {loc.state === "OCCUPIED" && loc.pallet ? (
              <span className="wms-cell-pallet" title={loc.pallet.product_name}>
                {loc.pallet.pallet_number}
              </span>
            ) : loc.state === "TRANSFER" ? (
              <span className="wms-cell-pallet">In / out</span>
            ) : (
              <span className="wms-cell-pallet" style={{ opacity: 0.55 }}>
                Empty
              </span>
            )}
          </button>
        );
      })}
    </>
  );
}

function Legend() {
  return (
    <Group gap="lg" mt="md" aria-label="Legend">
      <Group gap={6}>
        <span className="wms-legend-swatch" style={{ background: "var(--wms-free-bg)", borderColor: "#86efac" }} />
        <Text size="sm">Free storage</Text>
      </Group>
      <Group gap={6}>
        <span className="wms-legend-swatch" style={{ background: "var(--wms-occupied-bg)", borderColor: "#fca5a5" }} />
        <Text size="sm">Occupied storage</Text>
      </Group>
      <Group gap={6}>
        <span className="wms-legend-swatch" style={{ background: "var(--wms-transfer-bg)", borderColor: "#93c5fd", borderStyle: "dashed" }} />
        <Text size="sm">A1 transfer point (not storage)</Text>
      </Group>
    </Group>
  );
}
