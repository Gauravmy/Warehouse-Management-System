import { Alert, Button, Group, Modal, NativeSelect, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle, IconArrowRight } from "@tabler/icons-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "../api/client";
import type { Location, Pallet } from "../api/types";
import { rules } from "../lib/format";

interface Props {
  opened: boolean;
  onClose: () => void;
  locations: Location[];
  initialLocation?: string | null;
  onLoaded: (pallet: Pallet) => void;
}

type Field = "pallet_number" | "barcode" | "product_name" | "quantity" | "location";
const EMPTY = { pallet_number: "", barcode: "", product_name: "", quantity: "", location: "" };

function validate(values: typeof EMPTY, freeCodes: Set<string>): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  const pn = values.pallet_number.trim();
  if (!pn) errors.pallet_number = "Pallet number is required.";
  else if (!rules.palletNumber.test(pn)) errors.pallet_number = "Use 1-32 letters, digits, '.', '_' or '-'.";

  const bc = values.barcode.trim();
  if (!bc) errors.barcode = "Barcode is required.";
  else if (!rules.barcode.test(bc)) errors.barcode = "Barcode must be 6-32 letters, digits or '-' (no spaces).";

  if (!values.product_name.trim()) errors.product_name = "Product name is required.";

  const q = values.quantity.trim();
  if (!q) errors.quantity = "Quantity is required.";
  else if (!/^\d+$/.test(q)) errors.quantity = "Quantity must be a whole number.";
  else if (Number(q) < 1) errors.quantity = "Quantity must be at least 1.";
  else if (Number(q) > rules.maxQuantity) errors.quantity = `Quantity cannot exceed ${rules.maxQuantity}.`;

  if (!values.location) errors.location = "Choose a destination location.";
  else if (!freeCodes.has(values.location)) errors.location = `Location ${values.location} is not free.`;
  return errors;
}

export function LoadPalletModal({ opened, onClose, locations, initialLocation, onLoaded }: Props) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const free = locations.filter((l) => l.state === "FREE");
  const freeCodes = new Set(free.map((l) => l.code));

  useEffect(() => {
    if (opened) {
      setValues({ ...EMPTY, location: initialLocation && freeCodes.has(initialLocation) ? initialLocation : "" });
      setErrors({});
      setFormError(null);
    }
    // only when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, initialLocation]);

  const set = (field: Field) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const found = validate(values, freeCodes);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const pallet = await api.loadPallet({
        pallet_number: values.pallet_number.trim(),
        barcode: values.barcode.trim(),
        product_name: values.product_name.trim(),
        quantity: Number(values.quantity),
        location: values.location,
      });
      notifications.show({
        color: "green",
        title: "Pallet loaded",
        message: `${pallet.pallet_number} palletised at A1 and stored in ${pallet.location}.`,
      });
      onLoaded(pallet);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldErrors: Partial<Record<Field, string>> = {};
        for (const [k, msgs] of Object.entries(err.fields)) {
          if (k in EMPTY) fieldErrors[k as Field] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        }
        setErrors(fieldErrors);
        setFormError(err.message);
      } else {
        setFormError("Unexpected error. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Load pallet</Text>} size="lg" centered>
      <form onSubmit={submit} noValidate aria-label="Load pallet form">
        <Stack gap="md">
          <Group gap={8} wrap="nowrap">
            <Text size="sm" c="dimmed">
              The pallet is built at the <b>A1 transfer point</b> and the shuttle immediately moves it
            </Text>
            <IconArrowRight size={16} />
            <Text size="sm" c="dimmed">
              to the chosen storage location.
            </Text>
          </Group>

          {formError && (
            <Alert color="red" icon={<IconAlertTriangle size={18} />} role="alert" data-testid="load-error">
              {formError}
            </Alert>
          )}

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput
              label="Pallet number"
              placeholder="e.g. PAL-1001"
              required
              value={values.pallet_number}
              onChange={(e) => set("pallet_number")(e.currentTarget.value)}
              error={errors.pallet_number}
              maxLength={32}
              data-autofocus
            />
            <TextInput
              label="Barcode"
              placeholder="e.g. 4006381333931"
              required
              value={values.barcode}
              onChange={(e) => set("barcode")(e.currentTarget.value)}
              error={errors.barcode}
              maxLength={32}
            />
          </SimpleGrid>
          <TextInput
            label="Product name"
            placeholder="e.g. Steel bolts M8"
            required
            value={values.product_name}
            onChange={(e) => set("product_name")(e.currentTarget.value)}
            error={errors.product_name}
            maxLength={120}
          />
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput
              label="Quantity"
              placeholder="1 - 100000"
              required
              inputMode="numeric"
              value={values.quantity}
              onChange={(e) => set("quantity")(e.currentTarget.value)}
              error={errors.quantity}
            />
            <NativeSelect
              label="Destination location"
              required
              value={values.location}
              onChange={(e) => set("location")(e.currentTarget.value)}
              error={errors.location}
              data={[
                { value: "", label: free.length ? "Select a free location…" : "No free locations" },
                ...free.map((l) => ({ value: l.code, label: `${l.code} (free)` })),
                // Keep a chosen location visible if another session takes it while the dialog is open.
                ...(values.location && !freeCodes.has(values.location)
                  ? [{ value: values.location, label: `${values.location} (no longer free)` }]
                  : []),
              ]}
            />
          </SimpleGrid>

          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} disabled={!free.length}>
              Load pallet
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
