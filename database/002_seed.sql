USE tripchoice;
START TRANSACTION;
INSERT INTO destinations(id,name,country_code) VALUES(1,'Hong Kong','HK');
INSERT INTO categories(id,name) VALUES(1,'Parks'),(2,'Museums'),(3,'Attractions');
INSERT INTO transport_modes(id,name) VALUES(1,'Walking'),(2,'Public transit'),(3,'Taxi');
INSERT INTO expense_categories(id,name) VALUES(1,'Accommodation'),(2,'Dining'),(3,'Transport'),(4,'Tickets'),(5,'Other');

INSERT INTO places(id,destination_id,name,district,description,latitude,longitude) VALUES
(1,1,'Hong Kong Park','Central and Western','A green retreat in the city.',22.2776,114.1615),
(2,1,'Hong Kong Museum of Art','Yau Tsim Mong','Art on the Victoria Harbour waterfront.',22.2935,114.1721),
(3,1,'Avenue of Stars','Yau Tsim Mong','A waterfront promenade celebrating Hong Kong cinema.',22.2930,114.1743);
INSERT INTO place_categories(place_id,category_id) VALUES(1,1),(2,2),(3,3);
COMMIT;
