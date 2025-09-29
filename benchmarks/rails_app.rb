#!/usr/bin/env ruby
# frozen_string_literal: true

# Rails app server for ActiveRecord benchmark
# This runs a minimal Rails app with ActiveRecord operations

# Clean up environment to avoid conflicts
ENV.delete('BUNDLE_GEMFILE')
ENV.delete('RUBYOPT')

# Clear load path of any parent directory gems
original_load_path = $LOAD_PATH.dup
$LOAD_PATH.clear
$LOAD_PATH.concat(original_load_path.reject { |path| path.include?('/workspace/sentry/sentry-') && !path.include?('/sdks/') })

require 'bundler/inline'

gemfile(true) do  # true = auto-require all gems
  source 'https://rubygems.org'

  # Use SDK from workspace-relative path
  # When workspace is /workspace/sentry and --workspace is ./tmp,
  # SDKs are in tmp/sdks/sentry-ruby
  sdk_base = ENV.fetch('SDK_PATH', 'tmp/sdks/sentry-ruby')

  gem 'sentry-ruby', path: "#{sdk_base}/sentry-ruby"
  gem 'sentry-rails', path: "#{sdk_base}/sentry-rails"
  gem 'rails', '~> 8.0'
  gem 'sqlite3', '~> 2.0'
  gem 'puma', '~> 6.0'
end

# Configuration
SENTRY_ENABLED = ENV.fetch('SENTRY_ENABLED', 'true') == 'true'
SENTRY_METRICS_ENABLED = ENV.fetch('SENTRY_METRICS_ENABLED', 'false') == 'true'
PORT = ENV.fetch('PORT', '4000').to_i

# Setup Rails environment
ENV["RAILS_ENV"] = "production"

require "rails"
require "active_record"
require "action_controller/railtie"

# Configure ActiveRecord
ActiveRecord::Base.logger = Logger.new(nil)
ActiveRecord::Base.establish_connection(adapter: "sqlite3", database: "/tmp/benchmark_db.sqlite3")

# Define minimal Rails app
class BenchmarkApp < Rails::Application
  config.hosts = nil
  config.secret_key_base = "benchmark_secret"
  config.eager_load = false
  config.logger = Logger.new($stdout)
  config.log_level = :info
  config.api_only = true
  config.force_ssl = false
end

# Initialize Sentry if enabled
if SENTRY_ENABLED
  require 'sentry-rails'

  BenchmarkApp.initializer :configure_sentry do
    Sentry.init do |config|
      config.dsn = "http://12345:67890@sentry.localdomain:3000/sentry/42"
      config.background_worker_threads = 0
      config.transport.transport_class = Sentry::DummyTransport
      config.metrics.enabled = SENTRY_METRICS_ENABLED
      config.traces_sample_rate = 1.0
      config.breadcrumbs_logger = %i[active_support_logger http_logger]
      config.include_local_variables = true
      config.send_modules = false
    end
  end
end

# Initialize the app
BenchmarkApp.initialize!
Rails.application = BenchmarkApp

# Define ActiveRecord models
ActiveRecord::Schema.define do
  create_table :posts, force: true do |t|
    t.string :title, null: false
    t.text :content
    t.timestamps
  end

  create_table :comments, force: true do |t|
    t.integer :post_id, null: false
    t.text :body
    t.timestamps
  end
end

class Post < ActiveRecord::Base
  has_many :comments
end

class Comment < ActiveRecord::Base
  belongs_to :post
end

# Seed some data
10.times do |i|
  post = Post.create!(title: "Post #{i}", content: "Content for post #{i}")
  5.times do |j|
    post.comments.create!(body: "Comment #{j} on post #{i}")
  end
end

# Define controllers
class ApplicationController < ActionController::Base
  before_action :set_cors_headers

  def set_cors_headers
    headers['Access-Control-Allow-Origin'] = '*'
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
  end
end

class HealthController < ApplicationController
  def index
    render json: { status: 'ok', timestamp: Time.now.iso8601 }
  end
end

class PostsController < ApplicationController
  # GET /posts - List all posts with comments (tests N+1 prevention)
  def index
    posts = Post.includes(:comments).all.to_a
    render json: {
      count: posts.size,
      posts: posts.map { |p| { id: p.id, title: p.title, comments_count: p.comments.size } }
    }
  end

  # GET /posts/:id - Get single post (tests simple find)
  def show
    post = Post.find(params[:id])
    render json: {
      id: post.id,
      title: post.title,
      content: post.content,
      comments: post.comments.map { |c| { id: c.id, body: c.body } }
    }
  end

  # POST /posts - Create new post (tests INSERT)
  def create
    post = Post.create!(
      title: params[:title] || "New Post",
      content: params[:content] || "Content"
    )
    render json: { id: post.id, title: post.title }, status: :created
  end

  # PUT /posts/:id - Update post (tests UPDATE)
  def update
    post = Post.find(params[:id])
    post.update!(
      title: params[:title] || post.title,
      content: params[:content] || post.content
    )
    render json: { id: post.id, title: post.title }
  end

  # GET /posts/stats - Get counts (tests aggregate queries)
  def stats
    render json: {
      posts_count: Post.count,
      comments_count: Comment.count
    }
  end
end

# Define routes
BenchmarkApp.routes.draw do
  get '/health', to: 'health#index'

  resources :posts, only: [:index, :show, :create, :update] do
    collection do
      get :stats
    end
  end
end

# Start server
if __FILE__ == $0
  require "rack"
  require "rack/handler/puma"

  puts "=" * 60
  puts "Starting Rails Benchmark Server"
  puts "=" * 60
  puts "Port: #{PORT}"
  puts "Sentry enabled: #{SENTRY_ENABLED}"
  puts "Metrics enabled: #{SENTRY_METRICS_ENABLED}" if SENTRY_ENABLED
  puts "=" * 60

  Rack::Handler::Puma.run(BenchmarkApp, Host: "0.0.0.0", Port: PORT)
end

