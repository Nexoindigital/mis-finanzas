# Mis Finanzas: guía de uso

Esta guía está pensada para alguien sin experiencia técnica. Si sigues los pasos en orden, tendrás la app funcionando en tu computadora y en tu teléfono.

---

## 1. Qué es y cómo funciona

- **Mis Finanzas** es una aplicación web instalable (PWA). La abres en el navegador, la agregas a tu pantalla de inicio o al Dock, y después funciona como cualquier otra app, **incluso sin internet**.
- **Tus datos se guardan solo en el dispositivo donde los registras.** No se envían a ningún servidor. No hay cuentas de usuario, contraseñas bancarias ni suscripción.
- La app **no lee tus movimientos bancarios**: tú los registras manualmente.
- **Cada dispositivo tiene sus propios datos.** Para pasarlos de uno a otro usas un **respaldo** (sección 6).

> ⚠️ Como tus datos viven solo en tu dispositivo, **haz un respaldo al menos una vez por semana.** Si borras el navegador, cambias de teléfono o lo pierdes sin respaldo, los datos se pierden. La app te avisa cuando pasan más de 7 días sin respaldo.

### Contenido de la carpeta

| Archivo o carpeta | Para qué sirve |
|---|---|
| `index.html`, `css/`, `js/`, `icons/`, `sw.js`, `manifest.webmanifest` | La aplicación |
| `Abrir en Mac.command` / `Abrir en Windows.bat` | Abren la app en tu computadora sin internet (opción B) |
| `GUIA.md` | Esta guía |
| `pruebas/` | Pruebas automáticas de los cálculos (no necesitas tocarlas) |

---

## 2. Dónde alojar la app: elige una opción

Para que el **teléfono** pueda instalar la app y usarla sin conexión, debe abrirla por primera vez desde una dirección segura (`https://`). Es un requisito de iPhone y Android. Por eso recomendamos subir los archivos a un alojamiento gratuito para páginas estáticas.

| Opción | Costo | Sirve para | Nota |
|---|---|---|---|
| **A. GitHub Pages (recomendada)** | Gratis | Teléfono y computadora | Solo guarda los archivos de la app, **nunca tus datos**. En el plan gratuito, el código queda público (no contiene información tuya). |
| B. Script local en la computadora | Gratis | Solo computadora | No depende de ningún servicio. En el teléfono no permite usar la app sin conexión. |
| C. Netlify Drop o Cloudflare Pages | Gratis en sus planes básicos | Teléfono y computadora | Funciona igual que la opción A. |

**Si el servicio de alojamiento desaparece o cambia**, la app ya instalada sigue funcionando sin conexión y tus datos siguen en tu dispositivo. Puedes subir la misma carpeta a otro sitio. Eso sí, la nueva dirección empieza vacía, así que importa ahí tu respaldo.

---

## 3. Opción A: publicar la app gratis en GitHub Pages (una sola vez)

1. Descomprime `mis-finanzas.zip` en tu computadora.
2. Entra a **github.com** y crea una cuenta gratuita, o inicia sesión si ya tienes una.
3. Arriba a la derecha, toca **+ → New repository**.
   - En *Repository name* escribe: `mis-finanzas`.
   - Deja marcado **Public**.
   - Toca **Create repository**.
4. En la página que aparece, toca el enlace **uploading an existing file**.
5. Abre la carpeta `mis-finanzas` que descomprimiste, selecciona **todo su contenido** (no la carpeta, sino lo que hay dentro) y arrástralo a la página de GitHub. Espera a que terminen de subir los archivos.
6. Abajo, toca **Commit changes**.
7. Ve a **Settings → Pages**. En *Branch* elige **main** y la carpeta **/ (root)**, y toca **Save**.
8. Espera 1 o 2 minutos y recarga la página. Aparecerá tu dirección, parecida a esta:
   `https://TU-USUARIO.github.io/mis-finanzas/`
   **Guárdala**: es la dirección de tu app.

---

## 4. Usar la app en el teléfono

### iPhone (Safari)
1. Abre **Safari** (no otro navegador) y entra a tu dirección `https://TU-USUARIO.github.io/mis-finanzas/`.
2. Toca el botón **Compartir** (cuadro con flecha) → **Agregar a pantalla de inicio** → **Agregar**.
3. **Abre la app siempre desde el ícono “Finanzas”** en tu pantalla de inicio.
   Importante: en iPhone, la app instalada y Safari guardan **datos separados**. Usa solo el ícono.

### Android (Chrome)
1. Abre **Chrome** y entra a tu dirección.
2. Toca el menú **⋮** → **Instalar app** (o **Agregar a pantalla principal**).
3. Abre la app desde su ícono.

