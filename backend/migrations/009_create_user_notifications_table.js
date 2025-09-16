/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('user_notifications', function(table) {
    // Primary key
    table.string('id', 50).primary();
    
    // Foreign key to users table
    table.integer('userId').notNullable();
    table.foreign('userId').references('id').inTable('users').onDelete('CASCADE');
    
    // Notification content
    table.string('title', 255).notNullable();
    table.text('body').notNullable();
    table.json('data').nullable();
    
    // Notification type and priority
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
    table.enum('priority', ['low', 'normal', 'high', 'critical']).defaultTo('normal');
    
    // Read status
    table.boolean('isRead').defaultTo(false);
    table.timestamp('readAt').nullable();
    
    // Delivery status
    table.boolean('isDelivered').defaultTo(false);
    table.timestamp('deliveredAt').nullable();
    
    // Timestamps
    table.timestamp('createdAt').defaultTo(knex.fn.now());
    table.timestamp('updatedAt').defaultTo(knex.fn.now());
    
    // Indexes
    table.index(['userId']);
    table.index(['type']);
    table.index(['priority']);
    table.index(['isRead']);
    table.index(['createdAt']);
    table.index(['userId', 'isRead']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('user_notifications');
};