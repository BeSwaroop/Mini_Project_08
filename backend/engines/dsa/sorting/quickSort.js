/**
 * QUICK SORT IMPLEMENTATION
 * Engine: E2 — DSA Engine
 * Module: Sorting Engine
 *
 * Algorithm Description:
 * Divide-and-conquer sorting algorithm. Selects a 'pivot' element, partitions
 * the remaining elements into two sub-arrays (those smaller than the pivot and
 * those greater than or equal to the pivot), and recursively sorts the sub-arrays.
 *
 * Properties:
 * - Unstable in basic forms, but 3-way partition handles equal keys in O(N).
 * - High cache efficiency and low constant factor.
 *
 * Complexity Analysis:
 * - Time Complexity:
 *     - Best Case:    O(N log N) (balanced partitions)
 *     - Average Case: O(N log N)
 *     - Worst Case:   O(N^2) (mitigated using middle/median pivot strategy)
 * - Space Complexity: O(log N) auxiliary stack space for recursion.
 */

/**
 * Pure Quick Sort implementation using a middle pivot strategy.
 * Does not mutate the source array.
 *
 * @template T
 * @param {T[]} array - Input array
 * @param {(a: T, b: T) => number} compareFn - Comparator function
 * @returns {T[]} Sorted copy of the array
 */
export function quickSort(array, compareFn) {
  if (!Array.isArray(array)) {
    throw new TypeError('QuickSort expects an array input.');
  }

  // Base cases: 0 or 1 element is already sorted
  if (array.length <= 1) {
    return [...array];
  }

  // Choose middle element as pivot to prevent worst-case on pre-sorted data
  const pivotIndex = Math.floor(array.length / 2);
  const pivot = array[pivotIndex];

  const less = [];
  const equal = [];
  const greater = [];

  for (let i = 0; i < array.length; i++) {
    const item = array[i];
    const comparison = compareFn(item, pivot);

    if (comparison < 0) {
      less.push(item);
    } else if (comparison > 0) {
      greater.push(item);
    } else {
      equal.push(item);
    }
  }

  return [
    ...quickSort(less, compareFn),
    ...equal,
    ...quickSort(greater, compareFn),
  ];
}

export default quickSort;

