import { useState } from 'react'
import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Container,
  Group,
  MultiSelect,
  Paper,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { IconBan, IconCalendar, IconCheck, IconInbox, IconTrash, IconX } from '@tabler/icons-react'
import {
  createBlocks,
  deleteBlock,
  getBlocks,
  getBookings,
  getEquipment,
  getRooms,
  reviewBooking,
} from '../api.js'
import {
  BOOKING_STATUSES,
  bookingTypeLabel,
  formatDay,
  formatTime,
  toDateParam,
} from '../schedule.js'
import { useApi } from '../useApi.js'

function useNames() {
  const { data: rooms } = useApi(getRooms, [])
  const { data: equipment } = useApi(getEquipment, [])
  return {
    rooms: rooms || [],
    roomName: (id) => rooms?.find((room) => room.id === id)?.name || 'Кімната ' + id,
    equipmentName: (id) => equipment?.find((item) => item.id === id)?.name || 'Апаратура ' + id,
  }
}

function ListState({ error, loading, empty, emptyText, children }) {
  if (error) {
    return (
      <Alert color="red" variant="light">
        {error.message}
      </Alert>
    )
  }
  if (loading) return [1, 2].map((key) => <Skeleton key={key} h={100} />)
  if (empty) return <Text c="dimmed">{emptyText}</Text>
  return children
}

function BookingCard({ booking, names, onReview }) {
  const status = BOOKING_STATUSES[booking.status] || { label: booking.status, color: 'gray' }
  const { user } = booking
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)

  async function review(confirm) {
    setBusy(confirm ? 'confirm' : 'reject')
    setError(null)
    try {
      await reviewBooking(booking.id, confirm)
      onReview()
    } catch (err) {
      setError(err.message)
      setBusy(null)
    }
  }

  return (
    <Paper withBorder p="md">
      <Group justify="space-between" align="flex-start" gap="sm">
        <Stack gap={4} style={{ minWidth: 0 }}>
          <Text fw={700}>{names.roomName(booking.room_id)}</Text>
          <Text fz="sm">
            {formatDay(booking.start_time)}, {formatTime(booking.start_time)} – {formatTime(booking.end_time)}
          </Text>
          <Text fz="sm" c="dimmed">
            {bookingTypeLabel(booking.type)}
            {booking.equipment.length > 0 &&
              ' · ' +
                booking.equipment
                  .map((item) => names.equipmentName(item.equipment_id) + ' × ' + item.quantity)
                  .join(', ')}
          </Text>
          {booking.comment && (
            <Text fz="sm" c="dimmed" fs="italic">
              «{booking.comment}»
            </Text>
          )}
          <Text fz="sm" mt={4}>
            {user.full_name} · <Anchor href={'mailto:' + user.email}>{user.email}</Anchor>
            {user.phone && (
              <>
                {' · '}
                <Anchor href={'tel:' + user.phone}>{user.phone}</Anchor>
              </>
            )}
          </Text>
        </Stack>
        <Stack gap={6} align="flex-end">
          <Badge color={status.color} variant="light">
            {status.label}
          </Badge>
          {booking.late_cancel && (
            <Badge color="red" variant="outline" size="sm">
              Пізнє скасування
            </Badge>
          )}
          {booking.status === 'pending' && onReview && (
            <Group gap="xs">
              <Button
                size="xs"
                color="teal"
                leftSection={<IconCheck size={14} />}
                loading={busy === 'confirm'}
                disabled={Boolean(busy)}
                onClick={() => review(true)}
              >
                Підтвердити
              </Button>
              <Button
                size="xs"
                variant="default"
                leftSection={<IconX size={14} />}
                loading={busy === 'reject'}
                disabled={Boolean(busy)}
                onClick={() => review(false)}
              >
                Відхилити
              </Button>
            </Group>
          )}
        </Stack>
      </Group>
      {error && (
        <Text c="red.4" fz="sm" mt="xs">
          {error}
        </Text>
      )}
    </Paper>
  )
}

function Inbox({ names }) {
  const [reloadKey, setReloadKey] = useState(0)
  const { data, error, loading } = useApi((signal) => getBookings({ status: 'pending' }, signal), [reloadKey])

  return (
    <Stack>
      <ListState error={error} loading={loading} empty={!data?.length} emptyText="Нових заявок немає.">
        {data?.map((booking) => (
          <BookingCard
            key={booking.id}
            booking={booking}
            names={names}
            onReview={() => setReloadKey((key) => key + 1)}
          />
        ))}
      </ListState>
    </Stack>
  )
}

