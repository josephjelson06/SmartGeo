/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('location_history', function(table) {
    // Primary key
    table.increments('id').primary();
    
    // Foreign key to users table
    table.integer('user_id').notNullable();
    table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE');
    
    // Location coordinates
    table.decimal('latitude', 10, 8).notNullable();
    table.decimal('longitude', 11, 8).notNullable();
    table.decimal('altitude', 8, 2).nullable(); // meters above sea level
    
    // Location accuracy and source
    table.decimal('accuracy', 8, 2).nullable(); // accuracy in meters
    table.decimal('speed', 8, 2).nullable(); // speed in m/s
    table.decimal('heading', 6, 2).nullable(); // direction in degrees (0-360)
    table.enum('source', ['gps', 'network', 'passive', 'manual']).defaultTo('gps');
    
    // Address information (reverse geocoded)
    table.string('address', 500).nullable();
    table.string('street', 255).nullable();
    table.string('city', 100).nullable();
    table.string('state', 100).nullable();
    table.string('country', 100).nullable();
    table.string('postal_code', 20).nullable();
    
    // Place information
    table.string('place_name', 255).nullable();
    table.string('place_type', 100).nullable(); // restaurant, hotel, attraction, etc.
    table.json('place_details').nullable(); // Additional place information
    
    // Context and metadata
    table.enum('activity_type', [
      'stationary',
      'walking',
      'running',
      'cycling',
      'driving',
      'public_transport',
      'flying',
      'unknown'
    ]).nullable();
    
    table.decimal('battery_level', 5, 2).nullable(); // device battery level (0-100)
    table.boolean('is_indoor').nullable();
    table.string('wifi_ssid', 255).nullable();
    table.string('cell_tower_id', 100).nullable();
    
    // Privacy and sharing
    table.boolean('is_private').defaultTo(false);
    table.enum('sharing_level', ['private', 'contacts', 'public']).defaultTo('private');
    
    // Safety context
    table.boolean('is_safe_zone').nullable();
    table.uuid('geofence_id').nullable(); // Reference to geofence if applicable
    table.boolean('is_emergency_location').defaultTo(false);
    table.uuid('emergency_id').nullable(); // Reference to emergency alert if applicable
    
    // Data quality
    table.boolean('is_verified').defaultTo(false);
    table.decimal('confidence_score', 5, 2).nullable(); // 0-100 confidence in location accuracy
    table.json('raw_data').nullable(); // Raw location data from device
    
    // Tracking metadata
    table.string('device_id', 255).nullable();
    table.string('session_id', 255).nullable();
    table.timestamp('recorded_at').notNullable(); // When location was recorded on device
    table.timestamp('received_at').defaultTo(knex.fn.now()); // When server received the data
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes for performance
    table.index(['user_id']);
    table.index(['latitude', 'longitude']);
    table.index(['recorded_at']);
    table.index(['received_at']);
    table.index(['is_emergency_location']);
    table.index(['geofence_id']);
    table.index(['emergency_id']);
    table.index(['activity_type']);
    table.index(['source']);
    table.index(['is_safe_zone']);
    table.index(['created_at']);
    
    // Composite indexes for common queries
    table.index(['user_id', 'recorded_at']);
    table.index(['user_id', 'is_emergency_location']);
    table.index(['user_id', 'geofence_id']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTableIfExists('location_history');
};