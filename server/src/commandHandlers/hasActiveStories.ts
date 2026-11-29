import type {Room} from '@poinz/shared';

const hasActiveStories = (room: Room): boolean => {
  const activeStories = (room.stories || []).filter((s) => !s.trashed);
  return activeStories.length > 0;
};

export default hasActiveStories;
