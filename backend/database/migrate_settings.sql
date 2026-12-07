-- Idempotent migration for user & system settings
ALTER TABLE users ADD COLUMN IF NOT EXISTS department VARCHAR(120);
ALTER TABLE users ADD COLUMN IF NOT EXISTS ward_zone VARCHAR(120);
ALTER TABLE users ADD COLUMN IF NOT EXISTS preferences JSONB NOT NULL DEFAULT '{"emailAlerts":true,"pushAlerts":true,"statusAlerts":true,"publicProfile":false,"defaultMapView":"grid","compactCards":false}'::jsonb;

CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    description TEXT,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

INSERT INTO system_settings (key, value, description) VALUES
('platform_name', '"ECOVA Civic Response"', 'Public application brand title shown across headers and official receipts'),
('support_email', '"support@ecova.gov"', 'Civic support and grievance contact email'),
('helpline_number', '"1533"', 'Primary 24/7 municipal dispatch helpline number'),
('auto_assign_authorities', 'true', 'Automatically route new citizen reports to matching authority officers'),
('allow_public_registration', 'true', 'Allow citizens to create new accounts on the public registration page'),
('require_photo_evidence', 'true', 'Require photographic evidence when submitting a new civic report'),
('max_upload_mb', '6', 'Maximum allowed image upload file size in megabytes'),
('default_sla_hours', '48', 'Target service-level turnaround window in hours for first authority review'),
('maintenance_mode', 'false', 'Enable maintenance banner and restrict non-admin report submissions')
ON CONFLICT (key) DO NOTHING;

UPDATE users SET department = COALESCE(department, 'Sanitation & Solid Waste Wing') WHERE email = 'authority@ecova.org';
UPDATE users SET department = COALESCE(department, 'Water Supply Emergency Cell') WHERE email = 'water.authority@ecova.org';
UPDATE users SET department = COALESCE(department, 'Civic Administration HQ') WHERE email = 'admin@ecova.org';
