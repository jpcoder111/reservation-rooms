# reservation-rooms

App mínima para reservar y trackear el uso de las salas de reunión de la oficina.

## Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS
- SQLite via `better-sqlite3` (archivo en `data/rooms.db`)

Una sola app full-stack: la UI y la API viven en el mismo proceso. La base de datos es un archivo local — sin servicios externos.

## Comandos

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run start
```

## Configuración de salas

Las salas son una constante en `lib/rooms.ts`. Para agregar/quitar/renombrar una sala, edita ese archivo.

## Estructura

```
app/
  page.tsx                   # UI principal
  layout.tsx
  globals.css
  api/
    rooms/route.ts           # GET salas
    bookings/route.ts        # GET y POST reservas
    bookings/[id]/route.ts   # DELETE reserva
lib/
  db.ts                      # SQLite + queries
  rooms.ts                   # Lista de salas
data/
  rooms.db                   # Generado en runtime (ignorado en git)
```
