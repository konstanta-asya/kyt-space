import { useState } from 'react'
import { Alert, Badge, Button, Container, Group, Modal, Paper, Skeleton, Stack, Text, Title } from '@mantine/core'
import { IconCalendarPlus } from '@tabler/icons-react'
import { Link, Navigate } from 'react-router-dom'
import { cancelBooking, getEquipment, getMyBookings, getRooms, getToken } from '../api.js'
import { BOOKING_TYPES, bookingErrorMessage, capitalize, formatTime } from '../schedule.js'
import { useApi } from '../useApi.js'

const STATUSES = {
  holding: { label: 'Оформлюється', color: 'gray' },
  pending: { label: 'Очікує підтвердження', color: 'yellow' },
  confirmed: { label: 'Підтверджено', color: 'teal' },
  cancelled: { label: 'Скасовано', color: 'gray' },
  rejected: { label: 'Відхилено', color: 'red' },
}
const ACTIVE = ['holding', 'pending', 'confirmed']
const DAY_MS = 24 * 60 * 60 * 1000

function formatDay(iso) {
  return capitalize(
    new Date(iso).toLocaleDateString('uk-UA', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'Europe/Kyiv',
    }),
  )
}

function BookingCard({ booking, roomName, equipmentName, onCancel }) {
  const status = STATUSES[booking.status] || { label: booking.status, color: 'gray' }
  const canCancel = ACTIVE.includes(booking.status) && new Date(booking.start_time) > new Date()
  const type = BOOKING_TYPES.find((item) => item.value === booking.type)?.label

  return (
    <Paper withBorder p="md" bg="dark.7">
      <Group justify="space-between" align="flex-start" gap="sm">
        <Stack gap={4}>
          <Text fw={700}>{roomName}</Text>
          <Text fz="sm">
            {formatDay(booking.start_time)}, {formatTime(booking.start_time)} – {formatTime(booking.end_time)}
          </Text>
          <Text fz="sm" c="dimmed">
            {type}
            {booking.equipment.length > 0 &&
              ' · ' +
                booking.equipment.map((item) => equipmentName(item.equipment_id) + ' × ' + item.quantity).join(', ')}
          </Text>
          {booking.comment && (
            <Text fz="sm" c="dimmed" fs="italic">
              «{booking.comment}»
            </Text>
          )}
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
          {canCancel && (
            <Button size="xs" variant="default" onClick={() => onCancel(booking)}>
              Скасувати
            </Button>
          )}
        </Stack>
      </Group>
    </Paper>
  )
}

function MyBookings() {
  const [reloadKey, setReloadKey] = useState(0)
  const [toCancel, setToCancel] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState(null)
  const { data, error, loading } = useApi(getMyBookings, [reloadKey])
  const { data: rooms } = useApi(getRooms, [])
  const { data: equipment } = useApi(getEquipment, [])

  const roomName = (id) => rooms?.find((room) => room.id === id)?.name || 'Кімната ' + id
  const equipmentName = (id) => equipment?.find((item) => item.id === id)?.name || 'Апаратура ' + id

  const now = new Date()
  const bookings = data || []
  // Найближчі — зверху; історія — від нових до старих (так віддає API)
  const upcoming = bookings
    .filter((booking) => ACTIVE.includes(booking.status) && new Date(booking.end_time) > now)
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
  const history = bookings.filter((booking) => !upcoming.includes(booking))
  const late = toCancel && new Date(toCancel.start_time) - now < DAY_MS && toCancel.status !== 'holding'

  async function confirmCancel() {
    setCancelling(true)
    setCancelError(null)
    try {
      await cancelBooking(toCancel.id)
      setToCancel(null)
      setReloadKey((key) => key + 1)
    } catch (err) {
      setCancelError(bookingErrorMessage(err))
    } finally {
      setCancelling(false)
    }
  }

  function renderList(list) {
    return list.map((booking) => (
      <BookingCard
        key={booking.id}
        booking={booking}
        roomName={roomName(booking.room_id)}
        equipmentName={equipmentName}
        onCancel={(item) => {
          setCancelError(null)
          setToCancel(item)
        }}
      />
    ))
  }

  return (
    <Container size="md" py={48}>
      <Group justify="space-between" mb="xl">
        <Title order={1} fz={{ base: 28, md: 36 }}>
          Мої бронювання
        </Title>
        <Button component={Link} to="/schedule" leftSection={<IconCalendarPlus size={18} />}>
          Забронювати
        </Button>
      </Group>

      {error ? (
        <Alert color="red" variant="light">
          {error.status === 401 ? (
            <>
              Сесія завершилась. <Link to="/login">Увійдіть знову</Link>.
            </>
          ) : (
            'Не вдалося завантажити бронювання. Спробуйте оновити сторінку.'
          )}
        </Alert>
      ) : loading ? (
        <Stack>
          {[1, 2].map((key) => (
            <Skeleton key={key} h={110} />
          ))}
        </Stack>
      ) : bookings.length === 0 ? (
        <Text c="dimmed">Бронювань ще немає. Оберіть вільний час у розкладі.</Text>
      ) : (
        <Stack gap="xl">
          <Stack gap="sm">
            <Text fw={700} tt="uppercase" fz="sm" c="dimmed">
              Найближчі
            </Text>
            {upcoming.length ? renderList(upcoming) : <Text c="dimmed">Немає запланованих бронювань.</Text>}
          </Stack>
          {history.length > 0 && (
            <Stack gap="sm">
              <Text fw={700} tt="uppercase" fz="sm" c="dimmed">
                Історія
              </Text>
              {renderList(history)}
            </Stack>
          )}
        </Stack>
      )}

      <Modal opened={Boolean(toCancel)} onClose={() => setToCancel(null)} title="Скасувати бронювання?" centered>
        {toCancel && (
          <Stack>
            <Text>
              {roomName(toCancel.room_id)}, {formatDay(toCancel.start_time)}, {formatTime(toCancel.start_time)} –{' '}
              {formatTime(toCancel.end_time)}
            </Text>
            {late && (
              <Alert color="red" variant="light">
                До початку менше 24 годин — скасування буде штрафним.
              </Alert>
            )}
            {cancelError && (
              <Text c="red.4" fz="sm">
                {cancelError}
              </Text>
            )}
            <Group justify="flex-end" gap="xs">
              <Button variant="default" onClick={() => setToCancel(null)}>
                Залишити
              </Button>
              <Button color="red" onClick={confirmCancel} loading={cancelling}>
                Скасувати бронювання
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Container>
  )
}

export default function MyBookingsPage() {
  return getToken() ? <MyBookings /> : <Navigate to="/login" state={{ from: '/bookings' }} replace />
}
