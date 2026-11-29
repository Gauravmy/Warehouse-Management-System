import { Button, Center, Stack, Text, Title } from "@mantine/core";
import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <Center mih="60vh">
      <Stack align="center" gap="sm">
        <Title order={2}>Page not found</Title>
        <Text c="dimmed">The page you requested does not exist.</Text>
        <Button component={Link} to="/dashboard">
          Go to dashboard
        </Button>
      </Stack>
    </Center>
  );
}
