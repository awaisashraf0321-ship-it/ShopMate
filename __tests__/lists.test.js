import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { fetchAllPages, firstRows, matchesSearch } from '../app/helpers/lists';
import { useGrowingList } from '../app/hooks/useGrowingList';

const rowsUpTo = n => Array.from({ length: n }, (_, i) => ({ Id: i + 1 }));

/** A server holding `count` rows that never sends more than `cap` at once. */
const server = (count, cap = Infinity) =>
  jest.fn(async (page, pageSize) => {
    const size = Math.min(pageSize, cap);
    return rowsUpTo(count).slice((page - 1) * size, page * size);
  });

describe('fetchAllPages', () => {
  test.each([0, 1, 10, 11, 200, 201, 1234])('loads all %i rows', async n => {
    expect(await fetchAllPages(server(n))).toEqual(rowsUpTo(n));
  });

  test('loads everything when the server caps the page size', async () => {
    expect(await fetchAllPages(server(95, 10))).toHaveLength(95);
    expect(await fetchAllPages(server(100, 50))).toHaveLength(100);
  });

  test('asks once when the list is short', async () => {
    const fetchPage = server(4);
    await fetchAllPages(fetchPage);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  test('stops, without repeats, if the server ignores the page', async () => {
    const fetchPage = jest.fn(async () => rowsUpTo(30));
    expect(await fetchAllPages(fetchPage)).toHaveLength(30);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  test('fails as a whole when a later page fails', async () => {
    const fetchPage = async page => {
      if (page === 2) throw new Error('NO_INTERNET');
      return rowsUpTo(200);
    };
    await expect(fetchAllPages(fetchPage)).rejects.toThrow('NO_INTERNET');
  });
});

test('matchesSearch ignores case and spaces, and survives blank names', () => {
  expect(matchesSearch(' ahm ', 'Ahmed')).toBe(true);
  expect(matchesSearch('بجلی', 'Bill Expense', 'بجلی کا بل')).toBe(true);
  expect(matchesSearch('ali', null, undefined)).toBe(false);
  expect(matchesSearch('', null)).toBe(true);
});

const groups = [
  { date: 'b', children: rowsUpTo(30), groupedAmount: 300 },
  { date: 'a', children: rowsUpTo(70), groupedAmount: 700 },
];

test('firstRows cuts a day but keeps its full total', () => {
  const cut = firstRows(groups, 40);
  expect(cut.map(g => g.children.length)).toEqual([30, 10]);
  expect(cut[1].groupedAmount).toBe(700);
});

test('useGrowingList shows more on scroll and resets on a new search', () => {
  let list;
  const Probe = ({ search }) => {
    list = useGrowingList(groups, search);
    return null;
  };
  const shown = () =>
    list.visibleGroups.reduce((sum, g) => sum + g.children.length, 0);
  const scrollTo = y =>
    act(() =>
      list.onScroll({
        nativeEvent: {
          contentOffset: { y },
          contentSize: { height: 5000 },
          layoutMeasurement: { height: 600 },
        },
      }),
    );
  let tree;
  act(() => {
    tree = renderer.create(<Probe search="" />);
  });
  expect(shown()).toBe(40);
  scrollTo(0);
  expect(shown()).toBe(40);
  scrollTo(4000);
  scrollTo(4000);
  expect(shown()).toBe(100);
  act(() => tree.update(<Probe search="ali" />));
  expect(shown()).toBe(40);
});
