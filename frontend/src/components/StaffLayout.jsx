import { AppShell, Badge, Button, Center, Container, Group, Image, Loader, Paper, Text, Title } from '@mantine/core'
import { IconInbox, IconLogout, IconSettings } from '@tabler/icons-react'
import { Link, useLocation } from 'react-router-dom'
import logo from '../assets/logo.png'
import { hasRole } from '../roles.js'
import LoginForm from './LoginForm.jsx'

// Окремий застосунок для персоналу (менеджер, суперадмін) — без публічних розділів сайту.
// Згодом переїде на окремий субдомен.
const SECTIONS = [
  { to: '/manager', label: 'Менеджер', role: 'manager', icon: IconInbox },
  { to: '/admin', label: 'Адмінка', role: 'superadmin', icon: IconSettings },
]

function Gate({ user, authLoading, role, onLogin, onLogout, children }) {
  const { pathname } = useLocation()

  if (authLoading) {
    return (
      <Center py={120}>
        <Loader />
      </Center>
    )
  }
  if (!user) {
    return (
      <Center px="md" py={80}>
        <Paper withBorder w="100%" maw={420} p={{ base: 24, sm: 40 }}>
          <Title order={1} fz={26} mb="xl">
            Вхід для персоналу
          </Title>
          <LoginForm onLogin={onLogin} redirectTo={pathname} />
        </Paper>
      </Center>
    )
  }
  // Справжній захист — на бекенді (401/403), тут лише щоб не показувати порожній кабінет
  if (!hasRole(user, role)) {
    return (
      <Center py={120} px="md" style={{ flexDirection: 'column', gap: 16 }}>
        <Title order={2}>Немає доступу</Title>
        <Text c="dimmed" ta="center">
          Ваша роль не має доступу до цього розділу.
        </Text>
        <Button variant="default" leftSection={<IconLogout size={16} />} onClick={onLogout}>
          Увійти під іншим акаунтом
        </Button>
      </Center>
    )
  }
  return children
}

export default function StaffLayout({ user, authLoading, role, onLogin, onLogout, children }) {
  const { pathname } = useLocation()

  return (
    <AppShell header={{ height: 64 }}>
      <AppShell.Header bg="dark.8" style={{ borderBottom: '1px solid var(--mantine-color-dark-5)' }}>
        <Container size="lg" h="100%">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap">
              <Image src={logo} alt="" w={32} h={32} fit="contain" />
              <Text ff="heading" fw={900} fz="lg">
                КУТ
              </Text>
              <Badge variant="light" visibleFrom="xs">
                Персонал
              </Badge>
            </Group>

            {user && (
              <Group gap={4} wrap="nowrap">
                {SECTIONS.filter((section) => hasRole(user, section.role)).map((section) => {
                  const active = pathname.startsWith(section.to)
                  return (
                    <Button
                      key={section.to}
                      component={Link}
                      to={section.to}
                      variant={active ? 'light' : 'subtle'}
                      color={active ? 'kut' : 'gray'}
                      leftSection={<section.icon size={16} />}
                      px="sm"
                    >
                      {section.label}
                    </Button>
                  )
                })}
                <Text fz="sm" c="dimmed" mx="sm" maw={160} truncate visibleFrom="sm">
                  {user.full_name}
                </Text>
                <Button variant="subtle" color="gray" px="sm" onClick={onLogout} aria-label="Вийти">
                  <IconLogout size={18} />
                </Button>
              </Group>
            )}
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main>
        <Gate user={user} authLoading={authLoading} role={role} onLogin={onLogin} onLogout={onLogout}>
          {children}
        </Gate>
      </AppShell.Main>
    </AppShell>
  )
}
