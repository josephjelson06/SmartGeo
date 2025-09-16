/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('push_tokens', function(table) {
    // Primary key
    table.string('id', 50).primary();
    
    // Foreign key to users table
    table.integer('userId').notNullable();
    table.foreign('userId').references('id').inTable('users').onDelete('CASCADE');
    
    // Push token details
    table.text('token').notNullable();
    table.enum('deviceType', ['ios', 'android']).notNullable();
    
    // Status
    table.boolean('isActive').defaultTo(true);
    
    // Timestamps
    table.timestamp('createdAt').defaultTo(knex.fn.now());
    table.timestamp('updatedAt').defaultTo(knex.fn.now());
    
    // Indexes
    table.index(['userId']);
    table.index(['isActive']);
    table.index(['deviceType']);
    table.unique(['userId', 'token']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('push_tokens');
};