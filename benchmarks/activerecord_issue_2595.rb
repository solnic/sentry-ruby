#!/usr/bin/env ruby
# frozen_string_literal: true

# Benchmark for Issue #2595: ActiveRecord overhead in sentry-rails 5.17.0+
#
# This benchmark reproduces the performance regression reported in:
# https://github.com/getsentry/sentry-ruby/issues/2595
#
# The issue reports that upgrading from sentry-rails 5.16.1 to 5.17.0 causes
# ActiveRecord operations to become ~30% slower. The regression is caused by
# the new Metrics feature introduced in 5.17.0 which starts an aggregator thread.
#
# This benchmark makes HTTP requests to a Rails app server to test real-world performance.
#
# Environment variables:
#   ITERATIONS - Number of iterations to run (default: 100)
#   RAILS_APP_URL - URL of the Rails app (default: http://localhost:4000)

require 'net/http'
require 'json'
require 'uri'

# Configuration
ITERATIONS = ENV.fetch('ITERATIONS', '1000').to_i
RAILS_APP_URL = ENV.fetch('RAILS_APP_URL', 'http://localhost:4000')

puts "=" * 60
puts "ActiveRecord Benchmark - Issue #2595"
puts "=" * 60
puts "Iterations: #{ITERATIONS}"
puts "Rails App URL: #{RAILS_APP_URL}"
puts "=" * 60

# Test connection to Rails app
begin
  uri = URI("#{RAILS_APP_URL}/health")
  response = Net::HTTP.get_response(uri)
  if response.code == '200'
    puts "✓ Rails app is running"
  else
    puts "✗ Rails app health check failed: #{response.code}"
    exit 1
  end
rescue => e
  puts "✗ Cannot connect to Rails app: #{e.message}"
  exit 1
end

# Warmup
puts "\nWarming up..."
5.times do
  Net::HTTP.get_response(URI("#{RAILS_APP_URL}/posts"))
end

puts "\nStarting benchmark with #{ITERATIONS} iterations..."

# Run benchmark - simulate real-world ActiveRecord operations via HTTP
start_time = Time.now
errors = 0

ITERATIONS.times do |i|
  begin
    # Scenario 1: GET /posts - Query with includes (tests N+1 prevention + Sentry tracing)
    Net::HTTP.get_response(URI("#{RAILS_APP_URL}/posts"))

    # Scenario 2: GET /posts/1 - Simple find (tests basic query + Sentry span creation)
    Net::HTTP.get_response(URI("#{RAILS_APP_URL}/posts/1"))

    # Scenario 3: POST /posts - Create (tests INSERT + Sentry transaction tracking)
    uri = URI("#{RAILS_APP_URL}/posts")
    http = Net::HTTP.new(uri.host, uri.port)
    request = Net::HTTP::Post.new(uri.path, { 'Content-Type' => 'application/json' })
    request.body = { title: "Benchmark #{i}", content: "Testing" }.to_json
    http.request(request)

    # Scenario 4: PUT /posts/1 - Update (tests UPDATE + Sentry overhead)
    uri = URI("#{RAILS_APP_URL}/posts/1")
    http = Net::HTTP.new(uri.host, uri.port)
    request = Net::HTTP::Put.new(uri.path, { 'Content-Type' => 'application/json' })
    request.body = { title: "Updated #{i}" }.to_json
    http.request(request)

    # Scenario 5: GET /posts/stats - Count queries (tests aggregate queries)
    Net::HTTP.get_response(URI("#{RAILS_APP_URL}/posts/stats"))

  rescue => e
    errors += 1
    puts "  Error on iteration #{i + 1}: #{e.message}" if errors <= 5
  end

  # Print progress every 100 iterations
  if (i + 1) % 100 == 0
    puts "  Completed #{i + 1}/#{ITERATIONS} iterations"
  end
end

end_time = Time.now
duration = end_time - start_time

puts "\n" + "=" * 60
puts "Benchmark Complete"
puts "=" * 60
puts "Total time: #{duration.round(3)}s"
puts "Average per iteration: #{(duration / ITERATIONS * 1000).round(3)}ms"
puts "Errors: #{errors}"
puts "=" * 60

