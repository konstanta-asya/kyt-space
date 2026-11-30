import {
  Avatar,
  Badge,
  Burger,
  Button,
  Container,
  Divider,
  Drawer,
  Group,
  Image,
  Menu,
  NavLink as MantineNavLink,
  Skeleton,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import {
  IconCalendarEvent,
  IconChevronDown,
  IconInbox,
  IconLogin2,
  IconLogout,
  IconSettings,
  IconUserPlus,
} from '@tabler/icons-react'
import { Link, useLocation } from 'react-router-dom'
import logo from '../assets/logo.png'
import { NAV_LINKS } from '../navigation.js'
import { hasRole, ROLE_LABELS } from '../roles.js'

// Кабінети за роллю — у меню користувача й мобільному меню
const CABINETS = [
  { to: '/manager', label: 'Кабінет менеджера', role: 'manager', icon: IconInbox },
  { to: '/admin', label: 'Адмінка', role: 'superadmin', icon: IconSettings },
]

function UserMenu({ user, onLogout }) {
  return (
    <Menu position="bottom-end" width={240} shadow="lg">
      <Menu.Target>
        <UnstyledButton aria-label="Меню користувача">
          <Group gap="xs">
            <Avatar name={user.full_name} color="kut" variant="filled" radius="xl" size={36} />
            <Text fz="sm" fw={600} maw={140} truncate>
              {user.full_name}
            </Text>
            <IconChevronDown size={16} />
          </Group>
        </UnstyledButton>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>
          <Text fz="sm" fw={600} c="bright" truncate>
            {user.full_name}
          </Text>
          <Text fz="xs" c="dimmed" truncate>
            {user.email}
          </Text>
          <Badge mt={8} size="sm" variant="light">
            {ROLE_LABELS[user.role] || user.role}
          </Badge>
        </Menu.Label>
        <Menu.Divider />
        <Menu.Item component={Link} to="/bookings" leftSection={<IconCalendarEvent size={16} />}>
          Мої бронювання
        </Menu.Item>
        {CABINETS.filter((item) => hasRole(user, item.role)).map((item) => (
          <Menu.Item key={item.to} component={Link} to={item.to} leftSection={<item.icon size={16} />}>
            {item.label}
          </Menu.Item>
        ))}
        <Menu.Item leftSection={<IconLogout size={16} />} color="kut.4" onClick={onLogout}>
          Вийти
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}

export default function SiteHeader({ user, authLoading, onLogout }) {
  const [opened, { toggle, close }] = useDisclosure(false)
  const { pathname } = useLocation()

  function isActive(to) {
    return to === '/' ? pathname === '/' : pathname.startsWith(to)
  }

  return (
    <Container size="xl" h="100%">
      <Group h="100%" justify="space-between" wrap="nowrap">
        <Group component={Link} to="/" gap="sm" aria-label="КУТ — головна" style={{ textDecoration: 'none' }}>
          <Image src={logo} alt="" w={36} h={36} fit="contain" />
          <Text ff="heading" fw={900} fz="xl" c="white">
            КУТ
          </Text>
        </Group>

        <Group gap={4} visibleFrom="md" component="nav" aria-label="Навігація">
          {NAV_LINKS.map((link) => {
            const active = isActive(link.to)
            return (
              <Button
                key={link.to}
                component={Link}
                to={link.to}
                variant={active ? 'light' : 'subtle'}
                color={active ? 'kut' : 'gray'}
                c={active ? undefined : 'gray.3'}
                fw={500}
              >
                {link.label}
              </Button>
            )
          })}
        </Group>

        <Group gap="sm" visibleFrom="md" wrap="nowrap">
          {authLoading ? (
            <Skeleton h={36} w={160} radius="xl" />
          ) : user ? (
            <UserMenu user={user} onLogout={onLogout} />
          ) : (
            <>
              <Button component={Link} to="/register" variant="subtle" color="gray" c="gray.3">
                Реєстрація
              </Button>
              <Button component={Link} to="/login" leftSection={<IconLogin2 size={18} />}>
                Увійти
              </Button>
            </>
          )}
        </Group>

        <Burger
          opened={opened}
          onClick={toggle}
          hiddenFrom="md"
          aria-label={opened ? 'Закрити меню' : 'Відкрити меню'}
        />
      </Group>

      <Drawer
        opened={opened}
        onClose={close}
        position="right"
        size="xs"
        title={
          <Text ff="heading" fw={900} fz="lg">
            КУТ
          </Text>
        }
        hiddenFrom="md"
        overlayProps={{ backgroundOpacity: 0.6, blur: 4 }}
      >
        <Stack gap={4} component="nav" aria-label="Мобільна навігація">
          {NAV_LINKS.map((link) => (
            <MantineNavLink
              key={link.to}
              component={Link}
              to={link.to}
              label={link.label}
              active={isActive(link.to)}
              onClick={close}
              variant="light"
              style={{ borderRadius: 'var(--mantine-radius-md)' }}
            />
          ))}
        </Stack>

        <Divider my="lg" />

        {authLoading ? null : user ? (
          <Stack gap="sm">
            <Group gap="sm">
              <Avatar name={user.full_name} color="kut" variant="filled" radius="xl" />
              <div style={{ minWidth: 0 }}>
                <Text fz="sm" fw={600} truncate>
                  {user.full_name}
                </Text>
                <Text fz="xs" c="dimmed" truncate>
                  {user.email}
                </Text>
              </div>
            </Group>
            <Button
              component={Link}
              to="/bookings"
              variant="default"
              leftSection={<IconCalendarEvent size={18} />}
              onClick={close}
            >
              Мої бронювання
            </Button>
            {CABINETS.filter((item) => hasRole(user, item.role)).map((item) => (
              <Button
                key={item.to}
                component={Link}
                to={item.to}
                variant="default"
                leftSection={<item.icon size={18} />}
                onClick={close}
              >
                {item.label}
              </Button>
            ))}
            <Button
              variant="default"
              leftSection={<IconLogout size={18} />}
              onClick={() => {
                onLogout()
                close()
              }}
            >
              Вийти
            </Button>
          </Stack>
        ) : (
          <Stack gap="sm">
            <Button component={Link} to="/login" onClick={close} leftSection={<IconLogin2 size={18} />}>
              Увійти
            </Button>
            <Button
              component={Link}
              to="/register"
              onClick={close}
              variant="default"
              leftSection={<IconUserPlus size={18} />}
            >
              Зареєструватися
            </Button>
          </Stack>
        )}
      </Drawer>
    </Container>
  )
}
