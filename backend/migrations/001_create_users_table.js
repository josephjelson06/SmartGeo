/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('users', function(table) {
    // Primary key
    table.increments('id').primary();
    
    // Authentication fields
    table.string('email', 255).notNullable().unique();
    table.string('phone', 20).nullable().unique();
    table.string('password', 255).notNullable();
    
    // Personal information
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100).notNullable();
    table.date('date_of_birth').nullable();
    table.enum('gender', ['male', 'female', 'other', 'prefer_not_to_say']).nullable();
    table.string('nationality', 100).nullable();
    table.string('profile_picture', 500).nullable();
    
    // Verification status
    table.boolean('is_email_verified').defaultTo(false);
    table.boolean('is_phone_verified').defaultTo(false);
    table.string('email_verification_token', 255).nullable();
    table.string('phone_verification_token', 10).nullable();
    table.timestamp('email_verification_expires_at').nullable();
    table.timestamp('phone_verification_expires_at').nullable();
    
    // Security
    table.boolean('two_factor_enabled').defaultTo(false);
    table.string('two_factor_secret', 255).nullable();
    table.json('two_factor_backup_codes').nullable();
    table.string('password_reset_token', 255).nullable();
    table.timestamp('password_reset_expires_at').nullable();
    
    // Role and permissions
    table.enum('role', ['tourist', 'guide', 'emergency_responder', 'admin']).defaultTo('tourist');
    table.json('permissions').nullable();
    
    // Emergency and medical information
    table.json('emergency_contacts').nullable(); // Array of contact objects
    table.json('medical_info').nullable(); // Medical information object
    
    // User preferences
    table.json('preferences').nullable(); // User preferences object
    
    // Account status
    table.boolean('is_active').defaultTo(true);
    table.boolean('is_blocked').defaultTo(false);
    table.string('block_reason', 500).nullable();
    table.timestamp('blocked_at').nullable();
    table.timestamp('deleted_at').nullable();
    
    // Login tracking
    table.timestamp('last_login_at').nullable();
    table.string('last_login_ip', 45).nullable();
    table.integer('failed_login_attempts').defaultTo(0);
    table.timestamp('locked_until').nullable();
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['email']);
    table.index(['phone']);
    table.index(['role']);
    table.index(['is_active']);
    table.index(['created_at']);
    table.index(['last_login_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTableIfExists('users');
};