function Calendar({ names }) {
  const [date, setDate] = useState(() => toDateParam(new Date()))
  const [roomId, setRoomId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const params = { date, room_id: roomId }
  const bookings = useApi((signal) => getBookings(params, signal), [date, roomId, reloadKey])
  const blocks = useApi((signal) => getBlocks(params, signal), [date, roomId])

  return (
    <Stack>
      <Group grow preventGrowOverflow={false} wrap="wrap">
        <TextInput type="date" label="Дата" value={date} onChange={(event) => setDate(event.currentTarget.value)} />
        <Select
          label="Кімната"
          placeholder="Усі кімнати"
          clearable
          data={names.rooms.map((room) => ({ value: String(room.id), label: room.name }))}
          value={roomId}
          onChange={setRoomId}
        />
      </Group>

      {blocks.data?.map((block) => (
        <Alert key={block.id} color="orange" variant="light" icon={<IconBan size={18} />}>
          {names.roomName(block.room_id)}: заблоковано {formatTime(block.start_time)} – {formatTime(block.end_time)}
          {block.reason && ' · ' + block.reason}
        </Alert>
      ))}

      {date && (
        <ListState
          error={bookings.error}
          loading={bookings.loading}
          empty={!bookings.data?.length}
          emptyText="На цей день бронювань немає."
        >
          {bookings.data?.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              names={names}
              onReview={() => setReloadKey((key) => key + 1)}
            />
          ))}
        </ListState>
      )}
    </Stack>
  )
}

// datetime-local віддає час без зони — трактуємо його як час браузера (для КУТ це Київ)
function toIso(value) {
  return new Date(value).toISOString()
}

function Blocks({ names }) {
  const [reloadKey, setReloadKey] = useState(0)
  const [form, setForm] = useState({ rooms: [], start: '', end: '', reason: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const { data, error: loadError, loading } = useApi((signal) => getBlocks({}, signal), [reloadKey])
  const now = new Date()
  const upcoming = (data || []).filter((block) => new Date(block.end_time) > now)

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await createBlocks({
        room_ids: form.rooms.length ? form.rooms.map(Number) : null,
        start_time: toIso(form.start),
        end_time: toIso(form.end),
        reason: form.reason || null,
      })
      setForm({ rooms: [], start: '', end: '', reason: '' })
      setReloadKey((key) => key + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(id) {
    try {
      await deleteBlock(id)
      setReloadKey((key) => key + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Stack gap="xl">
      <Paper withBorder p="md" component="form" onSubmit={submit}>
        <Stack>
          <Text fw={700}>Заблокувати слоти</Text>
          <MultiSelect
            label="Кімнати"
            placeholder="Усі кімнати (напр. відключення світла)"
            clearable
            data={names.rooms.map((room) => ({ value: String(room.id), label: room.name }))}
            value={form.rooms}
            onChange={(value) => set('rooms', value)}
          />
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput
              type="datetime-local"
              label="Початок"
              required
              step={1800}
              value={form.start}
              onChange={(event) => set('start', event.currentTarget.value)}
            />
            <TextInput
              type="datetime-local"
              label="Кінець"
              required
              step={1800}
              value={form.end}
              onChange={(event) => set('end', event.currentTarget.value)}
            />
          </SimpleGrid>
          <TextInput
            label="Причина"
            placeholder="Планове відключення світла"
            maxLength={255}
            value={form.reason}
            onChange={(event) => set('reason', event.currentTarget.value)}
          />
          {error && (
            <Text c="red.4" fz="sm">
              {error}
            </Text>
          )}
          <Group justify="flex-end">
            <Button type="submit" loading={saving} leftSection={<IconBan size={16} />}>
              Заблокувати
            </Button>
          </Group>
        </Stack>
      </Paper>

      <Stack gap="sm">
        <Text fw={700} tt="uppercase" fz="sm" c="dimmed">
          Активні блокування
        </Text>
        <ListState error={loadError} loading={loading} empty={!upcoming.length} emptyText="Блокувань немає.">
          {upcoming.map((block) => (
            <Paper key={block.id} withBorder p="sm">
              <Group justify="space-between" wrap="nowrap">
                <div>
                  <Text fw={600} fz="sm">
                    {names.roomName(block.room_id)}
                  </Text>
                  <Text fz="sm" c="dimmed">
                    {formatDay(block.start_time)}, {formatTime(block.start_time)} – {formatDay(block.end_time)},{' '}
                    {formatTime(block.end_time)}
                    {block.reason && ' · ' + block.reason}
                  </Text>
                </div>
                <ActionIcon variant="subtle" color="red" aria-label="Зняти блокування" onClick={() => remove(block.id)}>
                  <IconTrash size={18} />
                </ActionIcon>
              </Group>
            </Paper>
          ))}
        </ListState>
      </Stack>
    </Stack>
  )
}

export default function ManagerPage() {
  const names = useNames()

  return (
    <Container size="md" py={48}>
      <Title order={1} fz={{ base: 28, md: 36 }} mb="xl">
        Кабінет менеджера
      </Title>
      <Tabs defaultValue="inbox" keepMounted={false}>
        <Tabs.List mb="lg">
          <Tabs.Tab value="inbox" leftSection={<IconInbox size={16} />}>
            Заявки
          </Tabs.Tab>
          <Tabs.Tab value="calendar" leftSection={<IconCalendar size={16} />}>
            Календар
          </Tabs.Tab>
          <Tabs.Tab value="blocks" leftSection={<IconBan size={16} />}>
            Блокування
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="inbox">
          <Inbox names={names} />
        </Tabs.Panel>
        <Tabs.Panel value="calendar">
          <Calendar names={names} />
        </Tabs.Panel>
        <Tabs.Panel value="blocks">
          <Blocks names={names} />
        </Tabs.Panel>
      </Tabs>
    </Container>
  )
}
