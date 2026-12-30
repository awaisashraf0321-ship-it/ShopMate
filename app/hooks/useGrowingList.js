import { useCallback, useEffect, useState } from 'react';
import { firstRows } from '../helpers/lists';

const STEP = 40;

/**
 * Draws a long grouped list a little at a time, so a shop with thousands of
 * entries still opens quickly. Give `onScroll` to the ScrollView; more rows
 * appear before the user reaches the end. Changing `resetKey` (the search or
 * filter) starts again from the top rows.
 */
export const useGrowingList = (groups, resetKey) => {
  const [limit, setLimit] = useState(STEP);
  useEffect(() => setLimit(STEP), [resetKey]);

  const total = groups.reduce((sum, group) => sum + group.children.length, 0);
  const onScroll = useCallback(
    ({ nativeEvent }) => {
      const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
      const below =
        contentSize.height - contentOffset.y - layoutMeasurement.height;
      // These lists have a tall empty space at the end, so start early.
      if (below < layoutMeasurement.height * 2.5) {
        setLimit(current => (current < total ? current + STEP : current));
      }
    },
    [total],
  );

  return { visibleGroups: firstRows(groups, limit), onScroll };
};

export default useGrowingList;