La primera vez, la app te pide tu moneda, el saldo actual de tu tarjeta y el efectivo que tienes en la cartera. Si ya la usas en otro dispositivo, toca **Importar respaldo** (sección 6).

---

## 5. Usar la app en la computadora

**Con la opción A (recomendada):** abre tu dirección en el navegador e instala la app:
- **Chrome o Edge:** toca el ícono de instalar en la barra de direcciones, o ve al menú → *Instalar Mis Finanzas*.
- **Safari en Mac (versión 17 o posterior):** menú **Archivo → Agregar al Dock**.

**Con la opción B (sin ningún servicio externo):**
- **Mac:** haz doble clic en `Abrir en Mac.command`.
  - La primera vez, si macOS lo bloquea, haz clic derecho en el archivo → **Abrir** → **Abrir**.
  - Si te pide instalar las *herramientas de línea de comandos*, acepta; es gratis.
  - Se abrirá el navegador en `http://localhost:8484`. Deja abierta la ventana de Terminal mientras usas la app.
- **Windows:** haz doble clic en `Abrir en Windows.bat`. Si no tienes Python, instálalo gratis desde la Microsoft Store (busca “Python 3”) y vuelve a intentarlo.

> Los datos de la opción A y los de la opción B son independientes, aunque estén en la misma computadora. Elige una y úsala siempre.

---

## 6. Respaldos y cómo pasar tus datos entre dispositivos

### Hacer un respaldo
1. Ve a **Ajustes y respaldo → Exportar respaldo completo (.json)**.
2. Según tu dispositivo:
   - **En el teléfono** se abre el menú de compartir. Elige **Guardar en Archivos** (iCloud Drive), Google Drive, AirDrop, correo o WhatsApp.
   - **En la computadora** se descarga un archivo parecido a `mis-finanzas-respaldo-2026-09-16_1830.json`.
3. Guarda ese archivo en un lugar seguro. Contiene tu información financiera, así que no lo compartas con nadie.

### Pasar los datos al otro dispositivo
1. En el dispositivo que tiene los datos más recientes, **exporta un respaldo**.
2. Envía el archivo al otro dispositivo, por ejemplo por AirDrop, correo o una carpeta de iCloud Drive o Google Drive.
3. En el otro dispositivo, ve a **Ajustes y respaldo → Importar respaldo…** y elige el archivo.
4. La app te muestra qué contiene el respaldo y **te advierte si vas a reemplazar datos existentes**. Antes de confirmar, puedes descargar un respaldo de lo que tienes ahí.
5. Si te equivocaste, usa **Deshacer la última importación** en Ajustes.

**Regla práctica para no perder registros:** registra movimientos principalmente en un dispositivo (por ejemplo, el teléfono). Cuando quieras ver tus datos en el otro, exporta desde el teléfono e importa en la computadora. **La importación reemplaza los datos, no los combina.** Si registras en ambos dispositivos a la vez, los movimientos del dispositivo que recibe la importación se pierden.

### Exportar a Excel
- **Movimientos → Exportar CSV** exporta la lista con los filtros que tengas aplicados.
- **Análisis → Exportar reporte (CSV)** incluye totales por categoría, cuenta, método de pago y personal/negocio.
- **Análisis → Imprimir / PDF** permite guardar el reporte como PDF.

---

## 7. Actualizar la app

1. Antes de actualizar, **exporta un respaldo** por precaución.
2. Reemplaza los archivos por los de la nueva versión:
   - **En GitHub:** abre tu repositorio → **Add file → Upload files**, arrastra los archivos nuevos y toca **Commit changes**.
   - **En la opción B:** reemplaza los archivos en tu carpeta.
3. Si tú mismo modificas la app, abre `sw.js` y cambia la línea `const VERSION = 'v1.0.0';` por un número nuevo (por ejemplo `'v1.0.1'`). Así los dispositivos detectan que hay una actualización.
4. Abre la app. Aparecerá el aviso **“Hay una nueva versión” → Actualizar**. También puedes ir a **Ajustes → Buscar actualización**.

**Tus datos no se borran al actualizar**, porque están guardados aparte de los archivos de la app.

---

## 8. Uso diario (resumen rápido)

- **Registrar un gasto:** toca **＋**.
  1. Escribe el monto y el concepto.
  2. Elige *Personal* o *Negocio*.
  3. Elige si pagaste con la tarjeta o con la cartera.
  4. Elige la categoría y revisa la fecha y la hora.
  5. Toca **Guardar**. El saldo se actualiza de inmediato.
