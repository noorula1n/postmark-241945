CREATE TABLE IF NOT EXISTS hearing (id varchar PRIMARY KEY, state text NOT NULL);
CREATE TABLE IF NOT EXISTS decision (
 seq serial PRIMARY KEY, hearing varchar NOT NULL REFERENCES hearing(id),
 version integer NOT NULL, actor varchar NOT NULL, key varchar NOT NULL,
 command text NOT NULL, snapshot text NOT NULL, "at" varchar NOT NULL,
 UNIQUE(hearing,version), UNIQUE(hearing,key)
);
CREATE TABLE IF NOT EXISTS margin_note (uid varchar PRIMARY KEY, hearing varchar NOT NULL, actor varchar NOT NULL, payload text NOT NULL);
CREATE TABLE IF NOT EXISTS dispatch (uid varchar PRIMARY KEY, hearing varchar NOT NULL, version integer NOT NULL, sent boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS bulletin (uid varchar PRIMARY KEY, hearing varchar NOT NULL, version integer NOT NULL, summary text NOT NULL);
