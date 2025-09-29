#!/usr/bin/env ruby
# Simple test to verify GC stats tracking

1000.times do
  Array.new(100) { Object.new }
end

puts "Test completed successfully"