- **Corregir o borrar un movimiento:** tócalo en cualquier lista, cambia lo que necesites y guarda. También puedes eliminarlo. Los saldos se recalculan solos.
- **Retiro en cajero:** en **Tarjeta**, toca **Retirar efectivo**. Se registra una transferencia: baja el saldo de la tarjeta y sube el efectivo de la cartera, **sin contar como gasto**.
- **Tarjeta de crédito:** agrégala en *Ajustes → Cuentas*.
  - Las compras con ella son gastos y aumentan su deuda.
  - Pagarla desde tu débito es una **transferencia**, así el gasto no se cuenta dos veces.
- **Deudas y préstamos:**
  - Un **préstamo de dinero** mueve tus cuentas, pero **no cuenta como gasto ni ingreso**.
  - Una **cuenta pendiente** (un servicio, una factura o una venta a crédito) **sí cuenta** como gasto o ingreso cuando la pagas o la cobras.
  - Puedes registrar pagos parciales.
  - Cada registro muestra si está pendiente, con pago parcial, vencido o liquidado.
- **Inversiones:**
  - **Aportar** y **Retirar** son transferencias, no gastos.
  - Con **Actualizar valor** escribes lo que vale hoy tu inversión según tu estado de cuenta.
  - La app calcula la ganancia estimada así: *valor actual − dinero aportado neto*.
- **Cuadrar un saldo con tu banco:** ve a *Ajustes → Cuentas → Editar → Cuadrar con el saldo real del banco*. La diferencia se registra como un movimiento de ajuste, que puedes revisar después.

---

## 8b. Lo nuevo: captura rápida, fijos, presupuesto y metas

### Captura rápida
En el inicio aparece una fila de botones con lo que más repites (por ejemplo, "Despensa $930"). La app los deduce sola de tus últimos 90 días: toma lo que has registrado al menos dos veces con la misma categoría y la misma cuenta, y propone el **monto de en medio** de esas veces, para que un gasto fuera de lo común no desvíe la sugerencia.

Tocas el botón, el formulario se abre ya lleno, ajustas el monto si hace falta y guardas. Esos mismos botones aparecen también dentro del formulario de registro.

No se configuran: mientras más uses la app, mejores se ponen.

### Fijos y recurrentes
Aquí das de alta lo que se repite: renta, internet, Spotify, el gimnasio, tu nómina.

1. Toca **Nuevo fijo**.
2. Elige si es gasto, ingreso o transferencia, y pon monto, concepto, categoría y cuenta.
3. Elige cada cuándo (cada mes, cada 14 días, cada semana o cada año) y la primera fecha.
4. La app te muestra las siguientes tres fechas para que confirmes que entendió bien.

El día que toca, en el inicio aparece **"Tienes N movimientos fijos por confirmar"**. Los revisas y:
- **Registrar**: se crea el movimiento y tus saldos cambian.
- **Omitir**: este mes no ocurrió y no se registra.

**Nada se registra solo.** Esto es a propósito: si la app diera por hecho un cargo que no ocurrió, tus saldos dejarían de cuadrar con el banco.

Detalles útiles:
- Si pones día 31, en febrero se usa el último día del mes.
- **Pausar** sirve para una suscripción que cancelaste temporalmente; deja de pedir confirmación y sale de los cálculos.
- **Historial** te muestra todas las veces que ya confirmaste ese fijo.

### Presupuesto
Pones un límite mensual por categoría y ves una barra por cada una. En verde vas bien, en amarillo pasaste el 80% y en rojo te pasaste del límite. Al crear un límite, la app te dice cuánto gastaste en promedio los meses anteriores en esa categoría y te ofrece usar esa cifra.

Arriba está **"Puedes gastar hoy"**. Se calcula así:

> (dinero en tus cuentas y efectivo) − (gastos fijos que faltan este mes) ÷ (días que quedan del mes)

Las inversiones no cuentan, porque no es dinero que vayas a gastar. Los gastos fijos vencidos que aún no confirmas sí se descuentan, para que el número no te mienta.

### Metas de ahorro
Pones para qué ahorras y cuánto necesitas. Hay dos formas de medir el avance:
- **Ligada a una cuenta** (ahorro o inversión): el avance se calcula solo con el saldo de esa cuenta. Es la más cómoda.
- **Con aportaciones manuales**: tú anotas cada aportación. Ojo: esto solo lleva la cuenta de la meta, no mueve el saldo de tus cuentas.

Si le pones fecha, la app te dice cuánto necesitas guardar al mes para llegar a tiempo.

---

## 8c. ¿Se puede conectar con el banco?

Vale la pena ser claro, porque suena más fácil de lo que es.

**Ninguna aplicación en iPhone puede leer las notificaciones ni los SMS de tu banco.** Apple no se lo permite a ninguna app. No es una limitación de esta app.

