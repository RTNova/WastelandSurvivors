# Wasteland Survivors

Prototipo de supervivientes al estilo Vampire Survivors, ambientado en un páramo postapocalíptico. Sobrevives el máximo tiempo posible mientras las armas disparan solas y tú solo te mueves.

Hecho con TypeScript, canvas y Vite. Sin dependencias de runtime.

## Cómo se juega

- **Móvil:** arrastra el dedo para moverte (joystick táctil).
- **PC:** WASD.
- Las armas disparan automáticamente. Al subir de nivel eliges mejoras.

## Qué tiene

- 6 armas con 5 niveles cada una.
- 6 objetos pasivos.
- 4 tipos de enemigo.
- Hordas cada 45 segundos y un jefe cada 90.
- Movimiento con aceleración y fricción, cámara suave y feedback al golpear.
- Mejor puntuación guardada en el navegador (`localStorage`).

## Probarlo

```bash
npm install
npm run dev
```

`npm run build` genera la versión de producción en `dist/`.

## Pendiente

- Probar el equilibrio pasado el primer jefe.
- Mejoras permanentes entre partidas (meta-progresión), cuando el juego base esté más pulido.
