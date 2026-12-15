import Foundation
@testable import Mirach

/// Realistic months for view model tests.
enum SampleData {
    static func mes(_ periodo: String, ingreso: Int = 1_000_000, sinIngreso: Bool = false) -> ResumenMes {
        ResumenMes(
            periodo: Periodo(periodo)!,
            sinIngreso: sinIngreso,
            totalIngreso: ingreso,
            estadoGlobal: sinIngreso ? nil : .amarillo,
            buckets: [
                BucketResumen(bucket: .necesidades, total: 450_000, porcentajeBp: sinIngreso ? nil : 4500, metaBp: 5000, estado: .verde),
                BucketResumen(bucket: .deseos, total: 305_000, porcentajeBp: sinIngreso ? nil : 3050, metaBp: 3000, estado: .amarillo),
                BucketResumen(bucket: .ahorro, total: 0, porcentajeBp: sinIngreso ? nil : 0, metaBp: 2000, estado: nil),
            ],
            estadoMes: nil,
            fuenteIngreso: .detectado
        )
    }

    static let septiembre = mes("2026-09")

    /// The month reading the API sends for `periodo`.
    static func lectura(_ periodo: String) -> LecturaMes {
        LecturaMes(
            periodo: Periodo(periodo)!, datosHasta: DiaCalendario("\(periodo)-18"), sinGastar: 120_000,
            frase: "Vas dentro de lo que te propusiste en todo."
        )
    }
}

extension SampleData {
    /// Ids of the sample catalog, so tests can name them.
    enum Cat {
        static let supermercado = "cat-super"
        static let transporte = "cat-transp"
        static let restaurantes = "cat-rest"
        static let fondo = "cat-fondo"
        static let desconocidoDeseos = "cat-desc-deseos"
    }

    static let catalog = CatalogoCategorias(categorias: [
        CategoriaCatalogo(id: "cat-desc-nec", nombre: "Desconocido", bucket: .necesidades),
        CategoriaCatalogo(id: Cat.supermercado, nombre: "Supermercado", bucket: .necesidades),
        CategoriaCatalogo(id: Cat.transporte, nombre: "Transporte", bucket: .necesidades),
        CategoriaCatalogo(id: Cat.desconocidoDeseos, nombre: "Desconocido", bucket: .deseos),
        CategoriaCatalogo(id: Cat.restaurantes, nombre: "Restaurantes", bucket: .deseos),
        CategoriaCatalogo(id: "cat-desc-aho", nombre: "Desconocido", bucket: .ahorro),
        CategoriaCatalogo(id: Cat.fondo, nombre: "Fondo de emergencia", bucket: .ahorro),
    ])

    /// 2026-10-03T00:00:00Z plus `day` days.
    static func date(day: Int) -> Date { Date(timeIntervalSince1970: 1_790_985_600 + Double(day) * 86_400) }

    /// Row 0: suggested Supermercado. 1: suggested Restaurantes. 2: no suggestion. 3: an income.
    /// 4: already loaded (duplicate).
    static let rows: [CartolaRow] = [
        CartolaRow(
            rowIndex: 0, fecha: date(day: 0), descripcion: "LIDER EXPRESS", cargo: 25_990, abono: 0,
            esDuplicado: false, sugerido: .init(bucket: .necesidades, categoriaId: Cat.supermercado)
        ),
        CartolaRow(
            rowIndex: 1, fecha: date(day: 1), descripcion: "RESTAURANT LA PUNTA", cargo: 18_500, abono: 0,
            esDuplicado: false, sugerido: .init(bucket: .deseos, categoriaId: Cat.restaurantes)
        ),
        CartolaRow(
            rowIndex: 2, fecha: date(day: 2), descripcion: "TRANSF A JUAN PEREZ", cargo: 40_000, abono: 0,
            esDuplicado: false, sugerido: nil
        ),
        CartolaRow(
            rowIndex: 3, fecha: date(day: 3), descripcion: "TRANSF A MARIA SOTO", cargo: 12_000, abono: 0,
            esDuplicado: false, sugerido: nil
        ),
        CartolaRow(
            rowIndex: 4, fecha: date(day: 4), descripcion: "COPEC", cargo: 30_000, abono: 0,
            esDuplicado: true, sugerido: .init(bucket: .necesidades, categoriaId: Cat.transporte)
        ),
        // An income: the server imports it as «Ingreso» and ignores any edit.
        CartolaRow(
            rowIndex: 5, fecha: date(day: 5), descripcion: "ABONO SUELDO", cargo: 0, abono: 1_200_000,
            esDuplicado: false, sugerido: nil
        ),
    ]

