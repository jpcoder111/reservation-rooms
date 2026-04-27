export type Room = {
  id: string;
  name: string;
  capacity: number;
};

export const ROOMS: Room[] = [
  { id: "norte", name: "Sala Norte", capacity: 8 },
  { id: "sur", name: "Sala Sur", capacity: 6 },
  { id: "este", name: "Sala Este", capacity: 4 },
  { id: "oeste", name: "Sala Oeste", capacity: 12 },
];

export function getRoom(id: string): Room | undefined {
  return ROOMS.find((r) => r.id === id);
}
