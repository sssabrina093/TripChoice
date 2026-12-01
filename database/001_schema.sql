

CREATE DATABASE IF NOT EXISTS tripchoice CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE tripchoice;

CREATE TABLE users (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 email VARCHAR(254) NOT NULL UNIQUE,
 display_name VARCHAR(80) NOT NULL,
 password_hash VARCHAR(255) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE destinations (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(120) NOT NULL,
 country_code CHAR(2) NOT NULL,
 UNIQUE KEY uq_destination (country_code,name)
) ENGINE=InnoDB;

CREATE TABLE places (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 destination_id BIGINT UNSIGNED NOT NULL,
 name VARCHAR(180) NOT NULL,
 district VARCHAR(120),
 description TEXT,
 latitude DECIMAL(9,6) NOT NULL,
 longitude DECIMAL(9,6) NOT NULL,
 image_url TEXT,
 image_source_url TEXT,
 FOREIGN KEY (destination_id) REFERENCES destinations(id),
 CHECK (latitude BETWEEN -90 AND 90),
 CHECK (longitude BETWEEN -180 AND 180),
 INDEX ix_place_search (destination_id,name)
) ENGINE=InnoDB;

CREATE TABLE categories (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE place_categories (
 place_id BIGINT UNSIGNED NOT NULL,
 category_id BIGINT UNSIGNED NOT NULL,
 PRIMARY KEY (place_id,category_id),
 FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE CASCADE,
 FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
 INDEX ix_category_places(category_id,place_id)
) ENGINE=InnoDB;

CREATE TABLE saved_places (
 user_id BIGINT UNSIGNED NOT NULL,
 place_id BIGINT UNSIGNED NOT NULL,
 note TEXT,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id,place_id),
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE trips (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 destination_id BIGINT UNSIGNED NOT NULL,
 name VARCHAR(120) NOT NULL,
 start_date DATE NOT NULL,
 end_date DATE NOT NULL,
 currency CHAR(3) NOT NULL DEFAULT 'HKD',
 budget DECIMAL(12,2) NOT NULL DEFAULT 0,
 version INT UNSIGNED NOT NULL DEFAULT 1,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY (destination_id) REFERENCES destinations(id),
 CHECK (end_date >= start_date),
 CHECK (budget >= 0),
 INDEX ix_user_trips (user_id,start_date)
) ENGINE=InnoDB;


CREATE TABLE trip_days (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 trip_id BIGINT UNSIGNED NOT NULL,
 day_number SMALLINT UNSIGNED NOT NULL,
 UNIQUE KEY uq_trip_day(trip_id,day_number),
 FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
 CHECK (day_number >= 1)
) ENGINE=InnoDB;

CREATE TABLE transport_modes (
 id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE itinerary_items (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 trip_day_id BIGINT UNSIGNED NOT NULL,
 place_id BIGINT UNSIGNED NOT NULL,
 position INT UNSIGNED NOT NULL,
 arrival_time TIME,
 transport_mode_id SMALLINT UNSIGNED,
 note TEXT,
 UNIQUE KEY uq_day_position(trip_day_id,position),
 UNIQUE KEY uq_day_place(trip_day_id,place_id),
 FOREIGN KEY (trip_day_id) REFERENCES trip_days(id) ON DELETE CASCADE,
 FOREIGN KEY (place_id) REFERENCES places(id),
 FOREIGN KEY (transport_mode_id) REFERENCES transport_modes(id),
 CHECK (position >= 1),
 CHECK (arrival_time IS NULL OR arrival_time BETWEEN '00:00:00' AND '23:59:59')
) ENGINE=InnoDB;

CREATE TABLE expense_categories (
 id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE expenses (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 trip_id BIGINT UNSIGNED NOT NULL,
 category_id SMALLINT UNSIGNED,
 name VARCHAR(120) NOT NULL,
 planned_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
 actual_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
 note TEXT,
 FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
 FOREIGN KEY (category_id) REFERENCES expense_categories(id),
 CHECK (planned_amount >= 0),
 CHECK (actual_amount >= 0),
 INDEX ix_trip_expenses (trip_id,category_id)
) ENGINE=InnoDB;

CREATE TABLE visited_destinations (
 user_id BIGINT UNSIGNED NOT NULL,
 destination_id BIGINT UNSIGNED NOT NULL,
 visited_on DATE,
 PRIMARY KEY(user_id,destination_id),
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY (destination_id) REFERENCES destinations(id)
) ENGINE=InnoDB;

CREATE VIEW trip_budget_summary AS
 SELECT t.id AS trip_id,t.user_id,t.currency,t.budget,
 COALESCE(SUM(e.planned_amount),0) AS planned_total,
 COALESCE(SUM(e.actual_amount),0) AS actual_total,
 t.budget-COALESCE(SUM(e.actual_amount),0) AS remaining
 FROM trips t LEFT JOIN expenses e ON e.trip_id=t.id
 GROUP BY t.id,t.user_id,t.currency,t.budget;
