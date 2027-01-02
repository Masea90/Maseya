# Escanear exige cuenta

Dos ficheros: `src/components/AppRoutes.tsx` (solo `OnboardingGate` y el bloque `!isAuthenticated`) y el botón de `src/components/onboarding/WelcomeScreen.tsx`. Nada más.

## Lo que he comprobado leyendo el código (estado actual)

- Sin sesión, `/scan` y `/scan/photo` pintan hoy el escáner y la captura de foto (`AppRoutes.tsx` 192-193). `/premium` redirige a `/scan` (195). `/history`, `/profile`, `/mira`, `/admin` redirigen a `/login` (197-200). Cualquier otra ruta, incluida `/`, va a `/welcome` (201).
- `OnboardingGate` decide para una persona sin sesión con dos datos del navegador: `maseya_onboarding` (perfil local antiguo) y `maseya_onboarding_skipped`. Si tiene cualquiera de los dos, la deja pasar a `/scan`.
- `LoginPage` y `WelcomeScreen` no redirigen a nadie por su cuenta: `LoginPage` solo navega tras un inicio de sesión correcto (a `next` o a `/`).
- `/onboarding/quiz` sin sesión **ya está muerto hoy**: sin perfil local antiguo muestra la invitación a registrarse (`SignupInvite`), y con perfil local antiguo el gate lo manda a `/scan`. Nadie sin cuenta llega a rellenarlo.
- `ONBOARDING_SKIP_KEY` se exporta en `WelcomeScreen.tsx` y **no lo importa ningún otro archivo**. `AppRoutes.tsx`, `SignupInvite.tsx` y `AuthContext.tsx` escriben la cadena `'maseya_onboarding_skipped'` a mano.
- `welcome_cta` solo se dispara desde el botón «Escanear sin cuenta». Fuera de ahí aparece en la etiqueta del panel de administración (`AdminPage.tsx` 76) y como paso 3 del embudo en la función `admin_funnel`.

## Rutas para una persona sin sesión, después del cambio

| Ruta | Hoy | Después |
|---|---|---|
| `/scan` | Escáner | `/login?mode=signup` |
| `/scan/photo` | Captura de foto | `/login?mode=signup` |
| `/premium` | `/scan` | `/login?mode=signup` (directo, un solo salto) |
| `/onboarding/quiz` | Invitación o `/scan` | `/login?mode=signup` |
| `/result/<código>` | Se abre | Se abre, sin cambios |
| `/`, ruta inventada | `/welcome` | `/welcome`, sin cambios |
| `/history`, `/profile`, `/mira`, `/admin` | `/login` (o `/welcome` si es visitante nuevo) | `/login` siempre |
| `/welcome`, `/login`, `/reset-password`, `/update-password`, `/onboarding/language`, páginas legales | Se abren | Se abren, sin cambios |

Todas las redirecciones con `replace`, para que el botón «atrás» del navegador no devuelva a `/scan` y rebote otra vez.

## Cómo evito el bucle

El riesgo hoy es que hay **dos sitios que redirigen** (el gate y la tabla de rutas) y el gate decide según lo que haya en el navegador. Un bucle sale cuando uno manda a un sitio que el otro devuelve.

Propuesta: para quien no tiene sesión, `OnboardingGate` **deja de decidir nada** y pasa directamente a la tabla de rutas. Queda una sola tabla, sin estado del navegador de por medio, donde cada ruta hace una de dos cosas: pinta una pantalla o redirige una vez a `/welcome` o a `/login`. Y esas dos pantallas se pintan siempre y no redirigen. No hay cadena posible de más de un salto.

Caminos que he revisado uno a uno:

1. **Perfil local antiguo (`maseya_onboarding`) sin cuenta.** Hoy el gate le impide ver `/welcome` y lo manda a `/scan`. Si cerrara `/scan` sin tocar esa regla, `/` → `/welcome` → `/scan` → `/login`: tres saltos, y nunca podría ver la bienvenida. Con el gate apartado para quien no tiene sesión, ve `/welcome` normal.
2. **`maseya_onboarding_skipped` guardado de antes.** Nadie lo lee ya, así que no abre ninguna puerta (punto 4 del encargo).
3. **Sesión que caduca estando en `/scan`.** Pasa a la pantalla de crear cuenta, que tiene el cambio a «Ya tengo cuenta». Al entrar vuelve a `/scan`.
4. **Vuelta de Google o del correo de confirmación.** Aterrizan en `/` ya con sesión; las rutas con sesión no cambian.
5. **Con sesión pero sin perfil de salud.** Sigue yendo a `/onboarding/quiz` como hoy; ese tramo del gate no se toca.

