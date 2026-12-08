CREATE INDEX IF NOT EXISTS idx_urban_incidents_status ON urban_incidents (status);
CREATE INDEX IF NOT EXISTS idx_urban_incidents_severity ON urban_incidents (severity);
CREATE INDEX IF NOT EXISTS idx_urban_incidents_zone ON urban_incidents (zone);
CREATE INDEX IF NOT EXISTS idx_urban_incident_activity_incident
    ON urban_incident_activity (incident_id, created_at);
