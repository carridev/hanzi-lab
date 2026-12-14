import { dictionary } from './dictionary.svelte';
import { sortEntries, type Entry, type SortBy } from './lists';
import { lists } from './lists.svelte';
import { load, save } from './storage';

const SORT_KEY = 'hanzilab:list-sort';
export const loadSort = () => load<SortBy>(SORT_KEY, 'date');
export const saveSort = (by: SortBy) => save(SORT_KEY, by);

/** Las palabras de una lista, ordenadas y con sus datos del diccionario. */
export function entriesOf(listId: string, by: SortBy): Entry[] {
  const entries = lists.itemsOf(listId).map((item): Entry => {
    const word = dictionary.readings(item.simp).find((w) => w.pinyinNum === item.pinyinNum);
    return word ? { item, word } : { item };
  });
  return sortEntries(entries, by);
}
