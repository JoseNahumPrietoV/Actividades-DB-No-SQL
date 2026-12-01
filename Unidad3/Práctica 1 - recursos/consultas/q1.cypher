// q1.cypher: 5 clientes que más han comprado
MATCH (c:Customer)-[:PURCHASED]->(o:Order)-[d:ORDERS]->(p:Product)
WITH c, sum(d.quantity * toFloat(d.unitPrice) * (1 - toFloat(d.discount))) AS total, count(DISTINCT o) AS pedidos
RETURN c.companyName AS cliente, c.country AS pais, pedidos, round(total, 2) AS totalCompras
ORDER BY totalCompras DESC LIMIT 5;
