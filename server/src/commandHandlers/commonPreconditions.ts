import type {Room, Story, User} from '@poinz/shared';

export function throwIfUserIdNotFoundInRoom(room: Room, userId: string): void {
  getMatchingUserOrThrow(room, userId);
}

/**
 * @return The matching user
 */
export function getMatchingUserOrThrow(room: Room, userId: string): User {
  const match = (room.users || []).find((usr) => usr.id === userId);
  if (!match) {
    throw new Error(`Given user ${userId} does not belong to room ${room.id}`);
  }
  return match;
}

/**
 * @return The matching story
 */
export function getMatchingStoryOrThrow(room: Room, storyId: string): Story {
  const match = (room.stories || []).find((story) => story.id === storyId);
  if (!match) {
    throw new Error(`Given story ${storyId} does not belong to room ${room.id}`);
  }
  return match;
}

export function throwIfStoryTrashed(room: Room, storyId: string): void {
  const matchingStory = getMatchingStoryOrThrow(room, storyId);
  if (matchingStory.trashed) {
    throw new Error(
      `Given story .${storyId} is marked as "trashed" and cannot be selected or manipulated`
    );
  }
}
