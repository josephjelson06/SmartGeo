/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('geofence_violations', function(table) {
    // Primary key
    table.increments('id').primary();
    
    // Foreign keys
    table.integer('user_id').notNullable();
    table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE');
    
    table.integer('geofence_id').notNullable();
    table.foreign('geofence_id').references('id').inTable('geofences').onDelete('CASCADE');
    
    // Violation details
    table.enum('violation_type', ['enter', 'exit', 'dwell']).notNullable();
    table.timestamp('occurred_at').notNullable();
    
    // Location information
    table.decimal('latitude', 10, 8).notNullable();
    table.decimal('longitude', 11, 8).notNullable();
    table.decimal('accuracy', 8, 2).nullable();
    table.string('address', 500).nullable();
    
    // Violation context
    table.integer('dwell_duration_minutes').nullable(); // For dwell violations
    table.decimal('distance_from_boundary', 8, 2).nullable(); // Distance in meters
    table.enum('entry_method', ['walking', 'driving', 'public_transport', 'other']).nullable();
    
    // Response and handling
    table.boolean('notification_sent').defaultTo(false);
    table.timestamp('notification_sent_at').nullable();
    table.boolean('emergency_contacts_notified').defaultTo(false);
    table.timestamp('emergency_contacts_notified_at').nullable();
    
    // User response
    table.boolean('acknowledged_by_user').defaultTo(false);
    table.timestamp('acknowledged_at').nullable();
    table.text('user_response').nullable();
    table.enum('user_status', ['safe', 'need_help', 'emergency', 'no_response']).nullable();
    
    // Risk assessment
    table.enum('risk_level', ['low', 'medium', 'high', 'critical']).nullable();
    table.text('risk_factors').nullable();
    table.boolean('requires_follow_up').defaultTo(false);
    
    // Device and context
    table.string('device_id', 255).nullable();
    table.decimal('battery_level', 5, 2).nullable();
    table.boolean('network_available').nullable();
    table.string('weather_conditions', 255).nullable();
    table.enum('time_of_day', ['morning', 'afternoon', 'evening', 'night']).nullable();
    
    // Automatic vs manual
    table.boolean('auto_detected').defaultTo(true);
    table.decimal('detection_confidence', 5, 2).nullable(); // 0-100 confidence score
    
    // Resolution
    table.enum('status', ['open', 'acknowledged', 'resolved', 'false_positive']).defaultTo('open');
    table.timestamp('resolved_at').nullable();
    table.text('resolution_notes').nullable();
    table.uuid('resolved_by').nullable(); // User ID of who resolved it
    
    // Analytics and learning
    table.json('analytics_data').nullable();
    table.boolean('used_for_training').defaultTo(true);
    
    // Related incidents
    table.uuid('emergency_alert_id').nullable(); // If this led to an emergency
    table.foreign('emergency_alert_id').references('id').inTable('emergency_alerts').onDelete('SET NULL');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['user_id']);
    table.index(['geofence_id']);
    table.index(['violation_type']);
    table.index(['occurred_at']);
    table.index(['status']);
    table.index(['risk_level']);
    table.index(['auto_detected']);
    table.index(['emergency_alert_id']);
    table.index(['created_at']);
    
    // Composite indexes
    table.index(['user_id', 'occurred_at']);
    table.index(['geofence_id', 'violation_type']);
    table.index(['user_id', 'geofence_id']);
    table.index(['status', 'occurred_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTableIfExists('geofence_violations');
};