import { useState } from 'react'
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { IconArrowLeft, IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getSlots, getToken, holdBooking } from '../api.js'
import {
  bookingErrorMessage,
  capitalize,
  formatTime,
  getRoomColor,
  isBookingClosed,
  toDateParam,
} from '../schedule.js'
import { useApi } from '../useApi.js'
import BookingModal from './BookingModal.jsx'
import RoomImage from './RoomImage.jsx'

const STATUS_LABELS = { free: 'Вільно', busy: 'Зайнято', blocked: 'Заблоковано' }

function RoomColumn({ room, color, slots, labels, closed, selection, onSlotClick }) {
  const byLabel = Object.fromEntries(slots.map((slot, index) => [formatTime(slot.start_time), { ...slot, index }]))
  const isSelected = (index) =>
    selection?.roomId === room.id && index >= selection.startIndex && index <= selection.endIndex

  return (
    <Paper withBorder style={{ overflow: 'hidden', borderTop: `3px solid var(--mantine-color-${color}-6)` }}>
      <Group gap="sm" p="sm" wrap="nowrap" style={{ borderBottom: '1px solid var(--mantine-color-dark-5)' }}>
        <RoomImage room={room} alt="" w={44} h={44} radius="md" iconSize={20} />
        <Text fw={700} fz="sm" lh={1.3}>
          {room.name}
        </Text>
      </Group>

      <Stack gap={0}>
        {labels.map((label) => {
          const slot = byLabel[label]
          const status = slot?.status
          const selected = slot && isSelected(slot.index)
          const clickable = status === 'free' && !closed
          const taken = status === 'busy' || status === 'blocked'

          return (
            <UnstyledButton
              key={label}
              disabled={!clickable}
              onClick={() => onSlotClick(room, slots, slot.index)}
              aria-label={`${room.name}, ${label}: ${slot ? STATUS_LABELS[status] : 'Зачинено'}`}
              aria-pressed={selected || undefined}
              h={34}
              px="sm"
              bg={
                selected
                  ? `var(--mantine-color-${color}-filled)`
                  : taken
                    ? `var(--mantine-color-${status === 'blocked' ? 'red' : color}-light)`
                    : undefined
              }
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: clickable ? 'pointer' : 'default',
                borderBottom: '1px solid var(--mantine-color-dark-6)',
                borderLeft: taken
                  ? `3px solid var(--mantine-color-${status === 'blocked' ? 'red' : color}-6)`
                  : '3px solid transparent',
              }}
              className={clickable ? 'schedule-slot' : undefined}
            >
              <Text fz="xs" c={selected ? 'white' : slot ? 'dimmed' : 'dark.4'} ff="monospace">
                {label}
              </Text>
              {selected ? (
                <Text fz="xs" c="white" fw={600}>
                  Обрано
                </Text>
              ) : taken ? (
                <Badge size="xs" color={status === 'blocked' ? 'red' : color} variant="filled">
                  {STATUS_LABELS[status]}
                </Badge>
              ) : (
                <Text fz="xs" c={slot && !closed ? 'dark.2' : 'dark.4'}>
                  {slot ? 'Вільно' : 'Зачинено'}
                </Text>
              )}
            </UnstyledButton>
          )
        })}
      </Stack>
    </Paper>
  )
}

