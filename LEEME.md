# Carnicería La Negrita: pedidos por WhatsApp

Vista previa: <https://owner8b-droid.github.io/la-negrita/>. Los buscadores no la muestran todavía (ver [Antes de publicar](#antes-de-publicar)).

Lo que cambia seguido está en un solo archivo: [`data/catalogo.json`](data/catalogo.json).

## Cambios de todos los días

Se pueden hacer desde el navegador, sin instalar nada:

1. En GitHub, abra `data/catalogo.json` y toque el lápiz.
2. Busque el producto por su nombre y cambie solo el valor, sin borrar comas ni comillas.
3. Toque **Commit changes**. En uno o dos minutos el sitio ya lo muestra.

| Para… | Cambie… | Ejemplo |
|---|---|---|
| Marcar agotado, o que volvió a haber | `"disponible"` del producto | `false` / `true` |
| Cambiar un precio | `"precio"` del producto: colones por kilo, sin puntos ni ₡ | `"precio": 5800` |
| Ponerle precio a un corte que dice "Precio en tienda" | `"precio"`, y borre su línea `"por_confirmar": true` | `"precio": 7200` |
| Avisar que un día no abren | `"cierres_especiales"`, al inicio del archivo | `["2027-04-01", "2027-04-02"]` |
| Cambiar el horario | `"horario"`; un día cerrado es `null` | `"sab": ["08:00", "16:00"]` |
| Poner la dirección | `"direccion"` | `"Del parque, 100 m norte"` |
| Poner el mapa | agregue `"mapa"` debajo de `"direccion"`, con el enlace de "Insertar un mapa" de Google Maps | `"mapa": "https://www.google.com/maps/embed?pb=…"` |
| Ofrecer entrega a domicilio (el pedido pedirá la dirección) | `"entrega_a_domicilio"`, con las zonas y el costo | `"Cartago centro, ₡1.500"` |

- **Agotado no bloquea el pedido.** La bandeja dice "Agotado hoy · consulte" y la persona lo puede pedir igual.
- **Los cierres especiales** cambian el letrero de abierto o cerrado, la cortina, la tabla del horario y los días de retiro.
- **El número de WhatsApp** de los pedidos es `"whatsapp"`. Si cambia, cámbielo también en `index.html`, donde está escrito a la vista: busque `8874-7436` y `88747436`.

Desde una terminal, la disponibilidad se cambia así:

```sh
node tools/disponible.mjs              # lista todo
node tools/disponible.mjs lomito off   # agotado
node tools/disponible.mjs lomito on    # hay
git commit -am "Disponibilidad" && git push
```

### Enlaces que abren un corte

Sirven para Facebook, estados de WhatsApp o un código QR en el mostrador.

- `…/la-negrita/?corte=tomahawk` llega con el tomahawk ya en la balanza. Sirve con el `"id"` de cualquier producto.
- `…/la-negrita/?ver=pollo` abre esa pestaña de la vitrina: `res`, `cerdo`, `pollo`, `embutidos`, `pescado`, `otros` o `por-encargo`.

## Antes de publicar

- [ ] **Confirmar el IVA.** El Excel trae 13 % en carnes y 1 % en huevos, y no dice si los precios ya lo incluyen. En la página van precios finales.
- [ ] Mandar un pedido real desde un teléfono y revisar cómo llega.
- [ ] Borrar en `index.html` la línea `<meta name="robots" content="noindex, nofollow">`.
- [ ] Con dominio propio: cambiar `https://owner8b-droid.github.io/la-negrita/` en `index.html` (tres lugares).
- [ ] Decidir si se quitan las `"notas"` internas del catálogo: ese archivo lo puede leer cualquiera.

## POR CONFIRMAR con el dueño

**Datos que faltan**

- Precio del alvacío y de la mano de piedra. Hoy dicen "Precio en tienda" y se piden a cotizar.
- Dirección exacta y mapa. Hoy dice "Cartago. Pídanos la dirección por WhatsApp".
- Entrega a domicilio: si hay, zonas y costo. Hoy dice "Consulte entrega por WhatsApp".
- Formas de pago y número de SINPE Móvil. La página no dice nada. En sus fotos se ven calcomanías de Visa, Mastercard y JCB.
- Feriados: la página dice "Abierto" si la fecha no está en `cierres_especiales`, que está vacío.
- Precios y días de anticipación de los preparados, y cotización del cerdo en canal.
- Número de WhatsApp definitivo.

**Propuestas nuestras, para que las valide**

- Gramos por persona de cada corte (`porcion_g`), que usa "Personas".
- Los siete platos de "¿Qué va a cocinar?": qué corte lleva cada uno y cuánto (`platos`).
- Para qué sirve cada corte de la casa (`ideal`) y cada grosor de bistec.
- Servicios de corte: entero, en bistec con tres grosores, en trocitos, molido y empacado al vacío.
- Anticipación mínima de 60 minutos para retirar el mismo día (`ANTICIPACION`, en `js/horario.js`).
- El título "La carnicería de barrio de Cartago" y los demás textos.

**Para revisar con él**

- Huevos: ¿por kilo o por cartón? Trocitos de pollo a ₡1.900: ¿es correcto?
- Códigos repetidos en su sistema: 2-28, 3-1, 2-10, 1-8 y 2-13.
- En su vitrina hay tarjetas de productos que no están en el Excel: mondongo, pollo entero, chuleta de cerdo ahumada, carne para asar, chorizo especial, posta de primera, queso Turrialba y maíz.
- Año de fundación: el Facebook dice 1954. No se usa hasta confirmarlo.
- Logo: está redibujado a partir del que mandó. Falta su aprobación, o el original.
- Si quiere mostrar canales de cerdo. Hay una sola foto, chica, en "Encargos grandes".
- Qué corte es `cortecompleto.jpg`. No se usa.

