import { mockEvents } from '../data/mockEvents';

export const hasEventById = (eventId?: string): boolean => {
    if (!eventId) {
        return false;
    }
    return mockEvents.some((event) => event.id === eventId);
};
