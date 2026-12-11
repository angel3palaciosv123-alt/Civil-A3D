# Civil A3D

Mini CAD web para **arquitectura e instalaciones hidrosanitarias**. Dibujas en planta muros, puertas, ventanas, pisos, aparatos, muebles y tuberías, y al mismo tiempo lo ves en **3D con texturas tipo SketchUp**. Maneja **varios pisos conectados** y exporta a **AutoCAD (DXF 2D y 3D)**, **SketchUp (.dae)**, glTF, OBJ, isométricos de redes y un reporte PDF.

Es HTML + CSS + JavaScript puro: **no instala nada, no usa librerías y funciona sin internet**, en PC y en celular.

## Lo que hace

**Dibujo**
- Muros con espesor, altura y material por cada cara (pintura con color, ladrillo, bloque, concreto, piedra, enchape, porcelanato, machimbre, estuco). Cadena de muros o “Recinto” (4 muros + piso de un toque).
- Puertas: tableros, lisa, vidriera, doble hoja, corrediza, metálica, baño con rejilla. Marco y ángulo de apertura.
- Ventanas: corrediza, batiente, fija, celosía, proyectante, con reja. Marco en aluminio natural, negro, blanco, bronce o madera.
- Pisos: cerámica, porcelanato, mármol, madera, baldosa, gres, adoquín, concreto, grama.
- Biblioteca: 8 aparatos sanitarios, 7 de cocina y ropas, 9 accesorios de red (caja de inspección, trampa de grasas, tanque, medidor, registro, calentador, bomba…) y 8 muebles. Se apoyan y giran solos contra el muro más cercano.
- Imán a extremos y salidas, Orto 45°, rejilla, cotas, textos, duplicar, deshacer/rehacer, autoguardado.

**Pisos (niveles)**
- Agrega pisos con su altura; se apilan solos (N+0.00, N+2.70…). Puedes copiar los muros del piso activo.
- El piso de abajo se ve punteado para alinear, y las bajantes de otros pisos aparecen para empalmarlas.
- La herramienta Bajante baja sola hasta la red del piso que elijas.

**Redes**
- Sanitaria (aguas negras), aguas grises, ventilación, aguas lluvias, agua fría, agua caliente, suministro de tanque elevado, riego, contra incendio, gas e impulsión. Color por sistema o por tubería.
- Por gravedad la cota baja sola con la pendiente y el siguiente tramo arranca donde terminó el anterior.
- Accesorios automáticos en 2D y 3D: codos 22.5°/45°/90°, yees, tees, reducciones y uniones cada 6 m (con su cuenta para el presupuesto).
- Revisión: unidades de descarga acumuladas entre pisos, capacidad por diámetro, pendientes mínimas y aparatos sin desagüe *(valores orientativos tipo NTC 1500 / IPC)*.

**Memoria de cálculo (pestaña Revisión y reporte PDF)**
- **Agua fría y caliente:** caudal probable por el método de Hunter con unidades de consumo por aparato, pérdidas por fricción Hazen-Williams (C = 150), pérdidas locales K·V²/2g (codos, tees de paso y laterales, reducciones, registro) y pérdida en el medidor. Recorre la presión desde el medidor (o el calentador) restando pérdidas y desniveles, incluida la subida entre pisos, y da la presión residual en cada aparato y el más desfavorable. Sugiere el diámetro comercial cuando la velocidad pasa de la recomendada.
- **Sanitaria:** caudal de diseño por Hunter con las UD acumuladas (también las que bajan por las bajantes) y flujo parcial por Manning: lámina y/D, velocidad real y capacidad a tubo lleno.
- Parámetros editables: presión de suministro, presión mínima, C, n, velocidades límite, y/D máximo.
- Rótulo del plano con proyecto, cliente, dirección, diseñador, matrícula, código, escala y fecha.

**Ingeniería (revisión automática)**
- Cálculo a tubo lleno por Manning (PVC, n = 0.009): caudal y velocidad por tramo, con V ≥ 0.60 m/s para autolimpieza.
- Detecta contrapendientes, reducciones de diámetro aguas abajo, ramales que llegan por debajo de la batea del colector, ramales más grandes que el colector, tubos sin recubrimiento bajo el piso y sanitarios sin ventilación a menos de 2.5 m.
- Diámetros exteriores reales de PVC (½" = 21.3 mm … 4" = 114.3 mm): todo se dibuja a escala 1:1.

