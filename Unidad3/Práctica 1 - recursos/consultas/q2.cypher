// q2.cypher: proveedores con más categorías distintas
MATCH (s:Supplier)-[:SUPPLIES]->(:Product)-[:PART_OF]->(c:Category)
RETURN s.companyName AS proveedor, collect(DISTINCT c.categoryName) AS categorias
ORDER BY size(categorias) DESC, proveedor LIMIT 5;
