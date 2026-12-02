-- Parte 2: modelado por consulta (4.2, 4.3 y 4.4)
CREATE KEYSPACE tienda WITH replication = {'class':'SimpleStrategy','replication_factor':1};
USE tienda;
CREATE TABLE eventos (usuario text, dia date, hora timestamp, accion text,
  PRIMARY KEY ((usuario, dia), hora));
INSERT INTO eventos (usuario, dia, hora, accion) VALUES ('ana','2026-12-02','2026-12-02 10:00','compra');
SELECT * FROM eventos WHERE usuario='ana' AND dia='2026-12-02';  -- funciona: usa la clave de particion
SELECT * FROM eventos WHERE accion='compra';                     -- falla: pide ALLOW FILTERING

-- Parte 3: disponibilidad (4.5)
ALTER KEYSPACE tienda WITH replication = {'class':'SimpleStrategy','replication_factor':3};
CONSISTENCY ONE;    SELECT * FROM eventos WHERE usuario='ana' AND dia='2026-12-02';  -- funciona: basta 1 replica
CONSISTENCY QUORUM; SELECT * FROM eventos WHERE usuario='ana' AND dia='2026-12-02';  -- falla: pide 2 replicas y solo hay 1 nodo
