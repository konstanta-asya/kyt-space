// Ієрархія ролей як на бекенді (Role у auth/models.py): кожна має права нижчих
const ROLES = ['client', 'kutivets', 'admin', 'manager', 'superadmin']

export const ROLE_LABELS = {
  client: 'Клієнт',
  kutivets: 'Кутівець',
  admin: 'Адміністратор',
  manager: 'Менеджер',
  superadmin: 'Суперадмін',
}

export function hasRole(user, minimum) {
  return Boolean(user) && ROLES.indexOf(user.role) >= ROLES.indexOf(minimum)
}

// Ролі, які суперадмін може видати через адмінку (superadmin — лише в БД)
export const ASSIGNABLE_ROLES = ROLES.filter((role) => role !== 'superadmin').map((role) => ({
  value: role,
  label: ROLE_LABELS[role],
}))
