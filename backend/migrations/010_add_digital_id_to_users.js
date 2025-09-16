/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.alterTable('users', function(table) {
    // Digital ID fields
    table.string('digital_id', 50).nullable().unique();
    table.text('qr_code_data').nullable(); // Base64 encoded QR code
    table.timestamp('digital_id_issued_at').nullable();
    table.timestamp('digital_id_expires_at').nullable();
    table.boolean('digital_id_active').defaultTo(false);
    table.string('digital_id_type', 20).defaultTo('standard'); // standard, premium, vip
    table.json('digital_id_metadata').nullable(); // Additional metadata
    
    // Indexes
    table.index(['digital_id']);
    table.index(['digital_id_active']);
    table.index(['digital_id_expires_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.alterTable('users', function(table) {
    table.dropColumn('digital_id');
    table.dropColumn('qr_code_data');
    table.dropColumn('digital_id_issued_at');
    table.dropColumn('digital_id_expires_at');
    table.dropColumn('digital_id_active');
    table.dropColumn('digital_id_type');
    table.dropColumn('digital_id_metadata');
  });
};