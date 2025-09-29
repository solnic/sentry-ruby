#!/usr/bin/env ruby
# Simple Ruby benchmark for testing
# This simulates a CPU-intensive operation

def fibonacci(n)
  return n if n <= 1
  fibonacci(n - 1) + fibonacci(n - 2)
end

def process_data(iterations)
  results = []
  iterations.times do |i|
    results << fibonacci(20)
  end
  results
end

# Run the benchmark
puts 'Starting Ruby benchmark...'
start_time = Time.now
results = process_data(100)
duration = ((Time.now - start_time) * 1000).to_i
puts "Completed in #{duration}ms"
puts "Processed #{results.length} items"

