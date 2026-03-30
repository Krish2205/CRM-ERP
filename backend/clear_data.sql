-- SQL script to clear all seeded data
DELETE FROM bom_items;
DELETE FROM bom_simple;
DELETE FROM materials;
DELETE FROM users WHERE email != 'admin@test.com';

VACUUM;
