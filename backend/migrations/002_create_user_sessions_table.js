/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('user_sessions', function(table) {
    // Primary key
    table.increments('id').primary();
    
    // Foreign key to users table
    table.integer('user_id').notNullable();
    table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE');
    
    // Session information
    table.string('session_token', 255).notNullable().unique();
    table.string('refresh_token', 255).notNullable().unique();
    table.timestamp('expires_at').notNullable();
    table.timestamp('refresh_expires_at').notNullable();
    
    // Device and location information
    table.string('ip_address', 45).notNullable();
    table.text('user_agent').nullable();
    table.string('device_fingerprint', 255).nullable();
    table.string('device_type', 50).nullable(); // mobile, desktop, tablet
    table.string('browser', 100).nullable();
    table.string('os', 100).nullable();
    table.string('country', 100).nullable();
    table.string('city', 100).nullable();
    
    // Session status
    table.boolean('is_active').defaultTo(true);
    table.timestamp('last_activity_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('logged_out_at').nullable();
    
    // Security flags
    table.boolean('is_suspicious').defaultTo(false);
    table.string('suspicious_reason', 500).nullable();
    table.boolean('force_logout').defaultTo(false);
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['user_id']);
    table.index(['session_token']);
    table.index(['refresh_token']);
    table.index(['expires_at']);
    table.index(['is_active']);
    table.index(['last_activity_at']);
    table.index(['ip_address']);
    table.index(['created_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTableIfExists('user_sessions');
};