**Fotos que conviene pedirle**

- El cerdo crudo antes de hornear: en la de "Así entra" ya está a medio cocinar.
- Los 25 productos sin foto, que hoy salen como paquete envuelto: posta y molidas de res, pollo, chorizos, mortadelas, pescado, huevos y casi todo el cerdo.
- Salchichón de res y de cerdo por separado: hoy comparten la misma foto.

## Qué cambió frente al brief

| El brief pedía | Quedó | Por qué |
|---|---|---|
| Hero con la foto en una tarjeta rotada | El corte sobre una balanza, en la ventana del local, con una frase que se arma tocando las palabras | La compra empieza en la primera pantalla |
| Kilos con botones en cada bandeja | Una balanza: se toca el corte y ahí se dice cuánto y cómo | Cabe pedir por kilos, por plata o por personas sin llenar la vitrina de botones |
| Recorrido horizontal fijo en "Los cortes de la casa" | Una fila colgada de un riel | Las cinco piezas caben juntas y no se retiene el scroll |
| Bandas en movimiento continuo | Se mueven solo con el scroll | No distraen y no necesitan botón de pausa |
| Solo la tarjeta en los productos sin foto | Un paquete amarrado con mecate | La bandeja no queda vacía y no se usa foto de stock |
| Botón "+ Agregar" | "Pésemelo", "Póngamelo" | Los botones hablan como el cliente en el mostrador |
| Flecha "Bienvenidos" arriba | "Haga su pedido" arriba y "Bienvenidos" en la foto del local | La de arriba dice a dónde lleva |

Se agregó:

- **¿Qué va a cocinar?** Se elige el plato y cuántos comen, y sale qué corte y cuánto.
- **Lo de siempre.** Repite el último pedido con un toque. Queda guardado en el teléfono de cada cliente.
- **La cortina.** Sube al entrar. Si el local está cerrado, queda a medias y dice cuándo abre.

## De dónde sale cada imagen

Son las fotos del cliente. `tools/fotos.py` les quita el tinte rosado de la vitrina y el fondo. No hay fotos de stock ni imágenes generadas con IA.

| En el sitio | Foto original |
|---|---|
| Fachada, balanza e imagen para compartir | `tomahawk_calidad.jpg` |
| Tomahawk con hueso | `tomahawkindividual.jpg` |
| Lomito · Lomo entero | `cortes_sellado_lomo_lat.jpg` · `cortes_lomo_entero.jpg` |
| Churrasco · Delmónico | `corteschurras.jpg` · `cortesdelmonico.jpg` |
| Alvacío · Mano de piedra | `cortes_alvacio_lomo.jpg` · `cortesmanodepie.jpg` |
| Costilla de res | `cortes_costillas_res.jpg` |
| "Cortamos a su gusto" | `cortes_lomo_completo_2.jpg`; molido: `productos_tortas_2.jpg` |
| "Así entra" · "Así sale" | `antes>despues_cerdo_horneado.jpg` · `productos_cerdo_horneado.jpg` |
| Preparados | `productos_pierna_cocida.jpg`, `productos_adobados_cerdo.jpg`, `productos_manopiedra_cocida.jpg`, `productos_carne_mechada_cocida.jpg`, `productos_tortas_2.jpg` |
| Encargos grandes | `canales_cerdo.jpg` |
| Salchichas · Salchichón | acercamientos de `urna_ladoizq_hd.jpg` · `urnaizqlat.jpg` |
| Grasa · Posta de cerdo | acercamientos de `urnamanteca.jpg` · `urna_central_piernas.jpg` |
| Verdulería | `productos_verduleria.jpg`, `servicios_verduleria.jpg`, `verduleria_lateral.jpg`, `verduleria_lateral_izq.jpg` |
| Visítenos | `carniceria.jpg` |
| Acero, papel kraft y paquetes | dibujados por `tools/materiales.py` |

No se usa `carne-molida-de-res-premium-don-cristobal-….webp`: es de otra marca. La grasa y la posta de cerdo se identificaron por el nombre del archivo; conviene que el dueño las confirme.

## Cómo está hecho

HTML, CSS y JavaScript sin compilar. GitHub Pages publica la rama `main` tal cual, menos este archivo y `tools/`.

```
data/catalogo.json    productos, precios, horario y platos
js/data/source.js     la única puerta a los datos: getCatalogo()
js/pedido.js          pesos, totales y el mensaje de WhatsApp
js/horario.js         abierto o cerrado y horas de retiro, en hora de Costa Rica
js/estado.js          el pedido, guardado en el teléfono del cliente
js/balanza.js, vitrina.js, comanda.js, mostrador.js, cocina.js    la interfaz
js/fx/                el movimiento; si falla, la página sigue funcionando
tools/                fotos, fuentes, materiales, disponibilidad y pruebas
```

Para verlo en la computadora: `python3 -m http.server 4173` y abra <http://127.0.0.1:4173/>.

Antes de subir un cambio grande al catálogo, corra las pruebas. Avisan si un precio o una fecha quedó mal escrito, y cambiar precios no las rompe:

```sh
node --test "tools/pruebas/*.test.mjs"
```

Cuando la carnicería tenga un sistema con sus productos, solo hay que cambiar `getCatalogo()`.

Incluye GSAP 3.15.1 (licencia estándar de GreenSock) y Lenis 1.3.30 (MIT). Las fuentes son Big Shoulders Display y Public Sans (OFL) y Permanent Marker (Apache 2.0).
