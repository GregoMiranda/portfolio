# Portfolio web

Web estática y autocontenida: no necesita Pentaho ni base de datos.

## Verla

Basta con abrir `index.html` con doble clic: no hace falta servidor. También se puede enviar la carpeta en un ZIP, y quien la reciba la abre igual. Las demos funcionan del mismo modo.

## Contenido

- `index.html`, `css/`, `js/`: la página. Las escenas 3D están en `js/mapa3d.js` (portada) y `js/sala3d.js` (carrusel).
- `img/captura/`, `video/`: capturas y vídeo de la biblioteca 3D.
- `demos/`: RSJ, ayudas de agricultura y el panel de centros de la evaluación de diagnóstico con el código real de los cuadros y **datos ficticios** (servidor simulado en el navegador).
- `datos/rioja.json`: municipios simplificados con su población.
- `_fuentes/`: generadores. No hace falta publicarlos.

## Regenerar

    python _fuentes/construir_demos.py   # vuelve a copiar el código de rsj, ayudas_agricultura y educacion_evaluacion/centros a demos/
    python _fuentes/construir_mapa.py    # vuelve a generar datos/rioja.json desde argo/geo

    python _fuentes/construir_sin_servidor.py   # mapa, fuentes y capturas del carrusel incrustados (doble clic)

El último hay que lanzarlo después de los otros dos, o si cambian las fuentes o las capturas del carrusel. Si se cambia un JS o CSS, hay que subir el `?v=` de sus enlaces en `index.html`.

## Publicar

Para tener un enlace que enviar, basta con copiar la carpeta, sin `_fuentes/`, a cualquier alojamiento estático gratuito: por ejemplo, GitHub Pages en un repositorio aparte de tu cuenta personal. No debe ir al Git del trabajo, porque lleva el correo y el teléfono personales. Los enlaces “en vivo” apuntan a bi.larioja.org.
