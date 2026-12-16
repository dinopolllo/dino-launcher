# Investigación: ajustes sincronizados, creador de temas y tarjetas de presentación

## 1. Ajustes del juego compartidos entre packs

Fuentes: [anuncio de Modrinth](https://modrinth.com/news/article/sync-settings/) y el catálogo
de opciones de una instalación local de Modrinth App.

- Modrinth sincroniza **por opción**, no el `options.txt` entero, y lo mezcla en los dos sentidos.
- Por defecto van: controles (teclas), ratón, FOV, escala de interfaz, volúmenes, idioma y
  casi todo lo de accesibilidad y vídeo.
- Por defecto **no** van las que dependen de la máquina o del pack: distancia de renderizado y
  simulación, mipmaps, anisotropía, entrada de ratón sin procesar, backend gráfico.
- Se puede apagar por instancia. En un modpack, lo sincronizado gana y el resto no se toca.

Decisiones para Dino:

- Almacén por jugador, con la misma lista por defecto.
- Sin proceso que espere al juego: al aplicar se guarda una copia base en la instancia y, antes
  del siguiente arranque (de cualquier pack), lo que difiera de esa base es lo que cambió el
  jugador. Funciona aunque el launcher se cierre o el juego se caiga, y los valores que trae un
  pack no pisan los del jugador.
- No se mezclan teclas numéricas (≤1.12) con teclas con nombre (≥1.13).
- Fuera de alcance: servidores, packs de recursos, barras creativas e historial.

## 2. Temas y su creador

Fallos observados aplicando un tema de prueba:

- El resplandor del fondo y la sombra del botón principal tienen el verde escrito a mano.
- `surface` y `border` se aplican con tan poca opacidad que casi no se ven, y sobre vidrio el
  fondo (`ink`) queda al 30 %.
- El editor admite `#abc`, pero el aplicador solo entiende seis cifras.
- Solo se puede ver el tema cambiando el launcher entero.

Criterios ([selector de color](https://eleken.co/blog-posts/color-picker-ui),
[editor de Shopify](https://shopify.dev/docs/storefronts/themes/tools/online-editor)):

- Empezar por paletas ya hechas y por «un solo color», y dejar el ajuste fino como opcional.
- Vista previa al lado, que cambie con cada toque.
- Avisar cuando el texto no se lee (contraste mínimo 4,5:1).

## 3. Tarjetas de presentación

Fuentes: [NN/g](https://www.nngroup.com/articles/mobile-app-onboarding/),
[Material](https://m2.material.io/design/communication/onboarding.html).

- Los tutoriales en tarjetas no mejoran por sí solos el uso: pocas, cortas y siempre saltables.
- Tarjeta centrada, Atrás/Siguiente y puntos de progreso.
- Se muestran una vez, nunca encima de una invitación ni del inicio de sesión, y se pueden
  volver a abrir desde Ajustes.
