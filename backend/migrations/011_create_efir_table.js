/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('efirs', function(table) {
    // Primary key
    table.increments('id').primary();
    
    // FIR identification
    table.string('fir_number', 50).notNullable().unique();
    table.string('reference_id', 100).notNullable().unique();
    
    // User information
    table.integer('user_id').unsigned().notNullable();
    table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE');
    
    // Incident details
    table.string('incident_type', 100).notNullable();
    table.text('incident_description').notNullable();
    table.timestamp('incident_date_time').notNullable();
    table.string('incident_location', 500).notNullable();
    table.decimal('incident_latitude', 10, 8).nullable();
    table.decimal('incident_longitude', 11, 8).nullable();
    
    // Complainant information
    table.string('complainant_name', 200).notNullable();
    table.string('complainant_phone', 20).notNullable();
    table.string('complainant_email', 255).nullable();
    table.text('complainant_address').notNullable();
    table.string('complainant_id_type', 50).nullable(); // Passport, Aadhar, etc.
    table.string('complainant_id_number', 100).nullable();
    
    // Accused information (if known)
    table.json('accused_details').nullable(); // Array of accused persons
    
    // Witness information
    table.json('witness_details').nullable(); // Array of witnesses
    
    // Evidence and attachments
    table.json('evidence_files').nullable(); // Array of file paths/URLs
    table.json('evidence_descriptions').nullable(); // Descriptions for each evidence
    
    // Police station and jurisdiction
    table.string('police_station', 200).notNullable();
    table.string('jurisdiction', 200).notNullable();
    table.string('district', 100).notNullable();
    table.string('state', 100).notNullable();
    
    // FIR status and processing
    table.enum('status', [
      'draft',
      'submitted',
      'under_review',
      'registered',
      'under_investigation',
      'closed',
      'rejected'
    ]).defaultTo('draft');
    
    table.string('assigned_officer_id', 100).nullable();
    table.string('assigned_officer_name', 200).nullable();
    table.text('status_remarks').nullable();
    table.timestamp('submitted_at').nullable();
    table.timestamp('registered_at').nullable();
    table.timestamp('closed_at').nullable();
    
    // Priority and urgency
    table.enum('priority', ['low', 'medium', 'high', 'urgent']).defaultTo('medium');
    table.boolean('is_emergency').defaultTo(false);
    
    // Additional information
    table.json('additional_info').nullable(); // Any additional structured data
    table.text('internal_notes').nullable(); // For police internal use
    
    // Audit fields
    table.timestamps(true, true); // created_at, updated_at
    table.string('created_by', 100).nullable();
    table.string('updated_by', 100).nullable();
    
    // Indexes for better performance
    table.index(['user_id']);
    table.index(['fir_number']);
    table.index(['status']);
    table.index(['incident_date_time']);
    table.index(['police_station']);
    table.index(['district', 'state']);
    table.index(['created_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('efirs');
};