export default function ScheduleDay({ date, rooms, onBack, onDateChange }) {
  const navigate = useNavigate()
  const location = useLocation()
  const loginState = { state: { from: location.pathname + location.search } } // після входу — назад сюди
  const [selection, setSelection] = useState(null) // { roomId, startIndex, endIndex }
  const [reloadKey, setReloadKey] = useState(0)
  const [booking, setBooking] = useState(null) // hold з бекенду, поки відкрита форма заявки
  const [holding, setHolding] = useState(false)
  const [holdError, setHoldError] = useState(null)

  const dateParam = toDateParam(date)
  const closed = isBookingClosed(date)
  const { data, error, loading } = useApi(
    (signal) => Promise.all(rooms.map((room) => getSlots(room.id, dateParam, signal))),
    [dateParam, rooms.map((room) => room.id), reloadKey],
  )
  const slotsByRoom = data || []
  // Спільна шкала часу для всіх колонок, щоб рядки збігалися
  const labels = [...new Set(slotsByRoom.flat().map((slot) => formatTime(slot.start_time)))].sort()

  function changeDay(step) {
    const next = new Date(date)
    next.setDate(next.getDate() + step)
    setSelection(null)
    setHoldError(null)
    onDateChange(next)
  }

  // Перший клік — початок, другий клік нижче в тій самій кімнаті — кінець (якщо між ними все вільно)
  function handleSlotClick(room, slots, index) {
    setHoldError(null)
    if (selection?.roomId === room.id && index > selection.startIndex) {
      const range = slots.slice(selection.startIndex, index + 1)
      if (range.every((slot) => slot.status === 'free')) {
        setSelection({ ...selection, endIndex: index })
        return
      }
    }
    if (selection?.roomId === room.id && selection.startIndex === index && selection.endIndex === index) {
      setSelection(null)
      return
    }
    setSelection({ roomId: room.id, startIndex: index, endIndex: index })
  }

  const selectedRoom = rooms.find((room) => room.id === selection?.roomId)
  const selectedSlots = selection && slotsByRoom[rooms.indexOf(selectedRoom)]
  const start = selectedSlots?.[selection.startIndex].start_time
  const end = selectedSlots?.[selection.endIndex].end_time

  // Тримаємо слот одразу по кліку, щоб за 5 хв оформлення його ніхто не зайняв
  async function handleBook() {
    if (!getToken()) {
      navigate('/login', loginState)
      return
    }
    setHolding(true)
    setHoldError(null)
    try {
      setBooking(await holdBooking(selectedRoom.id, start, end))
    } catch (err) {
      if (err.status === 401) {
        navigate('/login', loginState)
        return
      }
      setHoldError(bookingErrorMessage(err))
      setReloadKey((key) => key + 1)
    } finally {
      setHolding(false)
    }
  }

  function handleBookingClose() {
    setBooking(null)
    setSelection(null)
    setReloadKey((key) => key + 1)
  }

  const title = capitalize(
    date.toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  )

  return (
    <Box>
      <Group justify="space-between" mb="xs" gap="sm">
        <Button variant="default" size="sm" leftSection={<IconArrowLeft size={16} />} onClick={onBack}>
          До місяця
        </Button>
        <Group gap="xs">
          <ActionIcon variant="default" size="lg" onClick={() => changeDay(-1)} aria-label="Попередній день">
            <IconChevronLeft size={18} />
          </ActionIcon>
          <ActionIcon variant="default" size="lg" onClick={() => changeDay(1)} aria-label="Наступний день">
            <IconChevronRight size={18} />
          </ActionIcon>
        </Group>
      </Group>

      <Title order={2} fz={{ base: 'lg', sm: 'xl' }} mt="md">
        {title}
      </Title>
      <Text c="dimmed" fz="sm" mt={4} mb="lg">
        {closed
          ? 'Запис на цей день закрито — бронювати можна до 20:00 напередодні.'
          : rooms.length === 1
            ? 'Обери вільний слот — це початок. Потім клікни слот нижче — це кінець.'
            : 'Обери вільний слот — це початок. Потім клікни слот нижче в тій самій кімнаті — це кінець.'}
      </Text>

      {selection && (
        <Paper withBorder p="md" mb="lg" bg="dark.7" pos="sticky" top={80} style={{ zIndex: 2 }}>
          <Group justify="space-between" gap="sm">
            <div>
              <Text fw={700}>{selectedRoom.name}</Text>
              <Text c="dimmed" fz="sm">
                {formatTime(start)} – {formatTime(end)}
              </Text>
            </div>
            <Group gap="xs">
              <Button variant="default" onClick={() => setSelection(null)}>
                Скасувати вибір
              </Button>
              <Button onClick={handleBook} loading={holding}>
                {getToken() ? 'Забронювати' : 'Увійти, щоб забронювати'}
              </Button>
            </Group>
          </Group>
          {holdError && (
            <Text c="red.4" fz="sm" mt="sm">
              {holdError}
            </Text>
          )}
        </Paper>
      )}

      {error ? (
        <Alert color="red" variant="light">
          Не вдалося завантажити розклад. Спробуйте оновити сторінку.
        </Alert>
      ) : loading || rooms.length === 0 ? (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
          {[1, 2, 3].map((key) => (
            <Skeleton key={key} h={420} />
          ))}
        </SimpleGrid>
      ) : (
        <SimpleGrid cols={rooms.length === 1 ? 1 : { base: 1, sm: 2, lg: 3 }} spacing="md" maw={rooms.length === 1 ? 520 : undefined}>
          {rooms.map((room, index) => (
            <RoomColumn
              key={room.id}
              room={room}
              color={getRoomColor(rooms, room.id)}
              slots={slotsByRoom[index]}
              labels={labels}
              closed={closed}
              selection={selection}
              onSlotClick={handleSlotClick}
            />
          ))}
        </SimpleGrid>
      )}

      {booking && <BookingModal booking={booking} room={selectedRoom} onClose={handleBookingClose} />}
    </Box>
  )
}
