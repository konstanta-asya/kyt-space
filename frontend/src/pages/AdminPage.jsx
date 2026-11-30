import { useState } from 'react'
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  Container,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { IconDoor, IconPencil, IconPlus, IconTool, IconTrash, IconUsers } from '@tabler/icons-react'
import { deleteAdminItem, getAllEquipment, getRooms, getUsers, saveAdminItem, setUserRole } from '../api.js'
import { ASSIGNABLE_ROLES, ROLE_LABELS } from '../roles.js'
import { formatHours } from '../rooms.js'
import { bookingTypeLabel } from '../schedule.js'
import { useApi } from '../useApi.js'

const BOOKING_TYPES = ['rehearsal', 'rental', 'podcast', 'event'].map((value) => ({
  value,
  label: bookingTypeLabel(value),
}))
const EQUIPMENT_TYPES = [
  { value: 'stationary', label: 'Стаціонарна' },
  { value: 'portable', label: 'Переносна' },
]
const EQUIPMENT_STATUSES = [
  { value: 'ok', label: 'Справна', color: 'teal' },
  { value: 'repair', label: 'В ремонті', color: 'yellow' },
  { value: 'written_off', label: 'Списана', color: 'gray' },
]
const labelOf = (list, value) => list.find((item) => item.value === value)?.label || value

function Loading({ error, loading, children }) {
  if (error) {
    return (
      <Alert color="red" variant="light">
        {error.message}
      </Alert>
    )
  }
  return loading ? <Skeleton h={240} /> : children
}

// --- Користувачі

