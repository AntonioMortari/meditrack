-- A database-managed revision also covers updates made by older API instances.
ALTER TABLE "DoseEvent" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

CREATE FUNCTION "increment_dose_revision"() RETURNS trigger AS $$
BEGIN
  NEW."revision" := OLD."revision" + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "dose_revision_before_update"
BEFORE UPDATE ON "DoseEvent"
FOR EACH ROW EXECUTE FUNCTION "increment_dose_revision"();
