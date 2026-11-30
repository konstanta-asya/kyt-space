import { useEffect, useState } from 'react'
import { Alert, Button, Group, Modal, SegmentedControl, Stack, Text, Textarea, ThemeIcon } from '@mantine/core'
import { IconCircleCheck, IconClock } from '@tabler/icons-react'
import { cancelBooking, submitBooking } from '../api.js'
import { BOOKING_TYPES, bookingErrorMessage, formatTime } from '../schedule.js'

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
  const secondsLeft = useSecondsLeft(booking.hold_expires_at)
  const expired = secondsLeft === 0 && !submitted

  async function handleSubmit() {
    setSubmitting(true)
    setError(null)
    try {
      await submitBooking(booking.id, { type, comment: comment.trim() || null })
      setSubmitted(true)
    } catch (err) {
      setError(bookingErrorMessage(err))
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
            Менеджер перевірить заявку й напише вам у Telegram. Статус можна буде побачити в кабінеті.
          </Text>
          <Button fullWidth mt="sm" onClick={onClose}>
            Готово
          </Button>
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