**3D**
- Realista (texturas, aristas tipo SketchUp, sombras, terreno con grama), Esquema (translúcido) y Rayos X (solo redes).
- Codos curvos reales (los tubos se recortan en cada codo), yees y tees con campana.
- Ortográfico o perspectiva; vistas Iso, 3/4, Planta, Frente, Lado y Atrás; corte de muros por altura; ver todos los pisos, hasta el activo o solo el activo.

**Exportar**
| Formato | Para qué |
|---|---|
| DXF 2D (m o mm) | Todas las plantas lado a lado, capas por sistema, tuberías con cota Z, símbolos de accesorios. |
| DXF 3D | Modelo completo en caras 3D por capas (A3D_MUROS, A3D_RED_SAN…). En AutoCAD usa el estilo visual *Realista* o *Conceptual*. |
| SketchUp .dae (zip) | Modelo con texturas. *Archivo → Importar → modelo.dae*. |
| glTF .glb | Blender, visor 3D de Windows, páginas web. |
| OBJ + MTL (zip) | Blender, 3ds Max, Revit, MeshLab. |
| Isométricos | Sanitario e hidráulico en SVG o DXF, con Ø, longitud, pendiente y UD por tramo. |
| Reporte PDF | Plantas de cada piso, isométricos, vistas 3D, tablas y cantidades. |
| CSV | Cantidades para Excel. |

**Elementos importados:** los sólidos 3D de un DWG que no son muros ni tuberías (columnas, losas, piscina, tanques, pozas, PTAR, cerramientos) se guardan como elementos importados: se ven en 2D y 3D, se seleccionan, cambian de color y salen en todas las exportaciones.

**Importar:** DXF (líneas, polilíneas con arcos, círculos, elipses, splines, textos, bloques y cotas, con detección de unidades), imagen de fondo con escalado por dos puntos y proyectos `.json`. Los **DWG** se detectan y la app explica cómo pasarlos a DXF (AutoCAD `GUARDARCOMO`, ODA File Converter gratis, LibreCAD).

## Empezar
La página abre en blanco. Dibuja con **Recinto** o **Muro**, o abre un proyecto guardado con **Archivo → Abrir proyecto (.json)**.

## Publicar en GitHub Pages
1. Crea un repositorio y sube **el contenido de esta carpeta** (`index.html` en la raíz).
2. **Settings → Pages → Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. Queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

También funciona abriendo `index.html` con doble clic.

## Instalar como aplicación
Una vez publicada (GitHub Pages), Civil A3D se instala con su ícono y funciona sin internet:
- **Android (Chrome):** menú ⋮ → *Instalar aplicación*.
- **iPhone (Safari):** Compartir → *Agregar a inicio*.
- **PC (Chrome/Edge):** botón **Instalar** de la barra superior de la app, o el ícono de instalar en la barra de direcciones.

## Atajos
`V` seleccionar · `W` muro · `P` tubería · `B` bajante · `D` puerta · `N` ventana · `A` aparato · `F` piso · `C` cota · `E` borrar · `R` girar aparato · `Ctrl+D` duplicar · `Ctrl+Z / Ctrl+Y` · `Ctrl+S` guardar · `Esc` terminar.

## Estructura
```
index.html, css/app.css
js/catalog.js    aparatos, muebles, puertas, ventanas, materiales (agrega aquí tus propios objetos)
js/core.js       modelo, pisos, sistemas, análisis hidráulico, accesorios
js/textures.js   texturas procedurales
js/plan2d.js     editor de planta
js/view3d.js     motor 3D propio
js/io.js         DXF 2D, CSV, reporte, lector DXF
js/export3d.js   DXF 3D, DAE, GLB, OBJ, ZIP, isométricos
js/main.js       interfaz
```

---
Angel Trespalacios — Ingeniería Ambiental y Sanitaria, Universidad del Magdalena.
