import { useEffect, useState } from 'react'
import {
  Accordion,
  Alert,
  Badge,
  Button,
  Checkbox,
  Grid,
  Group,
  Modal,
  NumberInput,
  ScrollArea,
  SegmentedControl,
  Spoiler,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconCircleCheck, IconClock, IconSearch } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { cancelBooking, getEquipment, submitBooking } from '../api.js'
import { bookingErrorMessage, bookingTypeLabel, formatTime } from '../schedule.js'
import { useApi } from '../useApi.js'

const SEARCH_FROM = 6 // пошук показуємо, коли апаратури більше, ніж влазить без прокрутки

const HOLD_MS = 5 * 60 * 1000

// Відлік від відкриття форми, а не від годинника пристрою: якщо телефон поспішає чи відстає,
// порівняння з серверним hold_expires_at показало б не той час (або одразу «вийшов»).
// Тривалість hold беремо з самих серверних міток.
function useSecondsLeft(booking) {
  const [deadline] = useState(
    () => Date.now() + (Date.parse(booking.hold_expires_at) - Date.parse(booking.created_at) || HOLD_MS),
  )
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return Math.max(0, Math.floor((deadline - now) / 1000))
}

const CATEGORY_ORDER = ['Мікрофони', 'Стійки', 'Шнури', 'Інструменти', 'Апаратура', 'Аксесуари']

function EquipmentRows({ items, selected, onToggle, onQuantity }) {
  return (
    <Table highlightOnHover verticalSpacing={6}>
      <Table.Tbody>
        {items.map((item) => {
          const checked = item.id in selected
          return (
            <Table.Tr key={item.id} bg={checked ? 'var(--mantine-color-kut-light)' : undefined}>
              <Table.Td w={36}>
                <Checkbox
                  checked={checked}
                  onChange={(event) => onToggle(item, event.currentTarget.checked)}
                  aria-label={item.name}
                />
              </Table.Td>
              <Table.Td onClick={() => onToggle(item, !checked)} style={{ cursor: 'pointer' }}>
                <Text fz="sm">{item.name}</Text>
              </Table.Td>
              <Table.Td w={100} ta="right">
                {item.total_quantity > 1 && checked ? (
                  <NumberInput
                    aria-label={item.name + ', кількість'}
                    size="xs"
                    min={1}
                    max={item.total_quantity}
                    clampBehavior="strict"
                    allowDecimal={false}
                    value={selected[item.id]}
                    onChange={(value) => onQuantity(item, Number(value) || 1)}
                  />
                ) : (
                  <Text fz="xs" c="dimmed">
                    {item.total_quantity > 1 ? 'до ' + item.total_quantity + ' шт.' : '1 шт.'}
                  </Text>
                )}
              </Table.Td>
            </Table.Tr>
          )
        })}
      </Table.Tbody>
    </Table>
  )
}

// Переносна апаратура: групи за категоріями (акордеон), пошук — плоским списком.
// Чекбокс — беру; кількість — лише для відмічених і лише якщо є з чого обирати.
function EquipmentPicker({ items, selected, onChange }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  // без Object.groupBy: його немає в Safari до 17.4, а більшість заходить з телефонів
  const byCategory = items.reduce((acc, item) => {
    const category = item.category || 'Інше'
    ;(acc[category] ||= []).push(item)
    return acc
  }, {})
  const groups = Object.entries(byCategory).sort(
    ([a], [b]) => (CATEGORY_ORDER.indexOf(a) + 1 || 99) - (CATEGORY_ORDER.indexOf(b) + 1 || 99),
  )
  const selectedCount = Object.keys(selected).length

  function toggle(item, checked) {
    const next = { ...selected }
    if (checked) next[item.id] = 1
    else delete next[item.id]
    onChange(next)
  }

  const rowProps = {
    selected,
    onToggle: toggle,
    onQuantity: (item, quantity) => onChange({ ...selected, [item.id]: quantity }),
  }
  const found = search ? items.filter((item) => item.name.toLowerCase().includes(search)) : []

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text fz="sm" fw={500}>
          Переносна апаратура
        </Text>
        {selectedCount > 0 && (
          <Badge variant="light" color="kut">
            Обрано: {selectedCount}
          </Badge>
        )}
      </Group>

      {items.length > SEARCH_FROM && (
        <TextInput
          placeholder="Пошук: мікрофон, XLR, стійка…"
          leftSection={<IconSearch size={16} />}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
      )}

      <ScrollArea.Autosize mah={400} type="auto">
        {search ? (
          found.length ? (
            <EquipmentRows items={found} {...rowProps} />
          ) : (
            <Text fz="sm" c="dimmed" py="sm">
              Нічого не знайдено.
            </Text>
          )
        ) : (
          <Accordion multiple variant="separated" radius="md">
            {groups.map(([category, groupItems]) => {
              const picked = groupItems.filter((item) => item.id in selected).length
              return (
                <Accordion.Item key={category} value={category}>
                  <Accordion.Control>
                    <Group justify="space-between" pr="xs">
                      <Text fz="sm" fw={500}>
                        {category}{' '}
                        <Text span c="dimmed" fz="xs">
                          {groupItems.length}
                        </Text>
                      </Text>
                      {picked > 0 && (
                        <Badge size="sm" variant="filled" color="kut">
                          {picked}
                        </Badge>
                      )}
                    </Group>
                  </Accordion.Control>
                  <Accordion.Panel>
                    <EquipmentRows items={groupItems} {...rowProps} />
                  </Accordion.Panel>
                </Accordion.Item>
              )
            })}
          </Accordion>
        )}
      </ScrollArea.Autosize>
    </Stack>
  )
}