**Conectarse directo al banco** (como hacen Fintonic o Finerio) requiere contratar un intermediario de *open banking* como Belvo o Finerio Connect. Se contratan como empresa, cobran por cuenta conectada al mes, y obligan a que tus datos pasen por un servidor ajeno. Eso contradice el punto de esta app, que es que tus datos no salgan de tu dispositivo.

**Lo que sí existe en iPhone**, si algún día te sirve:
- Si pagas con **Apple Pay**, la app Atajos tiene un disparador llamado *Transacción* que se activa con cada compra y conoce el monto y el comercio. Varios usuarios reportan que falla o llega tarde con algunas tarjetas, así que no es de fiar al 100%.
- Si tu banco te manda **SMS** por cada compra, el disparador *Mensaje* puede reaccionar a ese texto.

Aun con esos disparadores, hay un último tramo que iOS no resuelve: **un atajo no puede abrir esta app en una pantalla específica con datos precargados**. La forma de aprovecharlos sería que el atajo fuera anotando las compras en un archivo de iCloud Drive y que la app lo importara después. Si en algún momento te pasas a Apple Pay o empiezas a recibir SMS del banco, dímelo y lo construimos.

**El doble toque atrás sí funciona** para abrir la app rápido: *Ajustes → Accesibilidad → Tocar → Tocar atrás → Tocar dos veces*, y eliges un atajo que abra Mis Finanzas.

Mientras tanto, la captura rápida y los movimientos fijos son lo que de verdad te quita trabajo: entre los dos, la mayoría de tus registros se vuelven un toque y una confirmación.

---

## 9. Sincronización automática: opcional, no incluida

La app **no sincroniza automáticamente**; la opción incluida es el respaldo manual. Si en el futuro quieres sincronización automática, estas son las alternativas realistas:

| Opción | Qué requiere | Costo aproximado | Cómo se protegen tus datos |
|---|---|---|---|
| **Respaldo en una carpeta de nube** (lo que ya puedes hacer) | iCloud Drive o Google Drive | Gratis con el espacio básico | Cifrado del proveedor. Sigues exportando e importando a mano. |
| **Servidor propio en casa** (por ejemplo CouchDB o PocketBase en una Raspberry Pi o una computadora siempre encendida) | Comprar el equipo y configurarlo; acceso remoto seguro (por ejemplo Tailscale, gratis para uso personal) | Equipo de unos US$60–100, una sola vez, más la luz | Los datos quedan en tu casa. Hay que configurar contraseña, https y respaldos del servidor. |
| **Servicio en la nube con plan gratuito** (por ejemplo Supabase o Firebase) | Crear un proyecto, agregar inicio de sesión a la app y programar la sincronización | Gratis dentro de los límites de cada plan; los planes de pago suelen empezar alrededor de US$25 al mes | Se recomienda **cifrar los datos en tu dispositivo** antes de enviarlos, para que el proveedor no pueda leerlos. Implica depender de un servicio externo. |

Cualquiera de estas opciones requiere trabajo técnico adicional y agrega un punto que hay que mantener. Por eso no se incluyó en esta versión. Los costos son aproximados y pueden cambiar; revisa los precios vigentes antes de decidir.

---

## 10. Problemas comunes

- **“No veo mis datos”:** revisa que estés abriendo la app desde el mismo lugar de siempre: el mismo ícono, navegador y dirección. Cada uno guarda sus datos por separado.
- **Aparece un aviso de “almacenamiento protegido: no”:** instala la app en tu pantalla de inicio o en el Dock y haz respaldos seguido. En Chrome, puedes tocar *Pedir almacenamiento protegido* en Ajustes.
- **La app no abre sin internet:** ábrela una vez con conexión desde su dirección `https://` para que se guarde en el dispositivo.
- **No uses la navegación privada o incógnito:** al cerrarla se borran los datos.
- **El efectivo aparece negativo:** probablemente falta registrar un retiro o un ingreso en efectivo.

---

## 11. Precisión de los cálculos

- Los importes se guardan como números enteros en centavos, lo que evita errores de redondeo.
- Las fechas se guardan en tu hora local.
- Las transferencias entre tus cuentas, las aportaciones a inversiones y los préstamos **no se cuentan como ingresos ni gastos**. Así el dinero no se cuenta dos veces.
- La app incluye pruebas automáticas (`pruebas/`) que verifican saldos, transferencias, préstamos, inversiones, presupuestos, movimientos fijos, metas, respaldos e importación de datos.
- Los respaldos de versiones anteriores se siguen abriendo sin problema: las secciones nuevas simplemente llegan vacías.