    /// What the server would summarize for `rows`: rows 2 and 3 land in Deseos · Desconocido, row 4
    /// (duplicate) is out, row 5 is the income.
    static let clasificacion = ClasificacionPreview(
        ingresos: .init(cantidad: 1, total: 1_200_000),
        buckets: [
            .init(bucket: .necesidades, cantidad: 1, total: 25_990, categorias: [
                .init(categoriaId: Cat.supermercado, nombre: "Supermercado", cantidad: 1, total: 25_990, filas: [0]),
            ]),
            .init(bucket: .deseos, cantidad: 3, total: 70_500, categorias: [
                .init(categoriaId: Cat.desconocidoDeseos, nombre: "Desconocido", cantidad: 2, total: 52_000, filas: [2, 3]),
                .init(categoriaId: Cat.restaurantes, nombre: "Restaurantes", cantidad: 1, total: 18_500, filas: [1]),
            ]),
        ],
        desconocidos: 2
    )

    static let preview = CartolaPreview(
        banco: "Banco de Chile", tipoCuenta: "Cuenta Corriente", numeroCuenta: "00-123-45678-09",
        totalFilas: 6, duplicados: 1, nuevas: 5, filas: rows, clasificacion: clasificacion
    )
    static let commit = CartolaCommitResult(ingestaId: "i-1", totalTransacciones: 37, duplicadosOmitidos: 5)
}

extension SampleData {
    /// Deseos of September 2026: two categories and «Sin categoría» last, as the API sends them.
    static let ingresosSeptiembre = IngresosMes(
        periodo: Periodo("2026-09")!, total: 1_720_000, conteo: 2,
        transacciones: [
            Ingreso(id: "i-1", fecha: date(day: 0), descripcion: "SUELDO EMPRESA", origen: "Banco de Chile", monto: 1_650_000),
            Ingreso(id: "i-2", fecha: date(day: 4), descripcion: "DEVOLUCION SII", origen: "Manual", monto: 70_000),
        ]
    )

    /// Two own-account transfers suggested for September 2026.
    static let traspasosSeptiembre = TraspasosSugeridos(
        periodo: Periodo("2026-09")!,
        sugerencias: [
            TraspasoSugerido(
                cargo: LadoTraspaso(id: "c-1", fecha: date(day: 1), descripcion: "TRANSF A CTA PROPIA", origen: "Banco de Chile", monto: 300_000),
                abono: LadoTraspaso(id: "a-1", fecha: date(day: 1), descripcion: "ABONO TRANSFERENCIA", origen: "BancoEstado", monto: 300_000)
            ),
            TraspasoSugerido(
                cargo: LadoTraspaso(id: "c-2", fecha: date(day: 5), descripcion: "GIRO AHORRO", origen: "BancoEstado", monto: 50_000),
                abono: LadoTraspaso(id: "a-2", fecha: date(day: 6), descripcion: "DEPOSITO", origen: "Manual", monto: 50_000)
            ),
        ]
    )

    static let ingresosVacio = IngresosMes(periodo: Periodo("2026-09")!, total: 0, conteo: 0, transacciones: [])

