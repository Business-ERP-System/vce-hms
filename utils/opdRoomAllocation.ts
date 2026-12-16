export interface ConsultationRoomOption {
  roomNumber: string;
  isActive?: boolean;
}

export interface ConsultationRoomAssignment {
  roomNumber: string;
  index: number;
}

/** Select the next enabled consultation room after the persisted cursor. */
export const getNextAvailableConsultationRoom = (
  sequence: string[],
  rooms: ConsultationRoomOption[],
  lastAssignedIndex: number
): ConsultationRoomAssignment | null => {
  if (!sequence.length) return null;
  for (let offset = 1; offset <= sequence.length; offset += 1) {
    const index = (lastAssignedIndex + offset + sequence.length) % sequence.length;
    const roomNumber = sequence[index];
    const room = rooms.find(item => item.roomNumber === roomNumber);
    if (room && room.isActive !== false) return { roomNumber, index };
  }
  return null;
};