function Users() {
  const { data, error, loading } = useApi(getUsers, [])
  const [changed, setChanged] = useState({}) // id -> оновлений користувач (без перезавантаження списку)
  const [search, setSearch] = useState('')
  const [rowError, setRowError] = useState(null)

  const text = search.trim().toLowerCase()
  const users = (data || [])
    .map((user) => changed[user.id] || user)
    .filter((user) => !text || (user.full_name + ' ' + user.email).toLowerCase().includes(text))

  async function changeRole(user, role) {
    setRowError(null)
    try {
      const updated = await setUserRole(user.id, role)
      setChanged((current) => ({ ...current, [user.id]: updated }))
    } catch (err) {
      setRowError(user.email + ': ' + err.message)
    }
  }

  return (
    <Stack>
      <TextInput placeholder="Пошук за ім’ям або email" value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
      {rowError && (
        <Alert color="red" variant="light">
          {rowError}
        </Alert>
      )}
      <Loading error={error} loading={loading}>
        <Table.ScrollContainer minWidth={600}>
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Ім’я</Table.Th>
                <Table.Th>Контакти</Table.Th>
                <Table.Th w={200}>Роль</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {users.map((user) => (
                <Table.Tr key={user.id}>
                  <Table.Td>{user.full_name}</Table.Td>
                  <Table.Td>
                    <Text fz="sm">{user.email}</Text>
                    {user.phone && (
                      <Text fz="xs" c="dimmed">
                        {user.phone}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    {user.role === 'superadmin' ? (
                      <Badge variant="light">{ROLE_LABELS.superadmin}</Badge>
                    ) : (
                      <Select
                        size="xs"
                        data={ASSIGNABLE_ROLES}
                        value={user.role}
                        allowDeselect={false}
                        aria-label={'Роль ' + user.full_name}
                        onChange={(role) => role !== user.role && changeRole(user, role)}
                      />
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Loading>
    </Stack>
  )
}

// --- Спільне редагування кімнат і апаратури

// Модалка з формою: renderFields отримує (form, set), toPayload перетворює форму на тіло запиту
function EditModal({ kind, item, initial, title, toPayload, renderFields, onClose, onSaved }) {
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await saveAdminItem(kind, item?.id, toPayload(form))
      onSaved()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal opened onClose={onClose} title={title} size="lg" centered>
      <form onSubmit={submit}>
        <Stack>
          {renderFields(form, set)}
          {error && (
            <Text c="red.4" fz="sm">
              {error}
            </Text>
          )}
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={onClose}>
              Скасувати
            </Button>
            <Button type="submit" loading={saving}>
              Зберегти
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

function useCrud(kind, fetcher) {
  const [reloadKey, setReloadKey] = useState(0)
  const [editing, setEditing] = useState(null) // null — закрито, {} — нова, об’єкт — редагування
  const [error, setError] = useState(null)
  const result = useApi(fetcher, [reloadKey])
  const reload = () => setReloadKey((key) => key + 1)

  async function remove(item) {
    if (!window.confirm('Видалити «' + item.name + '»?')) return
    setError(null)
    try {
      await deleteAdminItem(kind, item.id)
      reload()
    } catch (err) {
      setError(err.status === 409 ? 'Не можна видалити: на запис посилаються бронювання чи інші дані.' : err.message)
    }
  }

  const saved = () => {
    setEditing(null)
    reload()
  }
  return { ...result, editing, setEditing, error: result.error || error, remove, saved }
}

function RowActions({ onEdit, onDelete }) {
  return (
    <Group gap={4} justify="flex-end" wrap="nowrap">
      <ActionIcon variant="subtle" color="gray" aria-label="Редагувати" onClick={onEdit}>
        <IconPencil size={18} />
      </ActionIcon>
      <ActionIcon variant="subtle" color="red" aria-label="Видалити" onClick={onDelete}>
        <IconTrash size={18} />
      </ActionIcon>
    </Group>
  )
}

// --- Кімнати

function Rooms() {
  const crud = useCrud('rooms', getRooms)
  const room = crud.editing

  return (
    <Stack>
      <Group justify="flex-end">
        <Button leftSection={<IconPlus size={16} />} onClick={() => crud.setEditing({})}>
          Додати кімнату
        </Button>
      </Group>
      <Loading error={crud.error} loading={crud.loading}>
        <Table.ScrollContainer minWidth={600}>
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Назва</Table.Th>
                <Table.Th>Години</Table.Th>
                <Table.Th>Типи</Table.Th>
                <Table.Th>Місткість</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {crud.data?.map((item) => (
                <Table.Tr key={item.id}>
                  <Table.Td>
                    {item.name}{' '}
                    {item.is_members_only && (
                      <Badge size="xs" variant="light">
                        кутівці
                      </Badge>
                    )}
                  </Table.Td>
                  <Table.Td>{formatHours(item)}</Table.Td>
                  <Table.Td>{item.booking_types.map(bookingTypeLabel).join(', ')}</Table.Td>
                  <Table.Td>{item.capacity ?? '—'}</Table.Td>
                  <Table.Td>
                    <RowActions onEdit={() => crud.setEditing(item)} onDelete={() => crud.remove(item)} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Loading>

      {room && (
        <EditModal
          kind="rooms"
          item={room.id ? room : null}
          title={room.id ? 'Редагувати кімнату' : 'Нова кімната'}
          initial={{
            name: room.name || '',
            description: room.description || '',
            capacity: room.capacity ?? '',
            area: room.area ?? '',
            photo_url: room.photo_url || '',
            is_members_only: room.is_members_only || false,
            open_from: room.open_from?.slice(0, 5) || '09:00',
            open_to: room.open_to?.slice(0, 5) || '21:00',
            booking_types: room.booking_types || ['rehearsal'],
          }}
          toPayload={(form) => ({
            ...form,
            description: form.description || null,
            photo_url: form.photo_url || null,
            capacity: form.capacity === '' ? null : form.capacity,
            area: form.area === '' ? null : form.area,
          })}
          renderFields={(form, set) => (
            <>
              <TextInput label="Назва" required value={form.name} onChange={(e) => set('name', e.currentTarget.value)} />
              <Textarea
                label="Опис"
                autosize
                minRows={2}
                value={form.description}
                onChange={(e) => set('description', e.currentTarget.value)}
              />
              <SimpleGrid cols={2}>
                <NumberInput label="Місткість, осіб" min={0} value={form.capacity} onChange={(v) => set('capacity', v)} />
                <NumberInput label="Площа, м²" min={0} value={form.area} onChange={(v) => set('area', v)} />
                <TextInput
                  type="time"
                  label="Відкрито з"
                  step={1800}
                  required
                  value={form.open_from}
                  onChange={(e) => set('open_from', e.currentTarget.value)}
                />
                <TextInput
                  type="time"
                  label="До"
                  step={1800}
                  required
                  value={form.open_to}
                  onChange={(e) => set('open_to', e.currentTarget.value)}
                />
              </SimpleGrid>
              <MultiSelect
                label="Типи бронювань"
                description="Перший — тип за замовчуванням"
                required
                data={BOOKING_TYPES}
                value={form.booking_types}
                onChange={(v) => set('booking_types', v)}
              />
              <TextInput label="URL фото" value={form.photo_url} onChange={(e) => set('photo_url', e.currentTarget.value)} />
              <Checkbox
                label="Лише для кутівців"
                checked={form.is_members_only}
                onChange={(e) => set('is_members_only', e.currentTarget.checked)}
              />
            </>
          )}
          onClose={() => crud.setEditing(null)}
          onSaved={crud.saved}
        />
      )}
    </Stack>
  )
}

// --- Апаратура

function Equipment() {
  const crud = useCrud('equipment', getAllEquipment)
  const { data: rooms } = useApi(getRooms, [])
  const [roomFilter, setRoomFilter] = useState(null)
  const [search, setSearch] = useState('')
  const item = crud.editing

  const roomOptions = [
    { value: 'storage', label: 'Склад (переносна)' },
    ...(rooms || []).map((room) => ({ value: String(room.id), label: room.name })),
  ]
  const roomName = (id) => (id ? rooms?.find((room) => room.id === id)?.name || 'Кімната ' + id : 'Склад')
  const text = search.trim().toLowerCase()
  const list = (crud.data || []).filter(
    (eq) =>
      (!roomFilter || String(eq.room_id ?? 'storage') === roomFilter) &&
      (!text || (eq.name + ' ' + (eq.category || '')).toLowerCase().includes(text)),
  )

  return (
    <Stack>
      <Group align="flex-end" wrap="wrap">
        <TextInput
          placeholder="Пошук за назвою або категорією"
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          style={{ flex: 1, minWidth: 200 }}
        />
        <Select placeholder="Усі кімнати" clearable data={roomOptions} value={roomFilter} onChange={setRoomFilter} />
        <Button leftSection={<IconPlus size={16} />} onClick={() => crud.setEditing({})}>
          Додати
        </Button>
      </Group>
      <Loading error={crud.error} loading={crud.loading}>
        <Table.ScrollContainer minWidth={700}>
          <Table verticalSpacing="xs">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Назва</Table.Th>
                <Table.Th>Де</Table.Th>
                <Table.Th>Тип</Table.Th>
                <Table.Th>К-сть</Table.Th>
                <Table.Th>Статус</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {list.map((eq) => {
                const status = EQUIPMENT_STATUSES.find((s) => s.value === eq.status)
                return (
                  <Table.Tr key={eq.id} opacity={eq.status === 'written_off' ? 0.5 : 1}>
                    <Table.Td>
                      {eq.name}
                      {eq.category && (
                        <Text fz="xs" c="dimmed">
                          {eq.category}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td>{roomName(eq.room_id)}</Table.Td>
                    <Table.Td>{labelOf(EQUIPMENT_TYPES, eq.type)}</Table.Td>
                    <Table.Td>{eq.total_quantity ?? '—'}</Table.Td>
                    <Table.Td>
                      <Badge color={status?.color || 'gray'} variant="light">
                        {status?.label || eq.status}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <RowActions onEdit={() => crud.setEditing(eq)} onDelete={() => crud.remove(eq)} />
                    </Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Loading>

      {item && (
        <EditModal
          kind="equipment"
          item={item.id ? item : null}
          title={item.id ? 'Редагувати апаратуру' : 'Нова апаратура'}
          initial={{
            name: item.name || '',
            category: item.category || '',
            room: item.room_id ? String(item.room_id) : 'storage',
            type: item.type || 'portable',
            status: item.status || 'ok',
            total_quantity: item.total_quantity ?? 1,
          }}
          toPayload={(form) => ({
            name: form.name,
            category: form.category || null,
            room_id: form.room === 'storage' ? null : Number(form.room),
            type: form.type,
            status: form.status,
            total_quantity: form.total_quantity === '' ? null : form.total_quantity,
          })}
          renderFields={(form, set) => (
            <>
              <TextInput label="Назва" required value={form.name} onChange={(e) => set('name', e.currentTarget.value)} />
              <SimpleGrid cols={2}>
                <TextInput
                  label="Категорія"
                  placeholder="Мікрофони, Шнури…"
                  value={form.category}
                  onChange={(e) => set('category', e.currentTarget.value)}
                />
                <Select
                  label="Де"
                  data={roomOptions}
                  allowDeselect={false}
                  value={form.room}
                  onChange={(v) => set('room', v)}
                />
                <Select
                  label="Тип"
                  data={EQUIPMENT_TYPES}
                  allowDeselect={false}
                  value={form.type}
                  onChange={(v) => set('type', v)}
                />
                <Select
                  label="Статус"
                  data={EQUIPMENT_STATUSES}
                  allowDeselect={false}
                  value={form.status}
                  onChange={(v) => set('status', v)}
                />
                <NumberInput
                  label="Кількість"
                  description="Для переносної — ліміт на слот"
                  min={0}
                  value={form.total_quantity}
                  onChange={(v) => set('total_quantity', v)}
                />
              </SimpleGrid>
            </>
          )}
          onClose={() => crud.setEditing(null)}
          onSaved={crud.saved}
        />
      )}
    </Stack>
  )
}

export default function AdminPage() {
  return (
    <Container size="lg" py={48}>
      <Title order={1} fz={{ base: 28, md: 36 }} mb="xl">
        Адмінка
      </Title>
      <Tabs defaultValue="users" keepMounted={false}>
        <Tabs.List mb="lg">
          <Tabs.Tab value="users" leftSection={<IconUsers size={16} />}>
            Користувачі
          </Tabs.Tab>
          <Tabs.Tab value="rooms" leftSection={<IconDoor size={16} />}>
            Кімнати
          </Tabs.Tab>
          <Tabs.Tab value="equipment" leftSection={<IconTool size={16} />}>
            Апаратура
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="users">
          <Users />
        </Tabs.Panel>
        <Tabs.Panel value="rooms">
          <Rooms />
        </Tabs.Panel>
        <Tabs.Panel value="equipment">
          <Equipment />
        </Tabs.Panel>
      </Tabs>
    </Container>
  )
}
