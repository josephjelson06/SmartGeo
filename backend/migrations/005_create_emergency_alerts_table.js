/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('emergency_alerts', function(table) {
    // Primary key
    table.increments('id').primary();
    
    // Foreign key to users table
    table.integer('user_id').notNullable();
    table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE');
    
    // Emergency type and severity
    table.enum('type', [
      'panic_button',
      'medical_emergency',
      'accident',
      'crime',
      'natural_disaster',
      'lost',
      'harassment',
      'theft',
      'fire',
      'other'
    ]).notNullable();
    
    table.enum('severity', ['low', 'medium', 'high', 'critical']).notNullable();
    table.enum('status', [
      'active',
      'acknowledged',
      'responding',
      'resolved',
      'false_alarm',
      'cancelled'
    ]).defaultTo('active');
    
    // Location information
    table.decimal('latitude', 10, 8).notNullable();
    table.decimal('longitude', 11, 8).notNullable();
    table.decimal('accuracy', 8, 2).nullable();
    table.string('address', 500).nullable();
    table.string('landmark', 255).nullable();
    
    // Emergency details
    table.string('title', 255).notNullable();
    table.text('description').nullable();
    table.json('additional_info').nullable(); // Medical conditions, injuries, etc.
    
    // Contact and response information
    table.json('emergency_contacts_notified').nullable(); // Which contacts were notified
    table.json('responders_assigned').nullable(); // Assigned emergency responders
    table.json('response_timeline').nullable(); // Timeline of response actions
    
    // Media attachments
    table.json('attachments').nullable(); // Photos, videos, audio recordings
    table.string('voice_note_url', 500).nullable();
    
    // Automatic detection
    table.boolean('auto_detected').defaultTo(false);
    table.string('detection_method', 100).nullable(); // fall_detection, crash_detection, etc.
    table.decimal('confidence_score', 5, 2).nullable(); // AI confidence in auto-detection
    
    // Response tracking
    table.timestamp('acknowledged_at').nullable();
    table.uuid('acknowledged_by').nullable(); // User ID of responder
    table.timestamp('response_started_at').nullable();
    table.timestamp('arrived_at_scene').nullable();
    table.timestamp('resolved_at').nullable();
    
    // Resolution details
    table.text('resolution_notes').nullable();
    table.enum('resolution_type', [
      'self_resolved',
      'emergency_services',
      'local_help',
      'false_alarm',
      'no_response_needed'
    ]).nullable();
    
    // Emergency services integration
    table.string('emergency_service_ticket_id', 255).nullable();
    table.json('emergency_services_contacted').nullable(); // Police, ambulance, fire, etc.
    table.timestamp('emergency_services_notified_at').nullable();
    table.timestamp('emergency_services_arrived_at').nullable();
    
    // Device and context information
    table.string('device_id', 255).nullable();
    table.decimal('battery_level', 5, 2).nullable();
    table.boolean('network_available').nullable();
    table.string('network_type', 50).nullable(); // wifi, 4g, 5g, etc.
    
    // Privacy and sharing
    table.boolean('share_with_community').defaultTo(false);
    table.boolean('anonymous_report').defaultTo(false);
    
    // Follow-up and feedback
    table.integer('user_rating').nullable(); // 1-5 rating of response
    table.text('user_feedback').nullable();
    table.boolean('follow_up_required').defaultTo(false);
    table.timestamp('follow_up_scheduled_at').nullable();
    
    // Analytics and learning
    table.json('analytics_data').nullable(); // Data for improving emergency response
    table.boolean('used_for_training').defaultTo(true); // Can be used for AI training
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['user_id']);
    table.index(['type']);
    table.index(['severity']);
    table.index(['status']);
    table.index(['latitude', 'longitude']);
    table.index(['auto_detected']);
    table.index(['acknowledged_at']);
    table.index(['resolved_at']);
    table.index(['created_at']);
    table.index(['emergency_service_ticket_id']);
    
    // Composite indexes for common queries
    table.index(['user_id', 'status']);
    table.index(['user_id', 'created_at']);
    table.index(['type', 'severity']);
    table.index(['status', 'created_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTableIfExists('emergency_alerts');
};