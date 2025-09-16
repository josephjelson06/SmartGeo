/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('geofences', function(table) {
    // Primary key
    table.increments('id').primary();
    
    // Creator and ownership
    table.integer('created_by').notNullable();
    table.foreign('created_by').references('id').inTable('users').onDelete('CASCADE');
    
    // Basic information
    table.string('name', 255).notNullable();
    table.text('description').nullable();
    table.enum('type', [
      'safe_zone',
      'restricted_area',
      'tourist_attraction',
      'emergency_zone',
      'high_crime_area',
      'natural_hazard',
      'custom'
    ]).notNullable();
    
    // Geographic definition
    table.enum('shape', ['circle', 'polygon']).notNullable();
    
    // For circular geofences
    table.decimal('center_latitude', 10, 8).nullable();
    table.decimal('center_longitude', 11, 8).nullable();
    table.decimal('radius', 10, 2).nullable(); // radius in meters
    
    // For polygon geofences
    table.json('polygon_coordinates').nullable(); // Array of [lat, lng] coordinates
    
    // Address and location context
    table.string('address', 500).nullable();
    table.string('city', 100).nullable();
    table.string('state', 100).nullable();
    table.string('country', 100).nullable();
    table.string('postal_code', 20).nullable();
    
    // Geofence properties
    table.enum('priority', ['low', 'medium', 'high', 'critical']).defaultTo('medium');
    table.boolean('is_active').defaultTo(true);
    table.boolean('is_public').defaultTo(false);
    
    // Trigger conditions
    table.boolean('trigger_on_enter').defaultTo(true);
    table.boolean('trigger_on_exit').defaultTo(false);
    table.boolean('trigger_on_dwell').defaultTo(false);
    table.integer('dwell_time_minutes').nullable(); // Minutes to trigger dwell alert
    
    // Alert settings
    table.boolean('send_notification').defaultTo(true);
    table.boolean('send_email').defaultTo(false);
    table.boolean('send_sms').defaultTo(false);
    table.boolean('notify_emergency_contacts').defaultTo(false);
    
    // Custom messages
    table.string('enter_message', 500).nullable();
    table.string('exit_message', 500).nullable();
    table.string('dwell_message', 500).nullable();
    
    // Time-based restrictions
    table.json('active_hours').nullable(); // When geofence is active
    table.json('active_days').nullable(); // Days of week when active
    table.date('start_date').nullable();
    table.date('end_date').nullable();
    
    // Safety and risk information
    table.enum('safety_level', ['very_safe', 'safe', 'moderate', 'risky', 'dangerous']).nullable();
    table.decimal('crime_rate', 5, 2).nullable(); // Crime incidents per 1000 people
    table.json('safety_tips').nullable(); // Array of safety tips
    table.json('emergency_contacts').nullable(); // Local emergency contacts
    
    // Tourist information
    table.json('tourist_info').nullable(); // Attractions, facilities, etc.
    table.string('website', 500).nullable();
    table.string('phone', 20).nullable();
    table.json('operating_hours').nullable();
    table.decimal('rating', 3, 2).nullable(); // 1-5 rating
    table.integer('review_count').defaultTo(0);
    
    // Weather and environmental data
    table.json('weather_alerts').nullable();
    table.json('environmental_hazards').nullable();
    
    // Access control
    table.json('allowed_users').nullable(); // Specific users who can see this geofence
    table.json('allowed_roles').nullable(); // Roles that can see this geofence
    table.boolean('requires_permission').defaultTo(false);
    
    // Analytics and usage
    table.integer('enter_count').defaultTo(0);
    table.integer('exit_count').defaultTo(0);
    table.integer('violation_count').defaultTo(0);
    table.timestamp('last_triggered_at').nullable();
    
    // Integration with external services
    table.string('external_id', 255).nullable(); // ID in external mapping service
    table.string('external_source', 100).nullable(); // google_places, foursquare, etc.
    table.json('external_data').nullable();
    
    // Approval and moderation
    table.enum('status', ['draft', 'pending', 'approved', 'rejected', 'archived']).defaultTo('approved');
    table.uuid('approved_by').nullable();
    table.timestamp('approved_at').nullable();
    table.text('rejection_reason').nullable();
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['created_by']);
    table.index(['type']);
    table.index(['is_active']);
    table.index(['is_public']);
    table.index(['priority']);
    table.index(['safety_level']);
    table.index(['status']);
    table.index(['center_latitude', 'center_longitude']);
    table.index(['city', 'country']);
    table.index(['created_at']);
    table.index(['last_triggered_at']);
    
    // Composite indexes
    table.index(['type', 'is_active']);
    table.index(['is_public', 'is_active']);
    table.index(['created_by', 'type']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTableIfExists('geofences');
};