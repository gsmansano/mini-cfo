export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SearchOption {
  value: string;
  label: string;
}

export interface SearchGroup<T extends SearchOption = SearchOption> {
  label: string;
  options: T[];
}

export function filterGroups<T extends SearchOption>(groups: SearchGroup<T>[], query: string): SearchGroup<T>[] {
  const key = searchKey(query);
  if (!key) return groups;
  const result: SearchGroup<T>[] = [];
  for (const group of groups) {
    if (searchKey(group.label).includes(key)) {
      result.push(group);
      continue;
    }
    const options = group.options.filter((option) => searchKey(option.label).includes(key));
    if (options.length > 0) result.push({ ...group, options });
  }
  return result;
}
