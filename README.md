# Web de Ismael de la Cruz

Web estática (HTML, CSS y JS sin dependencias). Se puede alojar en GitHub Pages, Netlify o Cloudflare Pages tal cual.

## Editar proyectos y textos (sin tocar código)
1. Entra en https://app.pagescms.org con tu cuenta de GitHub y abre este repositorio.
2. **Proyectos**: añade, edita, borra o reordena proyectos. Los stills se suben arrastrándolos al campo *Stills* (el primero es la portada).
3. **Datos de la web**: nombre, email, redes, frase de portada y texto de «Sobre mí».
4. Al guardar, el cambio se publica solo en un minuto o dos.

Stills: JPG de unos 2000 px de ancho, calidad 80. Vídeo: pega el enlace de Vimeo o YouTube tal cual.

El contenido vive en `content/projects.json` y `content/site.json`, las imágenes en `img/`, y la configuración del panel en `.pages.yml`.

## Fotogramas de la portada
Las tiras de la portada usan copias ligeras guardadas en `img/tiras/`. Al subir o cambiar stills, créalas con
`python3 herramientas/tiras.py`. Si falta alguna copia, la web usa el original y todo se ve igual, solo que pesa más.

## Vectorscopio de la portada
`vectorscopio.js` coloca los píxeles de las tiras en un vectorscopio. Al bajar salen los nombres de los
proyectos, cada uno con su propia nube, y después los píxeles forman las tiras. Usa las
propias imágenes de las tiras, así que no hay que tocar nada al cambiar proyectos. Los tiempos y el giro están arriba del
archivo, en `T` y `GIRO`.

## Probar en local
La web carga el contenido desde los JSON, así que abrir `index.html` con doble clic no funciona.
`python3 -m http.server` dentro de esta carpeta y abre http://localhost:8000

Las imágenes de `img/` son de relleno, generadas para la maqueta.
