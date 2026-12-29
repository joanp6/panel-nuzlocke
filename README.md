# Panel del Nuzlocke

Web privada que muestra la partida de cada jugador de Pokémon Quetzal 0.9.x. Recibe los `.sav` de la caja negra y conserva los 3 últimos de cada uno.

## Desplegar en Coolify

1. Sube esta carpeta a un repositorio de GitHub (puede ser privado).
2. En Coolify: **New Resource**, elige el repositorio y **Docker Compose** como build pack. El archivo es `/compose.yml`.
3. En el servicio `panel`, pon la dirección de la web con `https://` y el puerto interno, por ejemplo `https://nuzlocke.tudominio.com:3000`. El `:3000` solo le dice a Coolify a qué puerto enviar las visitas: la web se abre sin él. Ese nombre debe apuntar a la IP pública del VPS (registro DNS de tipo A) y los puertos 80 y 443 deben estar abiertos. Sin HTTPS, las claves viajarían sin cifrar.
4. Pulsa **Deploy**.
5. En **Environment Variables** verás las claves que Coolify ha generado:
   - `SERVICE_PASSWORD_64_WEB`: para entrar en la web. Es la misma para los tres; el usuario da igual.
   - `SERVICE_PASSWORD_64_JOAN`, `..._JOSEP` y `..._CARLOS`: la clave personal de cada uno para subir su partida. Pasa a cada jugador solo la suya.

Para cambiar los jugadores, edita `JUGADOR_n` y `CLAVE_n` en `compose.yml`.

## Conectar la caja negra

Cada jugador borra su `config.json`, abre `JUGAR.bat` y escribe la dirección del panel y su clave personal.

## Avisos

- **Partida anterior a la última recibida:** se ha restaurado una copia o se ha empezado de nuevo.
- **Ha cambiado sin guardar desde el juego:** puede estar editada.
- **Fuera de Kanto:** guardó en Hoenn o Johto.

Son pistas, no pruebas. Alguien que sepa editar el contador interno de la partida podría evitarlas.

## Probar en local

    node preparar-datos.mjs
    CLAVE_WEB=una-clave-larga-1 JUGADOR_1=Joan CLAVE_1=una-clave-larga-2 node servidor.mjs

## Créditos

Formato de la partida: documentación de [savDex](https://github.com/LirouVictor/quetzal_pkhex). Nombres: [PokeAPI](https://github.com/PokeAPI/pokeapi) y, para los propios de Quetzal, savDex; se descargan al construir la imagen. Los dos proyectos son de sus autores, y savDex no publica licencia: no redistribuyas sus datos.