## Cambios concretos

### `AppRoutes.tsx`

- `OnboardingGate`: si no hay sesión, devuelve las rutas tal cual. Desaparecen `anonymousSkipped` y el bloque «Anonymous user without onboarding». El tramo de quien tiene sesión queda letra por letra igual.
- Se elimina `hasSkippedOnboarding`, que queda sin uso.
- Bloque `!isAuthenticated`: `/scan`, `/scan/photo`, `/premium` y `/onboarding/quiz` pasan a `<Navigate to="/login?mode=signup" replace />`. El resto de líneas, igual.
- Se actualiza el comentario que describe las reglas.

### `WelcomeScreen.tsx`

- Se quita el botón «Escanear sin cuenta» y su función `handleScan`, que se queda sin nadie que la llame.
- `ONBOARDING_SKIP_KEY` **lo dejo exportado como está**, aunque ya no lo use nadie: quitarlo no aporta y así no toco nada fuera del botón. Si prefieres que se vaya, dímelo.

## Qué queda sin uso (no lo toco, te lo digo)

- **`scanNoAccount`** en `welcome.ts`: sin uso, como pediste.
- **`welcome_cta`**: deja de dispararse. `analytics.ts` no se toca. En el panel de administración el embudo seguirá teniendo el paso «Pulsa "Escanear"» y marcará 0 entre «Ve la bienvenida» y el escáner. Arreglarlo exige tocar `admin_funnel`, que está prohibido; queda para otro encargo.
- **`maseya_onboarding_skipped`**: lo sigue escribiendo el «Ahora no» de `SignupInvite` y lo sigue borrando el cierre de sesión. Nadie lo lee.

## Por dónde se mueve quien abre un enlace compartido sin cuenta

Ve la ficha con la nota general y la personal bloqueada, igual que ahora. Desde ahí:

- Flecha de volver (si no hay historial), «Escanear otro», «Añadir foto / tabla nutricional» → crear cuenta.
- Una alternativa recomendada → otra ficha `/result/<código>`, abierta.
- Enlaces legales y «Cómo funciona» → abiertos.
- Favorito o nota personal → la invitación a registrarse de hoy.

**Un cabo suelto fuera de los dos ficheros autorizados:** el botón «Ahora no» de esa invitación (`SignupInvite.tsx`) navega a `/scan`, así que acabará en crear cuenta. No es un bucle, pero «Ahora no» que lleva al registro es incoherente. También «Empezar a escanear» de «Cómo funciona» lleva a `/scan`. No los toco; dime si quieres un encargo aparte.

## Una decisión tuya

`/scan/photo?barcode=…` pierde el código al redirigir: tras registrarse la persona cae en `/scan`, no en la foto del producto que estaba viendo. Es lo más simple y lo que propongo. La alternativa (recordar a dónde iba) añade una pieza más en la zona donde no queremos sorpresas.

## Validación

Sin sesión, en navegador real, apuntando la URL final y el número de saltos de cada una: `/scan`, `/scan/photo`, `/premium`, `/onboarding/quiz`, `/`, una ruta inventada, `/history`, y `/result/8718951630147`. Repetido tres veces: navegador limpio, con `maseya_onboarding_skipped=1`, y con un perfil local antiguo. Ninguna puede dar más de un salto.

- La bienvenida muestra solo «Crear cuenta gratis» y «Ya tengo cuenta», en los tres idiomas; `welcome_view` y `welcome_signup_cta` siguen saliendo.
- Desde la ficha compartida, pulsar volver y «atrás» del navegador no rebota.
- Con sesión: `/scan`, `/result/:barcode`, `/history`, `/profile` píxel a píxel contra una captura previa, con escrituras bloqueadas.
- `welcome.ts`, `index.css`, `analytics.ts` idénticos al commit actual. Compilación y las 39 pruebas en verde.
- Una prueba automática nueva de la tabla de rutas sin sesión, solo si se puede escribir con lo que ya está instalado; si no, te lo digo y queda la comprobación en navegador.

Sin publicar ni desplegar.
