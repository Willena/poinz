import type {Room, Story, User} from '@poinz/shared';

/**
 * @param room
 * @param storyId
 * @param modifier
 * @return The modified room
 */
export function modifyStory(room: Room, storyId: string, modifier: (story: Story) => Story): Room {
  const modifiedStories = room.stories.map((story) => {
    if (story.id !== storyId) {
      return story;
    }
    return modifier(story);
  });

  return {
    ...room,
    stories: modifiedStories
  };
}

/**
 * @param room
 * @param userId
 * @param modifier
 * @return The modified room
 */
export function modifyUser(room: Room, userId: string, modifier: (user: User) => User): Room {
  const modifiedUsers = room.users.map((user) => {
    if (user.id !== userId) {
      return user;
    }
    return modifier(user);
  });

  return {
    ...room,
    users: modifiedUsers
  };
}

export function removeById<T extends {id: string}>(arr: T[], id: string): T[] {
  const matchindIndex = arr.findIndex((item) => item.id === id);
  if (matchindIndex < 0) {
    throw new Error('no match with given id in array!');
  }
  return [...arr.slice(0, matchindIndex), ...arr.slice(matchindIndex + 1)];
}
