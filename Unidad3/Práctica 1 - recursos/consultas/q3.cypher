// q3.cypher: productos que también compran los clientes de Chai
MATCH (:Product {productName: 'Chai'})<-[:ORDERS]-(:Order)<-[:PURCHASED]-(c:Customer)
      -[:PURCHASED]->(:Order)-[:ORDERS]->(otro:Product)
WHERE otro.productName <> 'Chai'
RETURN otro.productName AS producto, count(DISTINCT c) AS clientes
ORDER BY clientes DESC, producto LIMIT 5;
