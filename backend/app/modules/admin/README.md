# admin — адмінка суперадміна

Усі ендпоінти `/admin/*` — лише для ролі `superadmin` (інакше 401/403).

- `GET /admin/users`, `PATCH /admin/users/{id}` `{role}` — видача ролей (`client` … `manager`).
- `POST /admin/rooms`, `PUT|DELETE /admin/rooms/{id}` — кімнати (список — `GET /rooms`).
- `GET|POST /admin/equipment`, `PUT|DELETE /admin/equipment/{id}` — апаратура. Списання = видалення.

Кімнату, на яку посилаються бронювання/апаратура/блокування, видалити не можна (409).
Апаратуру — не можна, лише поки вона в активних бронюваннях; з минулих бронювань вона зникає (`ON DELETE CASCADE`).

## Суперадмін
Роль `superadmin` через API не видається й не забирається — лише напряму в БД:

```sql
UPDATE users SET role = 'superadmin' WHERE email = 'head@example.com';
```

Після цього користувач має перелогінитись (роль у JWT).
