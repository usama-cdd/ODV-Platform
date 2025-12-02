-- Add Popular Car Makes Missing from Our Database
-- Run this to expand our car make coverage to ~95% of common vehicles

-- Check current makes
SELECT 'Current makes in database:' as info;
SELECT make_name FROM vehicle_makes ORDER BY make_name;

-- Add popular makes we're missing
INSERT INTO vehicle_makes (make_name, logo_svg, created_at) VALUES 

-- Japanese Makes
('Subaru', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#003d82"/><g fill="#fff"><circle cx="50" cy="25" r="8"/><circle cx="25" cy="40" r="6"/><circle cx="75" cy="40" r="6"/><circle cx="35" cy="65" r="6"/><circle cx="65" cy="65" r="6"/><circle cx="50" cy="50" r="4"/></g></svg>', NOW()),

('Mazda', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#000"/><path d="M20 50 Q50 20 80 50 Q50 80 20 50" fill="#fff"/></svg>', NOW()),

('Infiniti', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#000"/><path d="M30 20 L50 50 L70 20 M30 80 L50 50 L70 80" stroke="#c0c0c0" stroke-width="3" fill="none"/></svg>', NOW()),

('Acura', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#000"/><path d="M25 75 L50 25 L75 75 M35 65 L65 65" stroke="#fff" stroke-width="4" fill="none"/></svg>', NOW()),

-- American Makes
('Cadillac', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#000"/><path d="M20 30 L50 20 L80 30 L70 70 L30 70 Z" fill="#c0c0c0"/><circle cx="50" cy="45" r="8" fill="#000"/></svg>', NOW()),

('Buick', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#c0c0c0"/><g fill="#8b0000"><circle cx="35" cy="40" r="8"/><circle cx="50" cy="35" r="8"/><circle cx="65" cy="40" r="8"/></g></svg>', NOW()),

('GMC', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#c41e3a"/><text x="50" y="60" text-anchor="middle" fill="#fff" font-family="Arial" font-size="20" font-weight="bold">GMC</text></svg>', NOW()),

('Jeep', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#000"/><g fill="#fff"><circle cx="30" cy="35" r="8"/><circle cx="70" cy="35" r="8"/><rect x="20" y="55" width="60" height="8"/><rect x="25" y="70" width="50" height="6"/></g></svg>', NOW()),

('Ram', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#000"/><path d="M25 60 Q50 30 75 60 Q50 45 25 60" fill="#c0c0c0"/></svg>', NOW()),

-- European Makes
('Volvo', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#000"/><circle cx="50" cy="50" r="25" fill="none" stroke="#fff" stroke-width="3"/><path d="M35 35 L65 65 M65 35 L35 65" stroke="#fff" stroke-width="3"/></svg>', NOW()),

-- Luxury/Performance (for high-end valet services)
('Maserati', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#000"/><path d="M50 20 L30 40 L50 35 L70 40 Z M50 35 L50 80" stroke="#c0c0c0" stroke-width="2" fill="none"/></svg>', NOW()),

('Jaguar', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#000"/><path d="M20 50 Q30 30 50 35 Q70 30 80 50 Q70 70 50 65 Q30 70 20 50" fill="#c0c0c0"/></svg>', NOW()),

('Land Rover', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#006341"/><text x="50" y="45" text-anchor="middle" fill="#fff" font-family="Arial" font-size="12" font-weight="bold">LAND</text><text x="50" y="65" text-anchor="middle" fill="#fff" font-family="Arial" font-size="12" font-weight="bold">ROVER</text></svg>', NOW()),

-- Electric/Modern
('Rivian', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#000"/><path d="M20 40 L50 30 L80 40 L50 70 Z" fill="#00d4aa"/></svg>', NOW()),

('Lucid', '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="45" fill="#000"/><text x="50" y="60" text-anchor="middle" fill="#fff" font-family="Arial" font-size="16" font-weight="bold">LUCID</text></svg>', NOW());

-- Verify the additions
SELECT 'Updated makes count:' as info;
SELECT COUNT(*) as total_makes FROM vehicle_makes;

SELECT 'All makes now in database:' as info;
SELECT make_name FROM vehicle_makes ORDER BY make_name;
