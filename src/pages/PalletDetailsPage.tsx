import { Alert, Badge, Button, Group, Paper, Skeleton, Stack, Title } from "@mantine/core";
import { IconArrowLeft, IconPackageExport } from "@tabler/icons-react";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/PageHeader";
import { PalletFacts } from "../components/PalletFacts";
import { UnloadConfirmModal } from "../components/UnloadConfirmModal";
import { usePolling } from "../hooks/usePolling";
import { MovementsTable } from "./DashboardPage";

export function PalletDetailsPage() {
  const { id = "" } = useParams();
  const { can } = useAuth();
  const fetcher = useCallback(() => api.pallet(id), [id]);
  const { data, error, lastUpdated, refresh } = usePolling(fetcher);
  const [unloadOpen, setUnloadOpen] = useState(false);

  return (
    <>
      <PageHeader
        title={data ? `Pallet ${data.pallet_number}` : "Pallet details"}
        subtitle="Full pallet record and movement history"
        lastUpdated={lastUpdated}
        stale={Boolean(error && data)}
        actions={
          <Button component={Link} to="/warehouse" variant="default" leftSection={<IconArrowLeft size={16} />}>
            Back to map
          </Button>
        }
      />
      {error && !data && (
        <Alert color="red" role="alert">
          {error.status === 404 ? "This pallet does not exist." : error.message}
        </Alert>
      )}
      {!data && !error && <Skeleton h={300} />}
      {data && (
        <Stack gap="lg">
          <Paper withBorder p="lg" radius="md">
            <Group justify="space-between" mb="md">
              <Title order={4}>Pallet information</Title>
              <Badge color={data.status === "STORED" ? "red" : "gray"} size="lg">
                {data.status === "STORED" ? `In stock at ${data.location}` : "Unloaded"}
              </Badge>
            </Group>
            <PalletFacts pallet={data} />
            {can("operate_stock") && data.status === "STORED" && (
              <Button mt="lg" color="red" leftSection={<IconPackageExport size={16} />} onClick={() => setUnloadOpen(true)}>
                Unload pallet
              </Button>
            )}
          </Paper>
          <Paper withBorder p="lg" radius="md">
            <Title order={4} mb="sm">
              Movement history
            </Title>
            <MovementsTable movements={data.movements} />
          </Paper>
        </Stack>
      )}
      <UnloadConfirmModal
        opened={unloadOpen}
        onClose={() => setUnloadOpen(false)}
        pallet={data ?? null}
        locationCode={data?.location ?? null}
        onUnloaded={() => refresh()}
      />
    </>
  );
}
