#!/usr/bin/env python3
"""Simple Python benchmark for testing"""

import time

def fibonacci(n):
    """Calculate fibonacci number"""
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

def process_data(iterations):
    """Process data with fibonacci calculations"""
    results = []
    for i in range(iterations):
        results.append(fibonacci(20))
    return results

if __name__ == '__main__':
    print('Starting Python benchmark...')
    start_time = time.time()
    results = process_data(100)
    duration = int((time.time() - start_time) * 1000)
    print(f'Completed in {duration}ms')
    print(f'Processed {len(results)} items')

