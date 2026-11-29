import { Alert, Box, Button, Center, Paper, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconAlertTriangle, IconLock } from "@tabler/icons-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { BrandMark } from "../components/BrandMark";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;
  if (user) return <Navigate to={from && from !== "/login" ? from : "/dashboard"} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(username.trim(), password);
      navigate(from && from !== "/login" ? from : "/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box className="wms-login-bg">
      <Center mih="100vh" p="md">
        <Stack w="100%" maw={420} gap="lg">
          <Box c="white">
            <BrandMark size="lg" />
          </Box>
          <Paper p="xl" radius="lg" shadow="xl" withBorder>
            <form onSubmit={submit} noValidate aria-label="Sign in form">
              <Stack gap="md">
                <div>
                  <Title order={2}>Sign in</Title>
                  <Text size="sm" c="dimmed">
                    Use the account issued by your warehouse administrator.
                  </Text>
                </div>
                {error && (
                  <Alert color="red" icon={<IconAlertTriangle size={18} />} role="alert" data-testid="login-error">
                    {error}
                  </Alert>
                )}
                <TextInput
                  label="Username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.currentTarget.value)}
                  required
                  autoFocus
                />
                <PasswordInput
                  label="Password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                  required
                />
                <Button type="submit" loading={submitting} leftSection={<IconLock size={16} />} fullWidth size="md">
                  Sign in
                </Button>
              </Stack>
            </form>
          </Paper>
          <Text size="xs" c="gray.5" ta="center">
            Roles: Admin · Auditor (read-only) · Technician
          </Text>
        </Stack>
      </Center>
    </Box>
  );
}
