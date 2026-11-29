import {useState, useEffect} from 'react';
import type {Dispatch, SetStateAction} from 'react';

import {defaultSorting} from '../common/storySortings';
import type {StorySorting} from '../common/storySortings';
import type {ClientStory} from '../../state/stories/storiesReducer';

/**
 * @param stories
 * @param comparator
 * @param query A optional query string
 */
const sortAndFilterStories = (
  stories: ClientStory[],
  comparator: StorySorting['comp'],
  query = ''
): ClientStory[] => {
  const lcQuery = query.toLowerCase();
  const shallowCopy = query
    ? [...stories.filter((s) => s.title.toLowerCase().includes(lcQuery))]
    : [...stories];
  return shallowCopy.sort(comparator);
};

export interface StorySortingAndFiltering {
  filterQuery: string;
  setFilterQuery: Dispatch<SetStateAction<string>>;
  sorting: StorySorting;
  setSorting: Dispatch<SetStateAction<StorySorting>>;
  sortedStories: ClientStory[];
  setSortedStories: Dispatch<SetStateAction<ClientStory[]>>;
}

const useStorySortingAndFiltering = (stories: ClientStory[]): StorySortingAndFiltering => {
  const [filterQuery, setFilterQuery] = useState('');
  const [sorting, setSorting] = useState(defaultSorting);
  const [sortedStories, setSortedStories] = useState(stories);
  useEffect(() => {
    setSortedStories(sortAndFilterStories(stories, sorting.comp, filterQuery));
  }, [stories, sorting, filterQuery]);

  return {filterQuery, setFilterQuery, sorting, setSorting, sortedStories, setSortedStories};
};

export default useStorySortingAndFiltering;
