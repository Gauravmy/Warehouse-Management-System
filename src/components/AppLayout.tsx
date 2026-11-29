import { AppShell, Avatar, Badge, Box, Burger, Button, Group, NavLink, Stack, Text, Tooltip } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconBuildingWarehouse,
  IconChartAreaLine,
  IconGauge,
  IconLogout,
  IconTruckDelivery,
  IconUsers,
} from "@tabler/icons-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import type { Permissions } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { roleColor, roleLabel } from "../lib/format";
import { BrandMark } from "./BrandMark";

interface NavItem {
  to: string;
  label: string;
  icon: typeof IconGauge;
  permission?: keyof Permissions;
}

const NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: IconGauge },
  { to: "/warehouse", label: "Warehouse map", icon: IconBuildingWarehouse },
  { to: "/shuttle", label: "Shuttle", icon: IconTruckDelivery, permission: "view_shuttle" },
  { to: "/auditor", label: "Auditor dashboard", icon: IconChartAreaLine, permission: "view_auditor_dashboard" },
  { to: "/users", label: "User management", icon: IconUsers, permission: "manage_users" },
];

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure();
  const { user, can, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;
  const items = NAV.filter((item) => !item.permission || can(item.permission));

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 250, breakpoint: "sm", collapsed: { mobile: !opened } }}
      padding={{ base: "sm", sm: "lg" }}
    >
      <AppShell.Header bg="steel.8" c="white" style={{ borderBottom: "1px solid #334155" }}>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" color="white" aria-label="Toggle navigation" />
            <BrandMark compact />
          </Group>
          <Group gap="sm" wrap="nowrap">
            <Group gap={8} wrap="nowrap" visibleFrom="xs">
              <Avatar size={30} radius="xl" color={roleColor[user.role]} variant="filled">
                {user.username.slice(0, 2).toUpperCase()}
              </Avatar>
              <Box>
                <Text size="sm" fw={600} lh={1.1} data-testid="current-username">
                  {user.username}
                </Text>
              </Box>
            </Group>
            <Badge color={roleColor[user.role]} variant="filled" data-testid="current-role" style={{ flexShrink: 0, overflow: "visible" }}>
              {roleLabel[user.role]}
            </Badge>
            <Tooltip label="Sign out">
              <Button
                variant="subtle"
                color="gray.0"
                size="compact-sm"
                leftSection={<IconLogout size={16} />}
                onClick={handleLogout}
                aria-label="Sign out"
              >
                <Box component="span" visibleFrom="sm">
                  Sign out
                </Box>
              </Button>
            </Tooltip>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm" bg="white">
        <Stack gap={4} component="nav" aria-label="Main navigation">
          {items.map((item) => (
            <NavLink
              key={item.to}
              component={Link}
              to={item.to}
              label={item.label}
              leftSection={<item.icon size={18} stroke={1.8} />}
              active={location.pathname.startsWith(item.to)}
              onClick={close}
              styles={{ root: { borderRadius: 8 }, label: { fontWeight: 600 } }}
            />
          ))}
        </Stack>
        <Box mt="auto" pt="md">
          <Text size="xs" c="dimmed">
            Signed in as <b>{user.username}</b> ({roleLabel[user.role]}).
          </Text>
          <Text size="xs" c="dimmed">
            Live data refreshes every few seconds.
          </Text>
        </Box>
      </AppShell.Navbar>

      <AppShell.Main>
        <Box maw={1280} mx="auto">
          <Outlet />
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}
