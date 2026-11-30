# admin — адмінка суперадміна

Усі ендпоінти `/admin/*` — лише для ролі `superadmin` (інакше 401/403).

- `GET /admin/users`, `PATCH /admin/users/{id}` `{role}` — видача ролей (`client` … `manager`).
- `POST /admin/rooms`, `PUT|DELETE /admin/rooms/{id}` — кімнати (список — `GET /rooms`).
- `GET|POST /admin/equipment`, `PUT|DELETE /admin/equipment/{id}` — апаратура, включно зі списаною.

Видалення, на яке посилаються бронювання/апаратура/блокування, дає 409 — апаратуру краще
переводити в `written_off`.

## Суперадмін
Роль `superadmin` через API не видається й не забирається — лише напряму в БД:

```sql
UPDATE users SET role = 'superadmin' WHERE email = 'head@example.com';
```

Після цього користувач має перелогінитись (роль у JWT).
