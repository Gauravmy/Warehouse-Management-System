import { Button, Center, Paper, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import { IconLock } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { roleLabel } from "../lib/format";

export function UnauthorizedPage() {
  const { user } = useAuth();
  return (
    <Center mih="60vh">
      <Paper withBorder p="xl" radius="lg" maw={460}>
        <Stack align="center" gap="sm" ta="center">
          <ThemeIcon size={56} radius="xl" color="red" variant="light">
            <IconLock size={30} />
          </ThemeIcon>
          <Title order={2}>Access denied</Title>
          <Text c="dimmed">
            Your role{user ? ` (${roleLabel[user.role]})` : ""} does not have permission to open this page. Ask an
            administrator if you need access.
          </Text>
          <Button component={Link} to="/dashboard" mt="sm">
            Back to dashboard
          </Button>
        </Stack>
      </Paper>
    </Center>
  );
}
