/**
 * PRIORITY QUEUE (BINARY MAX-HEAP) IMPLEMENTATION
 * Engine: E2 — DSA Engine
 * Module: Priority Queue
 *
 * Description:
 * Implements a Max-Heap Priority Queue with secondary FIFO tie-breaking.
 * Higher priority integers (e.g., Staff Priority = 10, Emergency = 20) are
 * served before regular student entries (Priority = 0).
 *
 * Tie-Breaking Strategy:
 * When two items have identical priority values, a monotonically increasing
 * sequence counter preserves strict First-Come, First-Served (FIFO) ordering.
 *
 * Complexity Analysis:
 * - Enqueue (Insert): O(log N)
 * - Dequeue (Extract-Max): O(log N)
 * - Peek: O(1)
 * - Space Complexity: O(N) array-backed binary tree
 */

class PriorityItem {
  constructor(data, priority, sequence) {
    this.data = data;
    this.priority = priority;
    this.sequence = sequence; // Monotonic counter for FIFO tie-breaker
  }
}

export class PriorityQueue {
  constructor() {
    this.heap = [];
    this.sequenceCounter = 0;
  }

  /**
   * Compares two items.
   * Returns positive if a has higher precedence than b, negative if b > a, 0 if equal.
   */
  _compare(a, b) {
    if (a.priority !== b.priority) {
      return a.priority - b.priority; // Higher priority wins
    }
    // Equal priority: Lower sequence counter was enqueued earlier (FIFO)
    return b.sequence - a.sequence;
  }

  _swap(i, j) {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
  }

  _parent(i) {
    return Math.floor((i - 1) / 2);
  }

  _leftChild(i) {
    return 2 * i + 1;
  }

  _rightChild(i) {
    return 2 * i + 2;
  }

  _siftUp(i) {
    while (i > 0 && this._compare(this.heap[i], this.heap[this._parent(i)]) > 0) {
      const parentIdx = this._parent(i);
      this._swap(i, parentIdx);
      i = parentIdx;
    }
  }

  _siftDown(i) {
    let maxIdx = i;
    const left = this._leftChild(i);
    const right = this._rightChild(i);
    const n = this.heap.length;

    if (left < n && this._compare(this.heap[left], this.heap[maxIdx]) > 0) {
      maxIdx = left;
    }

    if (right < n && this._compare(this.heap[right], this.heap[maxIdx]) > 0) {
      maxIdx = right;
    }

    if (i !== maxIdx) {
      this._swap(i, maxIdx);
      this._siftDown(maxIdx);
    }
  }

  /**
   * Enqueues an element with a specified priority.
   * @param {any} data
   * @param {number} [priority=0] - Numerical priority (higher = processed earlier)
   */
  enqueue(data, priority = 0) {
    if (data === undefined || data === null) {
      throw new Error('Cannot enqueue null or undefined data.');
    }

    const numericPriority = Number(priority) || 0;
    const item = new PriorityItem(data, numericPriority, this.sequenceCounter++);
    this.heap.push(item);
    this._siftUp(this.heap.length - 1);
    return this.heap.length;
  }

  /**
   * Removes and returns the highest priority item.
   * @returns {any|null}
   */
  dequeue() {
    if (this.isEmpty()) {
      return null;
    }

    if (this.heap.length === 1) {
      return this.heap.pop().data;
    }

    const root = this.heap[0];
    this.heap[0] = this.heap.pop();
    this._siftDown(0);
    return root.data;
  }

  /**
   * Peeks at the highest priority item without removal.
   * @returns {any|null}
   */
  peek() {
    if (this.isEmpty()) {
      return null;
    }
    return this.heap[0].data;
  }

  peekPriority() {
    if (this.isEmpty()) {
      return null;
    }
    return this.heap[0].priority;
  }

  size() {
    return this.heap.length;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  clear() {
    this.heap = [];
    this.sequenceCounter = 0;
  }

  /**
   * Returns a copy of all items ordered by priority (drain order without mutating heap).
   * @returns {{ data: any, priority: number, sequence: number }[]}
   */
  toArray() {
    // Clone heap to simulate extraction
    const clone = new PriorityQueue();
    clone.heap = this.heap.map(
      (item) => new PriorityItem(item.data, item.priority, item.sequence)
    );
    clone.sequenceCounter = this.sequenceCounter;

    const result = [];
    while (!clone.isEmpty()) {
      const top = clone.heap[0];
      clone.dequeue();
      result.push({
        data: top.data,
        priority: top.priority,
        sequence: top.sequence,
      });
    }
    return result;
  }
}

export default PriorityQueue;

