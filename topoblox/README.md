<p align="center"><img src="img/topoblox-logo.png" alt="Topoblox by GeoIAN" width="520"></p>

# Topoblox · by GeoIAN

![GeoIAN](https://img.shields.io/badge/GeoIAN-geomensura%20por%20bloques-22d3ee) [![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25665592.svg)](https://doi.org/10.5281/zenodo.25665592)

Juego educativo de geomensura por bloques, ambientado en Chile. Funciona en el navegador (PC, tablet y celular), sin instalación. Se juega en español (original), inglés y portugués de Brasil.

**Jugar:** https://ayam-arias.github.io/topoblox/ (la dirección antigua `/geoian-terreno/` redirige aquí)

## Zonas y misiones (10 faenas)
- **Antofagasta · La Portada:** batimetría con lancha y ecosonda; verificación GNSS de un BM.
- **Mina a rajo abierto:** vuelo fotogramétrico con dron sobre un tranque de relaves, traslape, GSD y GCP.
- **Mina subterránea:** sin GNSS bajo tierra; transferencia de coordenadas a spads con estación total y escaneo SLAM.
- **Santiago · Obra:** topografía de la construcción: replanteo con estación total y nivelación geométrica.
- **Planta de áridos:** cubicación de un acopio con dron (V = A × h) y trazado de una fundación.
- **Araucanía · Viaducto del Malleco:** monitoreo de prismas en las pilas, replanteo del eje de un camino (vialidad) e inspección con dron.
- **Colchagua · Agricultura de precisión:** vuelo multiespectral, mapa NDVI y verificación de zonas de bajo vigor.
- **Chiloé · Castro:** palafitos, Iglesia de San Francisco, batimetría del canal y catastro con dron.
- **Sur de Chile · Parcelación:** mensura de un lote con GNSS (DL 3.516) y vuelo con dron.
- **Patagonia · Torres del Paine:** monitoreo post-incendio con parcelas GNSS y dron multiespectral.

## Comentarios y contacto
La pantalla de inicio tiene un formulario de comentarios (nombre, correo y teléfono son opcionales). Los mensajes quedan en la tabla `tb_comentarios` de Supabase y el autor recibe un aviso por correo mediante [FormSubmit](https://formsubmit.co), sin esos datos de contacto.

## Novedades v4 (diciembre 2026)
- **Ubicaciones reales.** Cada faena está anclada a un lugar real de Chile, con coordenadas UTM SIRGAS-Chile, relieve y, donde existe, NDVI de Sentinel-2. La ficha "Lugar real" separa el dato real de lo modelado para jugar.
- **Tres idiomas:** español, inglés y portugués de Brasil. También se puede enlazar con `?lang=en` o `?lang=pt`.
- **Nivel completo:** el operador y el alarife se mueven por separado (tecla H), la mira se lee por el anteojo y el alarife camina solo al punto siguiente.
- **Mira de traslape** en el dron: huella de la foto, traslape frontal y lateral en vivo.
- **Plan de vuelo** (tecla G): altura, traslape, GSD, número de fotos y piloto automático.
- **Calculadora geodésica** (tecla K): cota paso a paso, plan de vuelo, UTM y geográficas, distancia y acimut, área y operaciones básicas.
- **Patrimonio:** fichas con fuentes oficiales y fotografías con licencia abierta, y [sala de patrimonio 3D](https://ayam-arias.github.io/topoblox/patrimonio3d.html) con maquetas del Viaducto del Malleco, la Iglesia de Castro y La Portada. Es material complementario: el juego sigue siendo el de bloques.
- **La faena a medias se guarda sola** y se retoma. La demo ya no borra el avance.

## Real, modelado y sin confirmar
| | Qué es | Fuente |
|---|---|---|
| **Real** | Posición de cada faena, huella de palafitos y casas de Gamboa | OpenStreetMap (ODbL), consulta 26-12-2026 |
| **Real** | Relieve y cotas (celda de unos 30 m) | Terrain Tiles de AWS y Mapzen, consulta 26-12-2026 |
| **Real** | NDVI (píxel de 10 m; la fecha está en cada faena) | Copernicus Sentinel-2 L2A, vía Microsoft Planetary Computer |
| **Real** | Imagen satelital | Esri World Imagery, se carga al abrirla |
| **Real** | Decretos y fichas de monumentos | Consejo de Monumentos Nacionales, BCN y UNESCO |
| **Modelado** | Obras, puntos de control, mojones, prismas, acopio, túnel y fondo marino | Creados para la enseñanza |
| **Simulado** | Errores de medición y desplazamientos de prismas | Generados por el juego |

El juego no sirve para replantear, navegar ni definir deslindes. La cota viene de un modelo global y no reemplaza a un punto de la red oficial.

**Comprobación de los cálculos:** las conversiones UTM y las distancias geodésicas de `geo.js` se compararon con PROJ en 600 puntos al azar. La mayor diferencia fue menor que 1 mm.

## Novedades v3 · Topoblox (diciembre 2026)
- Nuevo nombre y logo: **Topoblox by GeoIAN** (Tierra-cubo de bloques). La marca se mantiene en las próximas versiones.
- **Cuentas con apodo + PIN**, partida guardada en la nube y **ranking semanal** (se reinicia cada lunes, hora de Chile; suma el mejor puntaje de cada faena), con filtro por curso y ranking histórico.
- **Meta semanal** configurable para premiar con un adhesivo a quienes la alcancen.
- Celular: se eliminó el botón flotante "Ecosistema GeoIAN" que tapaba controles; los enlaces quedan al pie de la pantalla de inicio.

## Activar la base de datos (Supabase, gratis)
1. Crear un proyecto en https://supabase.com (región São Paulo recomendada).
2. **SQL Editor → New query**: pegar y ejecutar [`sql/topoblox.sql`](sql/topoblox.sql).
3. **Project Settings → API**: copiar *Project URL* y la clave *anon public* en [`supabase-config.js`](supabase-config.js). Ahí también se ajustan `metaSemanal` y la lista de `cursos`.
4. Para revisar alumnos: **Table Editor** (`tb_jugadores`, `tb_puntajes`) o en SQL: `select * from tb_ranking_semanal();`

El PIN se guarda cifrado (bcrypt) y las tablas tienen RLS sin acceso directo desde el navegador; solo se exponen las funciones `tb_*`. Sin configuración, el juego guarda el avance solo en el navegador.

## Novedades v2
- Controles táctiles optimizados: joystick, botones grandes, menú compacto, pellizco para zoom y cruceta de **paso fino** (5 cm por toque).
- Puntaje tipo juego (+1, +2, +5) y récord por zona.
- **Demo animada** que muestra cómo se juega cada zona.
- Trivia de terreno por zona e **imagen satelital** simulada (color natural y NDVI).
- EPP inclusivo: kit **EPP rosado** (casco, chaleco y botas) y opción de género no binario.

## Archivos
`index.html` (juego) · `geo.js` (geodesia) · `datos.js` (lugares, relieve, NDVI y patrimonio) · `lugar.js` (fichas y satélite) · `calculadora.js` · `idioma.js` y `textos.js` (idiomas) · `patrimonio3d.html` (sala 3D) · `cuenta.js` (cuentas y ranking) · `comentarios.js` (comentarios y contacto).

Para corregir una traducción, edita `textos.js`: cada línea tiene el texto en español y sus versiones en inglés y portugués.

## Uso de IA
El código, los textos y las traducciones se hicieron con apoyo de Claude (Anthropic), con dirección y revisión de Ian Arias Carrasco. Falta que hablantes nativos revisen el inglés y el portugués.

## Cómo citar
Arias-Carrasco, I. (2026). *Topoblox by GeoIAN* (versión 4.0.0) [Software]. Zenodo. https://doi.org/10.5281/zenodo.25665592

Los datos para gestores bibliográficos están en [`CITATION.cff`](CITATION.cff).

**Artículo técnico (preprint, sin revisión por pares):** Arias-Carrasco, I. (2026). *Topoblox 4.0.0: diseño técnico y verificación geodésica de un videojuego web para aprender geomensura en lugares reales de Chile*. Zenodo. https://doi.org/10.5281/zenodo.25665605

## Licencia
Código con licencia [MIT](LICENSE). Los datos y componentes de terceros conservan sus condiciones: [avisos](AVISOS_DE_TERCEROS.md).

## Créditos y autor
Ian Arias Carrasco · **GeoIAN** — [GitHub](https://github.com/ayam-arias) · [LinkedIn](https://www.linkedin.com/in/ian-arias/) · [Portafolio](https://ayam-arias.github.io)

## Imágenes

![Antofagasta](img/li_01_antofagasta.png)
![Mina](img/li_02_mina.png)
![Santiago](img/li_03_santiago.png)
![Sur](img/li_04_sur.png)
