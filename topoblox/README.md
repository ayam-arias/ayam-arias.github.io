<p align="center"><img src="img/topoblox-logo.png" alt="Topoblox by GeoIAN" width="520"></p>

# Topoblox · by GeoIAN

![GeoIAN](https://img.shields.io/badge/GeoIAN-geomensura%20por%20bloques-22d3ee)

Juego educativo de geomensura por bloques, ambientado en Chile. Funciona en el navegador (PC, tablet y celular), sin instalación.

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

Coordenadas UTM ficticias con fines didácticos. Escala: 1 bloque = 1 m (alturas de montañas y viaducto reducidas).

## Créditos y autor
Ian Arias Carrasco · **GeoIAN** — [GitHub](https://github.com/ayam-arias) · [LinkedIn](https://www.linkedin.com/in/ian-arias-carrasco/) · [Portafolio](https://ayam-arias.github.io)

Paleta inspirada en fach.mil.cl; sitio personal sin vínculo oficial con la FACH.

## Imágenes

![Antofagasta](img/li_01_antofagasta.png)
![Mina](img/li_02_mina.png)
![Santiago](img/li_03_santiago.png)
![Sur](img/li_04_sur.png)
