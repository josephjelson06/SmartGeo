/**
 * Initial database schema migration
 * Creates all necessary tables for the Smart Tourist Safety application
 */

exports.up = function(knex) {
  return knex.schema
    // Users table
    .createTable('users', function(table) {
      table.string('id').primary();
      table.string('email').unique().notNullable();
      table.string('password').notNullable();
      table.string('firstName').notNullable();
      table.string('lastName').notNullable();
      table.string('phone');
      table.date('dateOfBirth');
      table.string('nationality');
      table.string('profilePicture');
      table.boolean('isVerified').defaultTo(false);
      table.boolean('isActive').defaultTo(true);
      table.timestamp('emailVerifiedAt');
      table.timestamp('lastLoginAt');
      table.timestamps(true, true);
    })
    
    // Location history table
    .createTable('location_history', function(table) {
      table.string('id').primary();
      table.string('userId').references('id').inTable('users').onDelete('CASCADE');
      table.decimal('latitude', 10, 8).notNullable();
      table.decimal('longitude', 11, 8).notNullable();
      table.decimal('accuracy');
      table.decimal('altitude');
      table.decimal('speed');
      table.decimal('heading');
      table.timestamp('timestamp');
      table.timestamps(true, true);
      
      table.index(['userId', 'created_at']);
      table.index(['latitude', 'longitude']);
    })
    
    // Emergency alerts table
    .createTable('emergency_alerts', function(table) {
      table.string('id').primary();
      table.string('userId').references('id').inTable('users').onDelete('CASCADE');
      table.string('type').notNullable(); // medical, security, accident, natural_disaster
      table.text('description');
      table.decimal('latitude', 10, 8).notNullable();
      table.decimal('longitude', 11, 8).notNullable();
      table.string('severity').notNullable(); // low, medium, high, critical
      table.string('status').defaultTo('active'); // active, resolved, cancelled
      table.json('contactNumbers');
      table.json('metadata');
      table.boolean('isPublic').defaultTo(true);
      table.timestamp('resolvedAt');
      table.timestamps(true, true);
      
      table.index(['userId', 'status']);
      table.index(['latitude', 'longitude']);
      table.index(['type', 'severity']);
    })
    
    // Geofences table
    .createTable('geofences', function(table) {
      table.string('id').primary();
      table.string('userId').references('id').inTable('users').onDelete('CASCADE');
      table.string('name').notNullable();
      table.text('description');
      table.decimal('centerLatitude', 10, 8).notNullable();
      table.decimal('centerLongitude', 11, 8).notNullable();
      table.decimal('radius').notNullable(); // in meters
      table.string('type').notNullable(); // safe_zone, danger_zone, restricted_area
      table.boolean('isActive').defaultTo(true);
      table.json('alertSettings');
      table.timestamps(true, true);
      
      table.index(['userId', 'isActive']);
      table.index(['centerLatitude', 'centerLongitude']);
    })
    
    // Device tokens table
    .createTable('device_tokens', function(table) {
      table.string('id').primary();
      table.string('userId').references('id').inTable('users').onDelete('CASCADE');
      table.string('token').notNullable();
      table.string('platform').notNullable(); // expo, fcm, apns
      table.string('deviceType'); // ios, android
      table.string('deviceId');
      table.boolean('isActive').defaultTo(true);
      table.timestamps(true, true);
      
      table.unique(['userId', 'token']);
      table.index(['userId', 'isActive']);
    })
    
    // Notification history table
    .createTable('notification_history', function(table) {
      table.string('id').primary();
      table.string('userId').references('id').inTable('users').onDelete('CASCADE');
      table.string('title').notNullable();
      table.text('body');
      table.string('type').notNullable(); // general, emergency, location, system
      table.string('status').notNullable(); // sent, delivered, failed, read
      table.json('data');
      table.timestamp('sentAt');
      table.timestamp('deliveredAt');
      table.timestamp('readAt');
      table.timestamps(true, true);
      
      table.index(['userId', 'type']);
      table.index(['userId', 'status']);
    })
    
    // Location shares table
    .createTable('location_shares', function(table) {
      table.string('id').primary();
      table.string('fromUserId').references('id').inTable('users').onDelete('CASCADE');
      table.string('toUserId').references('id').inTable('users').onDelete('CASCADE');
      table.text('message');
      table.timestamp('expiresAt').notNullable();
      table.boolean('isActive').defaultTo(true);
      table.timestamps(true, true);
      
      table.index(['fromUserId', 'isActive']);
      table.index(['toUserId', 'isActive']);
    })
    
    // User preferences table
    .createTable('user_preferences', function(table) {
      table.string('id').primary();
      table.string('userId').references('id').inTable('users').onDelete('CASCADE').unique();
      table.boolean('pushNotifications').defaultTo(true);
      table.boolean('emergencyAlerts').defaultTo(true);
      table.boolean('locationSharing').defaultTo(true);
      table.boolean('marketingEmails').defaultTo(false);
      table.json('notificationSettings');
      table.timestamps(true, true);
    })
    
    // Digital IDs table
    .createTable('digital_ids', function(table) {
      table.string('id').primary();
      table.string('userId').references('id').inTable('users').onDelete('CASCADE');
      table.string('documentType').notNullable(); // passport, national_id, driver_license
      table.string('documentNumber').notNullable();
      table.string('issuingCountry').notNullable();
      table.date('issueDate');
      table.date('expiryDate');
      table.string('documentImage');
      table.boolean('isVerified').defaultTo(false);
      table.timestamp('verifiedAt');
      table.timestamps(true, true);
      
      table.unique(['userId', 'documentType']);
      table.index(['documentNumber', 'documentType']);
    })
    
    // Refresh tokens table
    .createTable('refresh_tokens', function(table) {
      table.string('id').primary();
      table.string('userId').references('id').inTable('users').onDelete('CASCADE');
      table.string('token').notNullable().unique();
      table.timestamp('expiresAt').notNullable();
      table.boolean('isRevoked').defaultTo(false);
      table.timestamps(true, true);
      
      table.index(['userId', 'isRevoked']);
      table.index(['token']);
    });
};

exports.down = function(knex) {
  return knex.schema
    .dropTableIfExists('refresh_tokens')
    .dropTableIfExists('digital_ids')
    .dropTableIfExists('user_preferences')
    .dropTableIfExists('location_shares')
    .dropTableIfExists('notification_history')
    .dropTableIfExists('device_tokens')
    .dropTableIfExists('geofences')
    .dropTableIfExists('emergency_alerts')
    .dropTableIfExists('location_history')
    .dropTableIfExists('users');
};