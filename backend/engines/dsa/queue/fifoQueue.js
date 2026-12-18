/**
 * FIFO QUEUE IMPLEMENTATION
 * Engine: E2 — DSA Engine
 * Module: Queue Engine
 *
 * Description:
 * First-In, First-Out (FIFO) Queue data structure implemented using a Singly
 * Linked List with head and tail pointers. This guarantees strict O(1) time
 * complexity for both enqueue and dequeue operations, avoiding the O(N) penalty
 * of standard Array.shift() operations.
 *
 * Core Operations:
 * - enqueue(item): Appends to tail — O(1)
 * - dequeue(): Removes from head — O(1)
 * - peek(): Returns front item without removal — O(1)
 * - isEmpty(): Returns boolean — O(1)
 * - size(): Returns element count — O(1)
 */

class QueueNode {
  constructor(value) {
    this.value = value;
    this.next = null;
  }
}

export class FIFOQueue {
  constructor() {
    this.head = null;
    this.tail = null;
    this._size = 0;
  }

  /**
   * Adds an item to the end of the queue.
   * @param {any} item
   * @returns {number} New size of queue
   */
  enqueue(item) {
    if (item === undefined || item === null) {
      throw new Error('Cannot enqueue null or undefined item.');
    }

    const newNode = new QueueNode(item);

    if (this.tail) {
      this.tail.next = newNode;
      this.tail = newNode;
    } else {
      this.head = newNode;
      this.tail = newNode;
    }

    this._size++;
    return this._size;
  }

  /**
   * Removes and returns the item at the front of the queue.
   * @returns {any|null} The dequeued item or null if empty
   */
  dequeue() {
    if (this.isEmpty()) {
      return null;
    }

    const removedValue = this.head.value;
    this.head = this.head.next;

    if (!this.head) {
      this.tail = null;
    }

    this._size--;
    return removedValue;
  }

  /**
   * Returns the item at the front without removing it.
   * @returns {any|null}
   */
  peek() {
    if (this.isEmpty()) {
      return null;
    }
    return this.head.value;
  }

  /**
   * Checks if queue is empty.
   * @returns {boolean}
   */
  isEmpty() {
    return this._size === 0;
  }

  /**
   * Returns the count of items in the queue.
   * @returns {number}
   */
  size() {
    return this._size;
  }

  /**
   * Empties the queue.
   */
  clear() {
    this.head = null;
    this.tail = null;
    this._size = 0;
  }

  /**
   * Converts the queue to an ordered array (front to back).
   * @returns {any[]}
   */
  toArray() {
    const items = [];
    let current = this.head;
    while (current) {
      items.push(current.value);
      current = current.next;
    }
    return items;
  }

  /**
   * Populates queue from an ordered array.
   * @param {any[]} array
   */
  static fromArray(array) {
    const queue = new FIFOQueue();
    if (Array.isArray(array)) {
      for (const item of array) {
        queue.enqueue(item);
      }
    }
    return queue;
  }
}

export default FIFOQueue;

