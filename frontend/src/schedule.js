const ROOM_COLORS = ['kut', 'yellow', 'teal', 'blue', 'grape', 'orange']

// Колір кімнати однаковий у легенді та перегляді дня
export function getRoomColor(rooms, roomId) {
  const index = rooms.findIndex((room) => room.id === roomId)
  return ROOM_COLORS[(index === -1 ? roomId : index) % ROOM_COLORS.length]
}

export function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// 'YYYY-MM-DD' за локальною датою (toISOString дав би дату в UTC)
export function toDateParam(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return date.getFullYear() + '-' + month + '-' + day
}

// Час слоту з API показуємо за Києвом, незалежно від часової зони браузера
export function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Kyiv',
  })
}

// Правило з ТЗ: на день D бронювати можна до 20:00 дня D-1. Бекенд перевіряє те саме,
// тут — лише щоб не показувати кнопки, які однаково дадуть помилку.
// ponytail: рахуємо за часом браузера, а не Києва — для користувачів в Україні це те саме
export function isBookingClosed(date) {
  const deadline = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 20, 0)
  return new Date() >= deadline
}

// Які типи дозволені — властивість кімнати (room.booking_types) з API; тут лише підписи
const BOOKING_TYPE_LABELS = {
  rehearsal: 'Репетиція',
  rental: 'Оренда',
  podcast: 'Подкаст',
  event: 'Захід',
}

export function bookingTypeLabel(type) {
  return BOOKING_TYPE_LABELS[type] || type
}

// Бекенд віддає detail англійською — показуємо свої повідомлення за кодом
export function bookingErrorMessage(error) {
  const messages = {
    400: 'Запис на цей час уже закрито або час некоректний.',
    401: 'Увійдіть, щоб забронювати.',
    403: 'Ця кімната вам недоступна.',
    409: 'Цей час щойно зайняли, заблокували або час на оформлення вийшов. Оберіть інший слот.',
  }
  return messages[error.status] || error.message
}

export const BOOKING_STATUSES = {
  holding: { label: 'Оформлюється', color: 'gray' },
  pending: { label: 'Очікує підтвердження', color: 'yellow' },
  confirmed: { label: 'Підтверджено', color: 'teal' },
  cancelled: { label: 'Скасовано', color: 'gray' },
  rejected: { label: 'Відхилено', color: 'red' },
}

export function formatDay(iso) {
  return capitalize(
    new Date(iso).toLocaleDateString('uk-UA', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'Europe/Kyiv',
    }),
  )
}
