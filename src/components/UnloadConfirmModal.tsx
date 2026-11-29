import { Alert, Button, Group, Modal, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { ApiError, api } from "../api/client";
import type { Pallet } from "../api/types";
import { PalletFacts } from "./PalletFacts";

interface Props {
  opened: boolean;
  onClose: () => void;
  pallet: Pallet | null;
  locationCode: string | null;
  onUnloaded: (pallet: Pallet) => void;
}

export function UnloadConfirmModal({ opened, onClose, pallet, locationCode, onUnloaded }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (opened) setError(null);
  }, [opened]);

  const confirm = async () => {
    if (!pallet || !locationCode) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await api.unloadLocation(locationCode, pallet.pallet_number);
      notifications.show({
        color: "green",
        title: "Pallet unloaded",
        message: `${result.pallet_number} returned from ${locationCode} to A1 and removed from stock.`,
      });
      onUnloaded(result);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unexpected error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Confirm unloading</Text>} centered>
      {pallet && (
        <Stack gap="md">
          <Text size="sm">
            The shuttle will retrieve pallet <b>{pallet.pallet_number}</b> from <b>{locationCode}</b> and bring it back to the
            <b> A1 transfer point</b>. The pallet leaves warehouse stock and {locationCode} becomes free.
          </Text>
          <PalletFacts pallet={pallet} compact />
          {error && (
            <Alert color="red" icon={<IconAlertTriangle size={18} />} role="alert" data-testid="unload-error">
              {error}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button color="red" onClick={confirm} loading={submitting}>
              Confirm unload
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
