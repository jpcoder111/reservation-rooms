export type Capacity = { min: number; max: number };

export type Room = {
  id: string;
  name: string;
  capacity: Capacity;
};

export const ROOMS: Room[] = [
  { id: "grande-2p", name: "Sala grande segundo piso", capacity: { min: 6, max: 12 } },
  { id: "pecera", name: "Pecera", capacity: { min: 5, max: 5 } },
  { id: "sillon", name: "Sala que tenía el sillón", capacity: { min: 4, max: 4 } },
  { id: "tele", name: "Sala de la tele", capacity: { min: 3, max: 3 } },
  { id: "refrigerador", name: "Sala refrigerador", capacity: { min: 1, max: 1 } },
  { id: "comedor", name: "Sala del comedor", capacity: { min: 1, max: 1 } },
];

export function formatCapacity(c: Capacity): string {
  return c.min === c.max ? `${c.min}` : `${c.min}-${c.max}`;
}

export function getRoom(id: string): Room | undefined {
  return ROOMS.find((r) => r.id === id);
}