    static let deseosDetalle = BucketDetalle(
        bucket: .deseos, periodo: Periodo("2026-09")!, total: 610_400, porcentajeBp: 3300, metaBp: 3000,
        totalTransacciones: 4, totalCategorias: 3,
        grupos: [
            GrupoCategoria(
                categoriaId: Cat.restaurantes, nombre: "Restaurantes", icono: "utensils", subtotal: 210_900, conteo: 2,
                transacciones: [
                    MovimientoBucket(id: "t-1", fecha: date(day: 0), descripcion: "RESTAURANT LA PUNTA", origen: "Banco de Chile", monto: 118_500),
                    MovimientoBucket(id: "t-2", fecha: date(day: 1), descripcion: "PIZZERIA BELLA NAPOLI", origen: "Manual", monto: 92_400),
                ]
            ),
            GrupoCategoria(
                categoriaId: "cat-susc", nombre: "Suscripciones", icono: nil, subtotal: 15_480, conteo: 1,
                transacciones: [
                    MovimientoBucket(id: "t-3", fecha: date(day: 2), descripcion: "NETFLIX.COM", origen: "Banco de Chile", monto: 15_480)
                ]
            ),
            GrupoCategoria(
                categoriaId: nil, nombre: "Sin categoría", icono: nil, subtotal: 384_020, conteo: 1,
                transacciones: [
                    MovimientoBucket(id: "t-4", fecha: date(day: 3), descripcion: "MERCADO LIBRE", origen: "Banco de Chile", monto: 384_020)
                ]
            ),
        ]
    )

    static let deseosVacio = BucketDetalle(
        bucket: .deseos, periodo: Periodo("2026-08")!, total: 0, porcentajeBp: nil, metaBp: 3000,
        totalTransacciones: 0, totalCategorias: 0, grupos: []
    )

    // MARK: cartolas subidas

    /// A processed import, a failed one whose bank was never resolved, and an older processed one.
    static let cartolas: [CartolaSubida] = [
        CartolaSubida(
            id: "g-3", banco: "Banco de Chile", nombreArchivo: "cartola-septiembre.xlsx", estado: .procesada,
            motivoFallo: nil, fecha: Date(timeIntervalSince1970: 1_790_985_600), totalTransacciones: 37
        ),
        CartolaSubida(
            id: "g-2", banco: nil, nombreArchivo: "estado-de-cuenta.pdf", estado: .fallida,
            motivoFallo: "No se reconoció el formato del archivo", fecha: Date(timeIntervalSince1970: 1_790_899_200),
            totalTransacciones: 0
        ),
        CartolaSubida(
            id: "g-1", banco: "BancoEstado", nombreArchivo: "cuenta-rut.xlsx", estado: .procesada,
            motivoFallo: nil, fecha: Date(timeIntervalSince1970: 1_788_307_200), totalTransacciones: 1
        ),
    ]

    /// The detail of `cartolas[0]`: a spend with a category, an income without one and a transfer.
    static let cartolaDetalle = CartolaDetalle(
        cartola: cartolas[0],
        resumen: ResumenCartola(
            desde: Date(timeIntervalSince1970: 1_788_307_200), hasta: Date(timeIntervalSince1970: 1_790_985_600),
            totalCargos: 118_500, totalAbonos: 1_650_000
        ),
        movimientos: [
            MovimientoCartola(
                id: "t-1", fecha: Date(timeIntervalSince1970: 1_788_307_200), descripcion: "RESTAURANT LA PUNTA",
                monto: 118_500, esIngreso: false, categoria: "Restaurantes"
            ),
            MovimientoCartola(
                id: "t-2", fecha: Date(timeIntervalSince1970: 1_790_985_600), descripcion: "SUELDO EMPRESA",
                monto: 1_650_000, esIngreso: true, categoria: nil
            ),
        ]
    )

    /// The detail of `cartolas[1]`, the failed import: nothing came in.
    static let cartolaDetalleFallida = CartolaDetalle(
        cartola: cartolas[1],
        resumen: ResumenCartola(desde: nil, hasta: nil, totalCargos: 0, totalAbonos: 0),
        movimientos: []
    )
}
