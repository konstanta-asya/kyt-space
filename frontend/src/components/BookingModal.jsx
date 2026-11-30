import { useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Group,
  Modal,
  NumberInput,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  ThemeIcon,
} from '@mantine/core'
import { IconCircleCheck, IconClock } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { cancelBooking, getEquipment, submitBooking } from '../api.js'
import { BOOKING_TYPES, bookingErrorMessage, formatTime } from '../schedule.js'
import { useApi } from '../useApi.js'

function useSecondsLeft(until) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000))
}

// Крок 2 бронювання: слот уже тримається (booking.status = holding), лишилось подати заявку
export default function BookingModal({ booking, room, onClose }) {
  const [type, setType] = useState('rehearsal')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [quantities, setQuantities] = useState({}) // equipment_id -> кількість
  // Бронювати можна лише переносну справну апаратуру; стаціонарна вже є в кімнаті
  const { data: equipment } = useApi(getEquipment, [])
  const portable = (equipment || []).filter((item) => item.type === 'portable' && item.status === 'ok')
  const secondsLeft = useSecondsLeft(booking.hold_expires_at)
  const expired = secondsLeft === 0 && !submitted

  async function handleSubmit() {
    setSubmitting(true)
    setError(null)
    try {
      const items = Object.entries(quantities)
        .filter(([, quantity]) => quantity > 0)
        .map(([id, quantity]) => ({ equipment_id: Number(id), quantity }))
      await submitBooking(booking.id, { type, comment: comment.trim() || null, equipment: items })
      setSubmitted(true)
    } catch (err) {
      // слот уже наш, тож 409 тут — найчастіше нестача апаратури на цей час
      setError(
        err.status === 409 && !expired
          ? 'Обраної апаратури не вистачає на цей час — зменште кількість або приберіть її.'
          : bookingErrorMessage(err),
      )
    } finally {
      setSubmitting(false)
    }
  }

  // Закрили форму, не подавши заявку — одразу звільняємо слот для інших
  function handleClose() {
    if (!submitted && !expired) {
      cancelBooking(booking.id).catch(() => {})
    }
    onClose()
  }

  const timeLeft = Math.floor(secondsLeft / 60) + ':' + String(secondsLeft % 60).padStart(2, '0')
  const when =
    new Date(booking.start_time).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' }) +
    ', ' +
    formatTime(booking.start_time) +
    ' – ' +
    formatTime(booking.end_time)

  return (
    <Modal opened onClose={handleClose} title={submitted ? 'Заявку подано' : 'Заявка на бронювання'} centered>
      {submitted ? (
        <Stack align="center" ta="center" gap="sm">
          <ThemeIcon size={56} radius="xl" color="teal" variant="light">
            <IconCircleCheck size={32} />
          </ThemeIcon>
          <Text fw={700}>
            {room.name} · {when}
          </Text>
          <Text c="dimmed" fz="sm">
            Менеджер перевірить заявку й напише вам у Telegram. Статус — у «Моїх бронюваннях».
          </Text>
          <Group grow w="100%" mt="sm">
            <Button variant="default" component={Link} to="/bookings">
              Мої бронювання
            </Button>
            <Button onClick={onClose}>Готово</Button>
          </Group>
        </Stack>
      ) : (
        <Stack gap="md">
          <div>
            <Text fw={700}>{room.name}</Text>
            <Text c="dimmed" fz="sm">
              {when}
            </Text>
          </div>

          <Alert
            variant="light"
            color={expired ? 'red' : secondsLeft < 60 ? 'yellow' : 'gray'}
            icon={<IconClock size={18} />}
          >
            {expired
              ? 'Час на оформлення вийшов — слот звільнено. Оберіть його знову.'
              : `Слот закріплено за вами ще на ${timeLeft}.`}
          </Alert>

          <SegmentedControl value={type} onChange={setType} data={BOOKING_TYPES} fullWidth color="kut" />

          <Textarea
            label="Коментар для менеджера"
            placeholder="Назва гурту, скільки вас, що потрібно"
            value={comment}
            onChange={(event) => setComment(event.currentTarget.value)}
            maxLength={1000}
            autosize
            minRows={2}
          />

          {portable.length > 0 && (
            <Stack gap={6}>
              <Text fz="sm" fw={500}>
                Переносна апаратура
              </Text>
              {portable.map((item) => (
                <Group key={item.id} justify="space-between" wrap="nowrap">
                  <Text fz="sm">
                    {item.name}{' '}
                    <Text span c="dimmed" fz="xs">
                      (до {item.total_quantity})
                    </Text>
                  </Text>
                  <NumberInput
                    aria-label={item.name + ', кількість'}
                    w={90}
                    min={0}
                    max={item.total_quantity}
                    clampBehavior="strict"
                    allowDecimal={false}
                    value={quantities[item.id] || 0}
                    onChange={(value) => setQuantities((current) => ({ ...current, [item.id]: Number(value) || 0 }))}
                  />
                </Group>
              ))}
            </Stack>
          )}

          {error && (
            <Text c="red.4" fz="sm">
              {error}
            </Text>
          )}

          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={handleClose}>
              Скасувати
            </Button>
            <Button onClick={handleSubmit} loading={submitting} disabled={expired}>
              Подати заявку
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  )
}
