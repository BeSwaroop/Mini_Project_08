/**
 * MERGE SORT IMPLEMENTATION
 * Engine: E2 — DSA Engine
 * Module: Sorting Engine
 *
 * Algorithm Description:
 * Divide-and-conquer sorting algorithm. It recursively splits the input array
 * into two halves until single-element sub-arrays are reached, and then merges
 * them in sorted order.
 *
 * Properties:
 * - Stable: Preserves the relative order of elements with equal keys.
 * - Out-of-place: Requires additional memory for merging.
 *
 * Complexity Analysis:
 * - Time Complexity:
 *     - Best Case:    O(N log N)
 *     - Average Case: O(N log N)
 *     - Worst Case:   O(N log N)
 * - Space Complexity: O(N) auxiliary space for temp arrays.
 */

/**
 * Merges two sorted sub-arrays into a single sorted array.
 * @template T
 * @param {T[]} left
 * @param {T[]} right
 * @param {(a: T, b: T) => number} compareFn - Negative if a < b, 0 if a === b, positive if a > b
 * @returns {T[]}
 */
function merge(left, right, compareFn) {
  const result = [];
  let i = 0;
  let j = 0;

  while (i < left.length && j < right.length) {
    // Using <= 0 ensures stability (equal elements preserve original order)
    if (compareFn(left[i], right[j]) <= 0) {
      result.push(left[i]);
      i++;
    } else {
      result.push(right[j]);
      j++;
    }
  }

  while (i < left.length) {
    result.push(left[i]);
    i++;
  }

  while (j < right.length) {
    result.push(right[j]);
    j++;
  }

  return result;
}

/**
 * Pure Merge Sort implementation.
 * Does not mutate the source array.
 *
 * @template T
 * @param {T[]} array - Input array
 * @param {(a: T, b: T) => number} compareFn - Comparator function
 * @returns {T[]} Sorted copy of the array
 */
export function mergeSort(array, compareFn) {
  if (!Array.isArray(array)) {
    throw new TypeError('MergeSort expects an array input.');
  }

  // Base case: 0 or 1 element is already sorted
  if (array.length <= 1) {
    return [...array];
  }

  const mid = Math.floor(array.length / 2);
  const left = mergeSort(array.slice(0, mid), compareFn);
  const right = mergeSort(array.slice(mid), compareFn);

  return merge(left, right, compareFn);
}

export default mergeSort;

