const API_URL = 'http://localhost:8000'
const TOKEN_KEY = 'access_token'

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY)
}

// Єдина обгортка над fetch: додає токен, серіалізує body в JSON
// і перетворює відповідь з помилкою на Error з полем status.
// showDetail: показувати текст помилки з бекенду (для форм входу/реєстрації);
// інакше — власне українське повідомлення, бо detail буває англійським або технічним
async function request(path, { method = 'GET', body, signal, showDetail = false } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = 'Bearer ' + token
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    // fetch кидає TypeError ("Failed to fetch"), коли сервер недоступний,
    // тому підміняємо його зрозумілим повідомленням
    if (err.name === 'AbortError') throw err
    throw new Error('Немає з’єднання з сервером. Спробуйте пізніше.', { cause: err })
  }

  // при 5xx сервер може повернути не JSON
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    let message =
      response.status === 404 ? 'Нічого не знайдено.' : 'Не вдалося завантажити дані: ' + response.status
    if (showDetail && typeof data.detail === 'string') {
      message = data.detail
    } else if (showDetail && Array.isArray(data.detail)) {
      message = data.detail.map((item) => item.msg).join('. ')
    }

    const error = new Error(message)
    error.status = response.status
    throw error
  }

  return data
}

export function getRooms(signal) {
  return request('/rooms', { signal })
}

export function getEquipment(signal) {
  return request('/equipment', { signal })
}

export function getRoom(id, signal) {
  return request('/rooms/' + id, { signal })
}

export function getRoomEquipment(id, signal) {
  return request('/rooms/' + id + '/equipment', { signal })
}

export function registerUser(userData) {
  return request('/auth/register', { method: 'POST', body: userData, showDetail: true })
}

export function loginUser(email, password) {
  return request('/auth/login', { method: 'POST', body: { email, password }, showDetail: true })
}

export function getCurrentUser(signal) {
  return request('/auth/me', { signal })
}

// date — рядок 'YYYY-MM-DD'
export function getSlots(roomId, date, signal) {
  return request('/bookings/slots?room_id=' + roomId + '&date=' + date, { signal })
}

// Крок 1: тримаємо слот 5 хв. start/end — ISO з часовою зоною
export function holdBooking(roomId, start, end) {
  return request('/bookings', { method: 'POST', body: { room_id: roomId, start_time: start, end_time: end } })
}

// Крок 2: подаємо заявку
export function submitBooking(id, data) {
  return request('/bookings/' + id + '/submit', { method: 'POST', body: data })
}

export function getMyBookings(signal) {
  return request('/bookings/me', { signal })
}

export function cancelBooking(id) {
  return request('/bookings/' + id + '/cancel', { method: 'POST' })
}

// --- Кабінет менеджера

function query(params) {
  const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value))
  return search.size ? '?' + search : ''
}

// params: { status, room_id, date }
export function getBookings(params, signal) {
  return request('/bookings' + query(params), { signal })
}

export function reviewBooking(id, confirm) {
  return request('/bookings/' + id + (confirm ? '/confirm' : '/reject'), { method: 'POST', showDetail: true })
}

// params: { room_id, date }
export function getBlocks(params, signal) {
  return request('/blocked-slots' + query(params), { signal })
}

// data: { room_ids (null = усі кімнати), start_time, end_time, reason }
export function createBlocks(data) {
  return request('/blocked-slots', { method: 'POST', body: data, showDetail: true })
}

export function deleteBlock(id) {
  return request('/blocked-slots/' + id, { method: 'DELETE', showDetail: true })
}

// --- Адмінка (лише superadmin)

export function getUsers(signal) {
  return request('/admin/users', { signal })
}

export function setUserRole(id, role) {
  return request('/admin/users/' + id, { method: 'PATCH', body: { role }, showDetail: true })
}

// kind: 'rooms' | 'equipment'; id = null — створити
export function saveAdminItem(kind, id, data) {
  const path = '/admin/' + kind + (id ? '/' + id : '')
  return request(path, { method: id ? 'PUT' : 'POST', body: data, showDetail: true })
}

export function deleteAdminItem(kind, id) {
  return request('/admin/' + kind + '/' + id, { method: 'DELETE', showDetail: true })
}

export function getAllEquipment(signal) {
  return request('/admin/equipment', { signal })
}
