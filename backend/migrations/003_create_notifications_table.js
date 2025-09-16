/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('notifications', function(table) {
    // Primary key
    table.increments('id').primary();
    
    // Foreign key to users table
    table.integer('user_id').notNullable();
    table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE');
    
    // Notification content
    table.string('title', 255).notNullable();
    table.text('message').notNullable();
    table.enum('type', [
      'emergency_alert',
      'geofence_violation',
      'location_update',
      'system_notification',
      'security_alert',
      'marketing',
      'reminder',
      'weather_alert',
      'travel_advisory'
    ]).notNullable();
    
    // Priority and urgency
    table.enum('priority', ['low', 'medium', 'high', 'critical']).defaultTo('medium');
    table.boolean('is_urgent').defaultTo(false);
    
    // Notification status
    table.boolean('is_read').defaultTo(false);
    table.timestamp('read_at').nullable();
    table.boolean('is_sent').defaultTo(false);
    table.timestamp('sent_at').nullable();
    
    // Delivery channels
    table.boolean('send_email').defaultTo(false);
    table.boolean('send_sms').defaultTo(false);
    table.boolean('send_push').defaultTo(true);
    table.boolean('send_in_app').defaultTo(true);
    
    // Delivery status
    table.boolean('email_sent').defaultTo(false);
    table.boolean('sms_sent').defaultTo(false);
    table.boolean('push_sent').defaultTo(false);
    table.timestamp('email_sent_at').nullable();
    table.timestamp('sms_sent_at').nullable();
    table.timestamp('push_sent_at').nullable();
    
    // Additional data
    table.json('data').nullable(); // Additional notification data
    table.json('actions').nullable(); // Available actions for the notification
    table.string('deep_link', 500).nullable(); // Deep link for mobile apps
    table.string('image_url', 500).nullable();
    table.string('icon', 100).nullable();
    
    // Scheduling
    table.timestamp('scheduled_for').nullable();
    table.timestamp('expires_at').nullable();
    
    // Tracking
    table.boolean('is_clicked').defaultTo(false);
    table.timestamp('clicked_at').nullable();
    table.string('click_action', 255).nullable();
    
    // Related entities
    table.uuid('related_entity_id').nullable(); // ID of related entity (emergency, geofence, etc.)
    table.string('related_entity_type', 100).nullable(); // Type of related entity
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['user_id']);
    table.index(['type']);
    table.index(['priority']);
    table.index(['is_read']);
    table.index(['is_sent']);
    table.index(['is_urgent']);
    table.index(['scheduled_for']);
    table.index(['expires_at']);
    table.index(['created_at']);
    table.index(['related_entity_id', 'related_entity_type']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTableIfExists('notifications');
};