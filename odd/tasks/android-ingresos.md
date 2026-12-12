# android-ingresos

Objective: «Ingresos del mes» screen on Android (issue #362: VIS-10, MOV-11, MOV-04, regla 15), matching iOS `apps/ios/Mirach/Features/Ingresos/`. Branch `feat/android-ingresos`.
Delivery: ask-on-risk. Runner: `./gradlew testDebugUnitTest` (JUnit 4, JVM only).

## Specs

- **S1 (issue #362, verbatim):** "Pantalla «Ingresos del mes» en Android, abierta desde la línea de ingresos del Inicio, con el mismo comportamiento que iOS: total, cantidad, lista con origen y selector de mes." Data from `GET /api/ingresos/mes`.
- **S2 (verbatim):** "Marca «Ignorado» y «Sobregiro» en la fila, con el monto atenuado y el texto para TalkBack («ignorado, no cuenta en los totales», «sobregiro, no cuenta en los totales»)."
- **S3 (verbatim):** "Tocar un ingreso ofrece «Ignorar movimiento» o «Volver a contarlo», con aviso y «Deshacer»; se recargan la lista y el Resumen." Uses `PATCH /api/transacciones/{id}/ignorado`, with the same notices and failures as iOS.
- **S4 (assumption: "el mismo comportamiento que iOS"):** since #138, iOS also offers «Eliminar movimiento» in the dialog of a manual income (`origen == "Manual"`), with confirmation; 204 → row removed, «Movimiento eliminado», Resumen reloads; 404 → row removed. Android matches it, reusing the delete already built for the reclassify sheet (#368).
- **S5 (verbatim):** "Catálogo de pantallas actualizado (`docs/catalogo/flujos/inicio-y-movimientos.md`, sección «Pendiente en las apps»)."

## Tasks

- T1 (S1-S4) delegated writer (context backstop: long parent session) — done, b479055a (testDebugUnitTest, compileDebugKotlin, lint green; parent re-ran testDebugUnitTest)
- T2 (S5) inline by parent — done (structural readback), same commit as this doc

## Log

- L1 (2026-12-12, user): "ok" (to «¿Vamos con el #362?»).
- L2 (2026-12-12): Android has no incomes code yet; `MirachApi.kt` has no ingresos method. Reference: iOS IngresosAPI/Mapper/Models/Presentation/ViewModel/View and their tests.
- L3 (2026-12-12): T1 done in b479055a. RED was a compile failure on the missing `ingresosMes`; mutation of the ignore toggle turned IngresosViewModelTest red. Gap: a 403 PLAN_PLUS_REQUERIDO on load shows the generic failure (iOS shows a Plus note; Android has no Plus UI for loads, bucket detail neither). No Compose UI tests in the project.
