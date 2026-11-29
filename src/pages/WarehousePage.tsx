import { Alert, Badge, Button, Grid, Group, Paper, Skeleton, Stack, Text, Title } from "@mantine/core";
import { IconExternalLink, IconPackageExport, IconPackageImport } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Location } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { LoadPalletModal } from "../components/LoadPalletModal";
import { PageHeader } from "../components/PageHeader";
import { PalletFacts } from "../components/PalletFacts";
import { StatCards } from "../components/StatCards";
import { UnloadConfirmModal } from "../components/UnloadConfirmModal";
import { WarehouseGrid } from "../components/WarehouseGrid";
import { usePolling } from "../hooks/usePolling";

export function WarehousePage() {
  const { can } = useAuth();
  const canOperate = can("operate_stock");
  const { data, error, lastUpdated, refresh } = usePolling(api.warehouse);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [loadTarget, setLoadTarget] = useState<string | null>(null);
  const [unloadOpen, setUnloadOpen] = useState(false);

  // Always resolve the selection against the latest polled data, so the panel
  // reflects changes made in other sessions.
  const selected: Location | null = data?.locations.find((l) => l.code === selectedCode) ?? null;

  const openLoad = (code: string | null) => {
    setLoadTarget(code);
    setLoadOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Warehouse map"
        subtitle="5 × 5 grid · columns A–E, rows 1–5 · A1 is the transfer point"
        lastUpdated={lastUpdated}
        stale={Boolean(error && data)}
        actions={
          canOperate && (
            <Button leftSection={<IconPackageImport size={16} />} onClick={() => openLoad(null)} disabled={!data}>
              Load pallet
            </Button>
          )
        }
      />
      {error && !data && (
        <Alert color="red" mb="md" role="alert">
          {error.message}
        </Alert>
      )}
      {!data ? (
        <Skeleton h={480} />
      ) : (
        <Stack gap="lg">
          <StatCards summary={data.summary} showPercentages={false} />
          <Grid gutter="lg">
            <Grid.Col span={{ base: 12, md: 8 }}>
              <Paper withBorder p={{ base: "sm", sm: "lg" }} radius="md">
                <WarehouseGrid warehouse={data} selected={selectedCode} onSelect={(l) => setSelectedCode(l.code)} />
              </Paper>
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 4 }}>
              <Paper withBorder p="lg" radius="md" data-testid="location-panel" aria-live="polite">
                {!selected ? (
                  <Stack gap={4}>
                    <Title order={4}>Location details</Title>
                    <Text c="dimmed" size="sm">
                      Select a location on the grid to see its status and pallet information.
                    </Text>
                  </Stack>
                ) : (
                  <LocationPanel
                    location={selected}
                    canOperate={canOperate}
                    onLoad={() => openLoad(selected.code)}
                    onUnload={() => setUnloadOpen(true)}
                  />
                )}
              </Paper>
            </Grid.Col>
          </Grid>
        </Stack>
      )}

      {data && (
        <LoadPalletModal
          opened={loadOpen}
          onClose={() => setLoadOpen(false)}
          locations={data.locations}
          initialLocation={loadTarget}
          onLoaded={(p) => {
            setSelectedCode(p.location);
            refresh();
          }}
        />
      )}
      <UnloadConfirmModal
        opened={unloadOpen}
        onClose={() => setUnloadOpen(false)}
        pallet={selected?.pallet ?? null}
        locationCode={selected?.code ?? null}
        onUnloaded={() => refresh()}
      />
    </>
  );
}

function LocationPanel({
  location,
  canOperate,
  onLoad,
  onUnload,
}: {
  location: Location;
  canOperate: boolean;
  onLoad: () => void;
  onUnload: () => void;
}) {
  const badge =
    location.state === "OCCUPIED" ? (
      <Badge color="red">Occupied</Badge>
    ) : location.state === "FREE" ? (
      <Badge color="green">Free</Badge>
    ) : (
      <Badge color="blue">Transfer point</Badge>
    );

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={3} data-testid="selected-location-code">
          {location.code}
        </Title>
        {badge}
      </Group>

      {location.state === "TRANSFER" && (
        <Text size="sm" c="dimmed">
          A1 is the transfer point. New pallets are palletised here and moved straight into storage by the shuttle; unloaded
          pallets are returned here. It never stores stock.
        </Text>
      )}

      {location.state === "FREE" && (
        <>
          <Text size="sm" c="dimmed">
            This storage location is empty and available.
          </Text>
          {canOperate && (
            <Button leftSection={<IconPackageImport size={16} />} onClick={onLoad}>
              Load pallet into {location.code}
            </Button>
          )}
        </>
      )}

      {location.state === "OCCUPIED" && location.pallet && (
        <>
          <PalletFacts pallet={location.pallet} />
          <Stack gap="xs">
            <Button
              component={Link}
              to={`/pallets/${location.pallet.id}`}
              variant="default"
              leftSection={<IconExternalLink size={16} />}
            >
              Pallet details
            </Button>
            {canOperate && (
              <Button color="red" leftSection={<IconPackageExport size={16} />} onClick={onUnload}>
                Unload pallet
              </Button>
            )}
          </Stack>
        </>
      )}

      {!canOperate && location.state !== "TRANSFER" && (
        <Text size="xs" c="dimmed">
          Read-only access: your role cannot load or unload pallets.
        </Text>
      )}
    </Stack>
  );
}