// Крок 2 бронювання: слот уже тримається (booking.status = holding), лишилось подати заявку
export default function BookingModal({ booking, room, onClose }) {
  const isMobile = useMediaQuery('(max-width: 48em)')
  // Типи — властивість кімнати; перемикач показуємо лише там, де є вибір (звукарська)
  const types = room.booking_types?.length ? room.booking_types : [booking.type]
  const [type, setType] = useState(types[0])
  const [comment, setComment] = useState('')
  const [selected, setSelected] = useState({}) // equipment_id -> кількість
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const secondsLeft = useSecondsLeft(booking)
  const expired = secondsLeft === 0 && !submitted

  const { data: equipment } = useApi(getEquipment, [])
  // Бронювати можна лише переносну справну апаратуру; стаціонарна вже є в кімнаті
  const portable = (equipment || []).filter((item) => item.type === 'portable' && item.status === 'ok')
  const inRoom = (equipment || []).filter((item) => item.room_id === room.id && item.status === 'ok')

  async function handleSubmit() {
    setSubmitting(true)
    setError(null)
    try {
      const items = Object.entries(selected).map(([id, quantity]) => ({ equipment_id: Number(id), quantity }))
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

  if (submitted) {
    return (
      <Modal opened onClose={onClose} title="Заявку подано" centered>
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
      </Modal>
    )
  }

  return (
    <Modal
      opened
      onClose={handleClose}
      title="Заявка на бронювання"
      size={portable.length ? 'xl' : 'md'}
      fullScreen={isMobile}
      centered
    >
      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, sm: portable.length ? 6 : 12 }}>
          <Stack gap="md">
            <div>
              <Text fw={700}>{room.name}</Text>
              <Text c="dimmed" fz="sm">
                {when}
                {types.length === 1 && ' · ' + bookingTypeLabel(types[0])}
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

            {types.length > 1 && (
              <SegmentedControl
                value={type}
                onChange={setType}
                data={types.map((value) => ({ value, label: bookingTypeLabel(value) }))}
                fullWidth
                color="kut"
              />
            )}

            <Textarea
              label="Коментар для менеджера"
              placeholder="Назва гурту, скільки вас, що потрібно"
              value={comment}
              onChange={(event) => setComment(event.currentTarget.value)}
              maxLength={1000}
              autosize
              minRows={3}
            />

            {inRoom.length > 0 && (
              <Spoiler maxHeight={40} showLabel="Показати все" hideLabel="Згорнути" fz="xs">
                <Text fz="xs" c="dimmed">
                  У кімнаті вже є: {inRoom.map((item) => item.name).join(', ')}
                </Text>
              </Spoiler>
            )}
          </Stack>
        </Grid.Col>

        {portable.length > 0 && (
          <Grid.Col span={{ base: 12, sm: 6 }}>
            <EquipmentPicker items={portable} selected={selected} onChange={setSelected} />
          </Grid.Col>
        )}
      </Grid>

      {error && (
        <Text c="red.4" fz="sm" mt="md">
          {error}
        </Text>
      )}

      <Group justify="flex-end" gap="xs" mt="lg">
        <Button variant="default" onClick={handleClose}>
          Скасувати
        </Button>
        <Button onClick={handleSubmit} loading={submitting} disabled={expired}>
          Подати заявку
        </Button>
      </Group>
    </Modal>
  )
}
