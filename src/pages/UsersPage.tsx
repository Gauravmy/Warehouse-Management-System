import {
  Alert,
  Badge,
  Button,
  Group,
  Modal,
  NativeSelect,
  Paper,
  PasswordInput,
  ScrollArea,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  TextInput,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconKey, IconUserPlus } from "@tabler/icons-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "../api/client";
import type { Role, User } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/PageHeader";
import { formatDateTime, passwordError, roleLabel } from "../lib/format";

const ROLE_OPTIONS = (["ADMIN", "AUDITOR", "TECHNICIAN"] as Role[]).map((r) => ({ value: r, label: roleLabel[r] }));

export function UsersPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [passwordFor, setPasswordFor] = useState<User | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<User | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setUsers(await api.users());
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load users.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changeRole = async (u: User, role: Role) => {
    setBusyId(u.id);
    try {
      await api.updateUser(u.id, { role });
      notifications.show({ color: "green", title: "Role updated", message: `${u.username} is now ${roleLabel[role]}.` });
      await load();
    } catch (e) {
      notifications.show({ color: "red", title: "Could not change role", message: e instanceof ApiError ? e.message : "Error" });
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (u: User) => {
    setBusyId(u.id);
    try {
      await api.updateUser(u.id, { is_active: !u.is_active });
      notifications.show({
        color: "green",
        title: u.is_active ? "User deactivated" : "User reactivated",
        message: `${u.username} ${u.is_active ? "can no longer sign in" : "can sign in again"}.`,
      });
      setConfirmToggle(null);
      await load();
    } catch (e) {
      notifications.show({ color: "red", title: "Action failed", message: e instanceof ApiError ? e.message : "Error" });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="User management"
        subtitle="Create accounts, assign roles, reset passwords and deactivate users"
        actions={
          <Button leftSection={<IconUserPlus size={16} />} onClick={() => setCreateOpen(true)}>
            Create user
          </Button>
        }
      />
      {error && (
        <Alert color="red" mb="md" role="alert">
          {error}
        </Alert>
      )}
      {!users && !error && <Skeleton h={300} />}
      {users && (
        <Paper withBorder radius="md" p="md">
          <ScrollArea>
            <Table striped highlightOnHover miw={820} data-testid="users-table" verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Username</Table.Th>
                  <Table.Th>Name</Table.Th>
                  <Table.Th>Role</Table.Th>
                  <Table.Th>Status</Table.Th>
                  <Table.Th>Last login</Table.Th>
                  <Table.Th ta="right">Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {users.map((u) => {
                  const self = u.id === me?.id;
                  return (
                    <Table.Tr key={u.id} data-testid={`user-row-${u.username}`}>
                      <Table.Td>
                        <Text fw={600} size="sm">
                          {u.username}
                          {self && (
                            <Badge ml={6} size="xs" variant="outline">
                              you
                            </Badge>
                          )}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {u.email || "no email"}
                        </Text>
                      </Table.Td>
                      <Table.Td>{[u.first_name, u.last_name].filter(Boolean).join(" ") || "—"}</Table.Td>
                      <Table.Td>
                        <NativeSelect
                          size="xs"
                          w={140}
                          aria-label={`Role for ${u.username}`}
                          value={u.role}
                          disabled={self || busyId === u.id}
                          onChange={(e) => changeRole(u, e.currentTarget.value as Role)}
                          data={ROLE_OPTIONS}
                        />
                      </Table.Td>
                      <Table.Td>
                        <Badge color={u.is_active ? "green" : "gray"} variant="light">
                          {u.is_active ? "Active" : "Deactivated"}
                        </Badge>
                      </Table.Td>
                      <Table.Td>{formatDateTime(u.last_login)}</Table.Td>
                      <Table.Td>
                        <Group gap="xs" justify="flex-end" wrap="nowrap">
                          <Button
                            size="xs"
                            variant="default"
                            leftSection={<IconKey size={14} />}
                            onClick={() => setPasswordFor(u)}
                            aria-label={`Set password for ${u.username}`}
                          >
                            Set password
                          </Button>
                          <Button
                            size="xs"
                            color={u.is_active ? "red" : "green"}
                            variant="light"
                            disabled={self}
                            loading={busyId === u.id}
                            onClick={() => setConfirmToggle(u)}
                            aria-label={`${u.is_active ? "Deactivate" : "Activate"} ${u.username}`}
                          >
                            {u.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </Paper>
      )}

      <CreateUserModal opened={createOpen} onClose={() => setCreateOpen(false)} onCreated={load} />
      <SetPasswordModal user={passwordFor} onClose={() => setPasswordFor(null)} />
      <Modal
        opened={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        title={<Text fw={700}>{confirmToggle?.is_active ? "Deactivate user" : "Activate user"}</Text>}
        centered
      >
        {confirmToggle && (
          <Stack>
            <Text size="sm">
              {confirmToggle.is_active
                ? `${confirmToggle.username} will be signed out immediately and will not be able to sign in. Their stock history is kept.`
                : `${confirmToggle.username} will be able to sign in again with their current password.`}
            </Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setConfirmToggle(null)}>
                Cancel
              </Button>
              <Button
                color={confirmToggle.is_active ? "red" : "green"}
                loading={busyId === confirmToggle.id}
                onClick={() => toggleActive(confirmToggle)}
              >
                {confirmToggle.is_active ? "Deactivate" : "Activate"}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}

function CreateUserModal({ opened, onClose, onCreated }: { opened: boolean; onClose: () => void; onCreated: () => void }) {
  const empty = { username: "", first_name: "", last_name: "", email: "", role: "TECHNICIAN" as Role, password: "" };
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (opened) {
      setValues(empty);
      setErrors({});
      setFormError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const set = (k: keyof typeof empty) => (v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!values.username.trim()) found.username = "Username is required.";
    else if (!/^[\w.@+-]{1,150}$/.test(values.username.trim())) found.username = "Letters, digits and @ . + - _ only.";
    const pwError = passwordError(values.password);
    if (pwError) found.password = pwError;
    if (values.email && !/^\S+@\S+\.\S+$/.test(values.email)) found.email = "Enter a valid email.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setFormError(null);
    try {
      const created = await api.createUser({ ...values, username: values.username.trim() });
      notifications.show({ color: "green", title: "User created", message: `${created.username} (${roleLabel[created.role]})` });
      onCreated();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        const fe: Record<string, string> = {};
        for (const [k, msgs] of Object.entries(err.fields)) fe[k] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        setErrors(fe);
        setFormError(err.message);
      } else setFormError("Could not create user.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Create user</Text>} centered size="lg">
      <form onSubmit={submit} noValidate aria-label="Create user form">
        <Stack>
          {formError && (
            <Alert color="red" role="alert">
              {formError}
            </Alert>
          )}
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput label="Username" required value={values.username} onChange={(e) => set("username")(e.currentTarget.value)} error={errors.username} data-autofocus />
            <NativeSelect label="Role" required value={values.role} onChange={(e) => set("role")(e.currentTarget.value)} data={ROLE_OPTIONS} error={errors.role} />
            <TextInput label="First name" value={values.first_name} onChange={(e) => set("first_name")(e.currentTarget.value)} />
            <TextInput label="Last name" value={values.last_name} onChange={(e) => set("last_name")(e.currentTarget.value)} />
          </SimpleGrid>
          <TextInput label="Email" type="email" value={values.email} onChange={(e) => set("email")(e.currentTarget.value)} error={errors.email} />
          <PasswordInput
            label="Initial password"
            description="12-128 characters, no spaces; not purely numeric or a common password."
            required
            value={values.password}
            onChange={(e) => set("password")(e.currentTarget.value)}
            error={errors.password}
            autoComplete="new-password"
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create user
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

function SetPasswordModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPassword("");
    setError(null);
  }, [user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const pwError = passwordError(password);
    if (pwError) {
      setError(pwError);
      return;
    }
    setSaving(true);
    try {
      await api.setPassword(user.id, password);
      notifications.show({ color: "green", title: "Password updated", message: `${user.username} must sign in with the new password.` });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? (Object.values(err.fields)[0]?.[0] ?? err.message) : "Could not set password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal opened={Boolean(user)} onClose={onClose} title={<Text fw={700}>Set password for {user?.username}</Text>} centered>
      <form onSubmit={submit} noValidate aria-label="Set password form">
        <Stack>
          <PasswordInput
            label="New password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.currentTarget.value);
              setError(null);
            }}
            error={error}
            autoComplete="new-password"
            data-autofocus
          />
          <Text size="xs" c="dimmed">
            12-128 characters, no spaces. Existing sessions of this user are signed out.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save password
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
